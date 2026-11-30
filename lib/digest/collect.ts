import { parseAtom } from "../arxiv-parse";
import type { Paper } from "../types";
import { arxivStamp } from "./time";
import type { LabPost } from "./types";

export const DIGEST_CATEGORIES = ["cs.AI", "cs.LG", "cs.CL", "cs.CV", "cs.RO"] as const;
const ARXIV = "https://export.arxiv.org/api/query";
const UA = "Arxion/1.0 (daily digest; https://arxion-kohl.vercel.app)";
const PAGE = 500;
const MAX = 3000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchText(url: string, timeoutMs = 30_000, accept = "*/*"): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(url, { headers: { "User-Agent": UA, Accept: accept }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    if (response.ok) return response.text();
    if ((response.status === 429 || response.status === 503) && attempt < 2) {
      await sleep(4000 * (attempt + 1));
      continue;
    }
    throw new Error(`${new URL(url).host} returned ${response.status}`);
  }
  throw new Error(`${new URL(url).host} kept asking us to slow down`);
}

/** Every paper first submitted in the window, in the digest categories (arXiv API, paged politely). */
export async function fetchCandidates(from: Date, to: Date): Promise<Paper[]> {
  const cats = DIGEST_CATEGORIES.map((cat) => `cat:${cat}`).join(" OR ");
  const search = `(${cats}) AND submittedDate:[${arxivStamp(from)} TO ${arxivStamp(to)}]`;
  const seen = new Map<string, Paper>();
  for (let start = 0; start < MAX; start += PAGE) {
    if (start > 0) await sleep(3100);
    const url = `${ARXIV}?search_query=${encodeURIComponent(search)}&start=${start}&max_results=${PAGE}&sortBy=submittedDate&sortOrder=descending`;
    const parsed = parseAtom(await fetchText(url, 60_000, "application/atom+xml"));
    for (const paper of parsed.papers) {
      const t = Date.parse(paper.published);
      if (Number.isFinite(t) && t >= from.getTime() && t <= to.getTime() + 60_000) seen.set(paper.id, paper);
    }
    if (parsed.papers.length < PAGE || (parsed.total !== null && start + PAGE >= parsed.total)) break;
  }
  return [...seen.values()];
}

function rssItems(xml: string): { title: string; link: string; date: string; categories: string[] }[] {
  const strip = (value: string) => value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "").trim();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((match) => {
    const body = match[1];
    const pick = (tag: string) => strip(body.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? "");
    return {
      title: pick("title"),
      link: pick("link"),
      date: pick("pubDate") || pick("dc:date"),
      categories: [...body.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map((c) => strip(c[1])),
    };
  });
}

type LabSource = { lab: string; load: (from: Date, to: Date) => Promise<LabPost[]> };

function rssSource(lab: string, url: string, keep?: (categories: string[]) => boolean): LabSource {
  return {
    lab,
    async load(from, to) {
      const items = rssItems(await fetchText(url, 20_000));
      return items
        .filter((item) => {
          const t = Date.parse(item.date);
          return Number.isFinite(t) && t >= from.getTime() && t <= to.getTime() && (!keep || keep(item.categories));
        })
        .map((item) => ({ lab, title: item.title, url: item.link, published: new Date(item.date).toISOString() }));
    },
  };
}

/** Anthropic has no RSS feed: read its sitemap, then the publish date printed on recently changed pages. */
const anthropic: LabSource = {
  lab: "Anthropic",
  async load(from, to) {
    const xml = await fetchText("https://www.anthropic.com/sitemap.xml", 20_000);
    const recent = [...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)]
      .map((m) => ({ url: m[1], lastmod: Date.parse(m[2]) }))
      .filter((row) => /anthropic\.com\/(news|research)\/[^/]+$/.test(row.url) && !/\/research\/team\//.test(row.url))
      .filter((row) => Number.isFinite(row.lastmod) && row.lastmod >= from.getTime())
      .sort((a, b) => b.lastmod - a.lastmod)
      .slice(0, 8);
    const posts: LabPost[] = [];
    for (const row of recent) {
      try {
        const html = await fetchText(row.url, 15_000, "text/html");
        const published = html.match(/article:published_time"\s+content="([^"]+)"/)?.[1] ?? html.match(/"datePublished":"([^"]+)"/)?.[1];
        const title = (html.match(/<meta property="og:title" content="([^"]+)"/)?.[1] ?? html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "").replace(/\s*\\?[|–-]\s*Anthropic\s*$/, "").trim();
        const t = published ? Date.parse(published) : NaN;
        // Anthropic stamps dates at 00:00 UTC, so compare by calendar day.
        if (Number.isFinite(t) && t >= from.getTime() - 24 * 3600_000 && t <= to.getTime() && title) {
          posts.push({ lab: "Anthropic", title: decodeEntities(title), url: row.url, published: new Date(t).toISOString() });
        }
      } catch {
        // One unreadable page should not hide the others.
      }
    }
    return posts;
  },
};

function decodeEntities(value: string): string {
  return value.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

export const LAB_SOURCES: LabSource[] = [
  rssSource("OpenAI", "https://openai.com/news/rss.xml", (cats) => cats.some((cat) => /research|science|safety|publication|alignment/i.test(cat))),
  anthropic,
  rssSource("Google DeepMind", "https://deepmind.google/blog/rss.xml"),
  rssSource("Google Research", "https://research.google/blog/rss/"),
];

export async function fetchLabPosts(from: Date, to: Date): Promise<{ posts: LabPost[]; checked: string[]; failed: string[] }> {
  const results = await Promise.allSettled(LAB_SOURCES.map((source) => source.load(from, to)));
  const posts: LabPost[] = [];
  const checked: string[] = [];
  const failed: string[] = [];
  results.forEach((result, index) => {
    const lab = LAB_SOURCES[index].lab;
    if (result.status === "fulfilled") {
      checked.push(lab);
      posts.push(...result.value.map((post) => ({ ...post, title: decodeEntities(post.title) })));
    } else failed.push(lab);
  });
  posts.sort((a, b) => b.published.localeCompare(a.published));
  return { posts, checked, failed };
}

/** True when a URL answers with a non-error status (HEAD, then GET for servers that refuse HEAD). */
export async function resolves(url: string): Promise<boolean> {
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const response = await fetch(url, { method, redirect: "follow", headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000), cache: "no-store" });
      if (response.status < 400) return true;
      if (method === "GET" || ![403, 405, 501].includes(response.status)) return false;
    } catch {
      if (method === "GET") return false;
    }
  }
  return false;
}
