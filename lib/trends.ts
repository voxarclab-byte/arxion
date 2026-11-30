import { cacheLife } from "next/cache";
import { readCache, readCacheAny, writeCache } from "./disk-cache";
import { getWindow } from "./arxiv";
import type { Paper, TrendReport, TrendTopic } from "./types";

const SIGNALS: { id: string; label: string; terms: string[] }[] = [
  { id: "llm", label: "Language models", terms: ["language model", "llm"] },
  { id: "agent", label: "Agents", terms: ["agent", "agentic", "tool use"] },
  { id: "diffusion", label: "Diffusion", terms: ["diffusion"] },
  { id: "rl", label: "Reinforcement learning", terms: ["reinforcement learning", "rlhf"] },
  { id: "interp", label: "Interpretability", terms: ["interpretability"] },
  { id: "safety", label: "Safety and alignment", terms: ["alignment", "ai safety", "jailbreak"] },
  { id: "robot", label: "Robots", terms: ["robot", "robotic"] },
  { id: "eval", label: "Benchmarks", terms: ["benchmark", "evaluation"] },
  { id: "moe", label: "Mixture of experts", terms: ["mixture of experts", "mixture-of-experts"] },
  { id: "multi", label: "Multimodal", terms: ["multimodal", "vision-language", "vision language"] },
  { id: "world", label: "World models", terms: ["world model"] },
  { id: "efficient", label: "Efficiency", terms: ["quantization", "quantisation", "efficient inference"] },
];

function isoDaysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function blob(paper: Paper): string {
  return `${paper.title} ${paper.abstract}`.toLowerCase();
}

function countTopics(papers: Paper[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const signal of SIGNALS) counts.set(signal.id, 0);
  for (const paper of papers) {
    const text = blob(paper);
    for (const signal of SIGNALS) {
      if (signal.terms.some((term) => text.includes(term))) {
        counts.set(signal.id, (counts.get(signal.id) ?? 0) + 1);
      }
    }
  }
  return counts;
}

function span(papers: Paper[]): { start: string | null; end: string | null } {
  const dates = papers.map((paper) => paper.published).filter(Boolean).sort();
  return { start: dates[0] ?? null, end: dates.at(-1) ?? null };
}

async function loadTrends(): Promise<TrendReport> {
  const key = "trends:v1";
  const fresh = readCache<TrendReport>(key, 6 * 60 * 60 * 1000);
  if (fresh) return fresh;
  const recentFrom = isoDaysAgo(7);
  const recentTo = isoDaysAgo(0);
  const priorFrom = isoDaysAgo(14);
  const priorTo = isoDaysAgo(8);
  try {
    const [recent, prior] = await Promise.all([
      getWindow(recentFrom, recentTo, 40),
      getWindow(priorFrom, priorTo, 40),
    ]);
    if (!recent.ok && !prior.ok) {
      const stale = readCacheAny<TrendReport>(key);
      if (stale) return { ...stale, fromCache: true, error: recent.error };
      return {
        ok: false,
        fetchedAt: new Date().toISOString(),
        fromCache: false,
        error: recent.error,
        recentLabel: `${recentFrom} to ${recentTo} UTC`,
        priorLabel: `${priorFrom} to ${priorTo} UTC`,
        recentTotal: null,
        priorTotal: null,
        recentSample: 0,
        priorSample: 0,
        recentSpan: { start: null, end: null },
        topics: [],
        papers: [],
      };
    }
    const recentCounts = countTopics(recent.papers);
    const priorCounts = countTopics(prior.papers);
    const topics: TrendTopic[] = SIGNALS.map((signal) => {
      const recentCount = recentCounts.get(signal.id) ?? 0;
      const priorCount = priorCounts.get(signal.id) ?? 0;
      const recentShare = recent.papers.length ? recentCount / recent.papers.length : 0;
      const priorShare = prior.papers.length ? priorCount / prior.papers.length : 0;
      const delta = recentShare - priorShare;
      let direction: TrendTopic["direction"] = "steady";
      if (recentCount + priorCount < 2) direction = "quiet";
      else if (delta >= 0.04 && recentCount >= 2) direction = "rising";
      else if (delta <= -0.04 && priorCount >= 2) direction = "fading";
      return {
        id: signal.id,
        label: signal.label,
        recentShare,
        priorShare,
        recentCount,
        priorCount,
        direction,
      };
    }).sort((a, b) => b.recentShare - a.recentShare);
    const report: TrendReport = {
      ok: true,
      fetchedAt: recent.fetchedAt,
      fromCache: false,
      error: recent.error || prior.error,
      recentLabel: `${recentFrom} to ${recentTo} UTC`,
      priorLabel: `${priorFrom} to ${priorTo} UTC`,
      recentTotal: recent.total,
      priorTotal: prior.total,
      recentSample: recent.papers.length,
      priorSample: prior.papers.length,
      recentSpan: span(recent.papers),
      topics,
      papers: recent.papers.slice(0, 12),
    };
    writeCache(key, report);
    return report;
  } catch (error) {
    const stale = readCacheAny<TrendReport>(key);
    const message = error instanceof Error ? error.message : "Trend counts failed";
    if (stale) return { ...stale, fromCache: true, error: message };
    return {
      ok: false,
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      error: message,
      recentLabel: "",
      priorLabel: "",
      recentTotal: null,
      priorTotal: null,
      recentSample: 0,
      priorSample: 0,
      recentSpan: { start: null, end: null },
      topics: [],
      papers: [],
    };
  }
}

export async function getTrendReport(): Promise<TrendReport> {
  "use cache";
  const report = await loadTrends();
  // A failed or stale report is re-checked within seconds; a good one is kept for hours.
  if (report.ok && !report.fromCache) cacheLife("hours");
  else cacheLife("seconds");
  return report;
}
