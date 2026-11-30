import { cacheLife } from "next/cache";
import { z } from "zod";
import { getPaper } from "./arxiv";
import { abstractChecks, authorClaims, benchmarkSentences, auditAnswer, keywordsFromQuestion } from "./text";
import type { AiReading, AskResult, EvidenceStatus, ReadingResult } from "./types";
import { getFeed } from "./arxiv";

const STATUSES = ["established", "promising", "preliminary", "speculative", "unassessed"] as const;

const readingSchema = z.object({
  plainSummary: z.string().min(20).max(700),
  whyItMatters: z.string().max(500).nullable().optional(),
  limitations: z.string().max(500).nullable().optional(),
  evidence: z.enum(STATUSES),
  evidenceNote: z.string().min(10).max(400),
  claims: z
    .array(
      z.object({
        text: z.string().min(8).max(300),
        evidence: z.enum(STATUSES),
        note: z.string().max(300),
      }),
    )
    .max(4)
    .optional(),
  impact: z
    .object({
      researcher: z.string().max(280).nullable().optional(),
      builder: z.string().max(280).nullable().optional(),
      investor: z.string().max(280).nullable().optional(),
      policymaker: z.string().max(280).nullable().optional(),
      public: z.string().max(280).nullable().optional(),
    })
    .optional(),
});

const askSchema = z.object({
  sufficient: z.boolean(),
  answer: z.string().max(1800),
  usedIds: z.array(z.string()).max(8),
});

export type AiConfig = {
  provider: string;
  model: string;
  base: string;
  key: string;
};

export function getAiConfig(): AiConfig | null {
  const gateway = process.env.AI_GATEWAY_API_KEY;
  if (gateway) {
    return {
      provider: "Vercel AI Gateway",
      model: process.env.ARXION_MODEL || "openai/gpt-4o-mini",
      base: (process.env.AI_GATEWAY_BASE_URL || "https://ai-gateway.vercel.sh/v1").replace(/\/$/, ""),
      key: gateway,
    };
  }
  const openai = process.env.OPENAI_API_KEY;
  if (openai) {
    return {
      provider: "OpenAI-compatible API",
      model: process.env.ARXION_MODEL || "gpt-4o-mini",
      base: (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
      key: openai,
    };
  }
  return null;
}

async function complete(config: AiConfig, system: string, user: string): Promise<string> {
  const body = {
    model: config.model,
    temperature: 0,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: { type: "json_object" },
  };
  const send = (payload: unknown) =>
    fetch(`${config.base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(40_000),
    });
  let response = await send(body);
  if (!response.ok) {
    response = await send({ ...body, response_format: undefined });
  }
  if (!response.ok) throw new Error(`Model request failed (${response.status})`);
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("The model returned an empty reading.");
  return content;
}

function abstractReading(paper: { title: string; abstract: string }, notice: string): ReadingResult {
  return {
    mode: "abstract",
    checks: abstractChecks(paper),
    authorClaims: authorClaims(paper.abstract),
    benchmarkSentences: benchmarkSentences(paper.abstract),
    ai: null,
    notice,
  };
}

async function loadReading(id: string, allowAi = true): Promise<ReadingResult> {
  const paper = await getPaper(id);
  if (!paper) {
    return abstractReading(
      { title: "", abstract: "" },
      "Arxion could not load this paper from arXiv, so it will not write a reading.",
    );
  }
  const base = abstractReading(
    paper,
    "This page shows the authors’ abstract. Arxion has not judged the paper.",
  );
  const config = allowAi ? getAiConfig() : null;
  if (!config) {
    return {
      ...base,
      notice:
        "Plain-language readings are off until an AI key is set on the server. You are reading the authors’ own words.",
    };
  }
  const system = `You are Arxion, a careful research reader. Use ONLY the title and abstract provided. Do not invent numbers, affiliations, code, citations, or results that are not written there. If the abstract does not support a field, use null. Evidence must be one of: established, promising, preliminary, speculative, unassessed. Use established only when the abstract states a proof or a formal result the authors present as shown. Otherwise prefer preliminary or unassessed. evidenceNote must say what in the abstract supports the label. Return JSON only.`;
  const user = JSON.stringify({
    id: paper.id,
    title: paper.title,
    abstract: paper.abstract,
    categories: paper.categories,
  });
  try {
    const raw = await complete(config, system, user);
    const parsed = readingSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return { ...base, notice: "The model reply was not usable. The abstract is shown instead." };
    }
    const data = parsed.data;
    const ai: AiReading = {
      provider: config.provider,
      model: config.model,
      generatedAt: new Date().toISOString(),
      plainSummary: data.plainSummary.trim(),
      whyItMatters: data.whyItMatters?.trim() || null,
      limitations: data.limitations?.trim() || null,
      evidence: data.evidence as EvidenceStatus,
      evidenceNote: data.evidenceNote.trim(),
      claims: (data.claims ?? []).map((claim) => ({
        text: claim.text.trim(),
        evidence: claim.evidence,
        note: claim.note.trim(),
      })),
      impact: {
        researcher: data.impact?.researcher?.trim() || null,
        builder: data.impact?.builder?.trim() || null,
        investor: data.impact?.investor?.trim() || null,
        policymaker: data.impact?.policymaker?.trim() || null,
        public: data.impact?.public?.trim() || null,
      },
    };
    return {
      ...base,
      mode: "ai",
      ai,
      notice: `AI-generated by ${config.provider} (${config.model}) from the abstract only. Check the paper.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The model request failed";
    return { ...base, notice: `${message}. The abstract is shown instead.` };
  }
}

async function cachedReading(id: string, mode: string): Promise<ReadingResult> {
  "use cache";
  cacheLife("hours");
  return loadReading(id, mode !== "abstract");
}

export async function getReading(id: string): Promise<ReadingResult> {
  const config = getAiConfig();
  return cachedReading(id, config ? `${config.provider}:${config.model}` : "abstract");
}

async function loadAsk(question: string): Promise<AskResult> {
  const interpreted = keywordsFromQuestion(question);
  const fetchedAt = new Date().toISOString();
  if (!interpreted) {
    return {
      question,
      interpreted: "",
      papers: [],
      answer: null,
      citations: [],
      mode: "refused",
      notice: "Add a few concrete words. Arxion will not guess from an empty question.",
      fetchedAt,
    };
  }
  const feed = await getFeed({ q: interpreted, max: 8 });
  if (!feed.ok) {
    return {
      question,
      interpreted,
      papers: [],
      answer: null,
      citations: [],
      mode: "refused",
      notice: feed.error || "arXiv did not respond, so Arxion will not answer.",
      fetchedAt,
    };
  }
  if (feed.papers.length === 0) {
    return {
      question,
      interpreted,
      papers: [],
      answer: null,
      citations: [],
      mode: "refused",
      notice: "No papers matched in the fields Arxion searches. Arxion will not answer from general knowledge.",
      fetchedAt,
    };
  }
  const config = getAiConfig();
  if (!config) {
    return {
      question,
      interpreted,
      papers: feed.papers,
      answer: null,
      citations: [],
      mode: "retrieval",
      notice:
        "Arxion found these papers and will not write an answer without a configured model. Read them at the source.",
      fetchedAt,
    };
  }
  const packet = feed.papers
    .map((paper) => `[${paper.id}] ${paper.title}\n${paper.abstract}`)
    .join("\n\n");
  const system = `You answer only from the provided arXiv abstracts. Every sentence that states a claim must end with the arXiv id in brackets, like [2601.00001]. Use only ids from the packet. If the abstracts are not enough, set sufficient to false and answer to an empty string. Do not add outside knowledge. Return JSON: {"sufficient": boolean, "answer": string, "usedIds": string[]}.`;
  try {
    const raw = await complete(config, system, `Question: ${question}\n\nPapers:\n${packet}`);
    const parsed = askSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || !parsed.data.sufficient || !parsed.data.answer.trim()) {
      return {
        question,
        interpreted,
        papers: feed.papers,
        answer: null,
        citations: [],
        mode: "refused",
        notice: "These papers are not enough to answer that, so Arxion will not guess.",
        fetchedAt,
      };
    }
    const allowed = new Set(feed.papers.map((paper) => paper.id));
    const audit = auditAnswer(parsed.data.answer, allowed);
    if (!audit.ok) {
      return {
        question,
        interpreted,
        papers: feed.papers,
        answer: null,
        citations: [],
        mode: "refused",
        notice: "The draft answer cited a paper that was not retrieved, so Arxion discarded it.",
        fetchedAt,
      };
    }
    return {
      question,
      interpreted,
      papers: feed.papers,
      answer: parsed.data.answer.trim(),
      citations: audit.citations,
      mode: "grounded",
      notice: `AI-generated by ${config.provider} (${config.model}) from the abstracts below. Check the papers.`,
      fetchedAt,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The model request failed";
    return {
      question,
      interpreted,
      papers: feed.papers,
      answer: null,
      citations: [],
      mode: "retrieval",
      notice: `${message}. The retrieved papers are listed so you can read them yourself.`,
      fetchedAt,
    };
  }
}

async function cachedAsk(question: string, mode: string): Promise<AskResult> {
  "use cache";
  cacheLife("minutes");
  void mode;
  return loadAsk(question);
}

export async function askArxion(question: string): Promise<AskResult> {
  const config = getAiConfig();
  return cachedAsk(question.slice(0, 500), config ? config.model : "retrieval");
}
