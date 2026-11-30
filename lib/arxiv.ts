import { cacheLife } from "next/cache";
import { TRACKED_CATEGORIES } from "./domains";
import { readCache, readCacheAny, writeCache } from "./disk-cache";
import { parseAtom } from "./arxiv-parse";
import { buildSearchQuery, type FeedQuery } from "./query";
import type { FeedResult, Paper } from "./types";

export type { FeedQuery };

const ARXIV = "https://export.arxiv.org/api/query";
const USER_AGENT = "Arxion/1.0 (research reader; mailto:research@arxion.app)";

let queue: Promise<unknown> = Promise.resolve();
let lastStart = 0;

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = 1100 - (Date.now() - lastStart);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastStart = Date.now();
    return job();
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function fetchAtom(url: string): Promise<string> {
  return enqueue(async () => {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/atom+xml" },
      signal: AbortSignal.timeout(25_000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`arXiv returned ${response.status}`);
    return response.text();
  });
}

function emptyResult(query: string, error: string): FeedResult {
  return {
    ok: false,
    papers: [],
    total: null,
    query,
    fetchedAt: new Date().toISOString(),
    source: "arxiv",
    fromCache: false,
    error,
  };
}

async function loadFeed(query: FeedQuery): Promise<FeedResult> {
  const search = buildSearchQuery(query);
  const max = Math.min(Math.max(query.max ?? 30, 1), 50);
  const url = `${ARXIV}?search_query=${encodeURIComponent(search)}&start=0&max_results=${max}&sortBy=submittedDate&sortOrder=descending`;
  const key = `feed:${url}`;
  const fresh = readCache<FeedResult>(key, 15 * 60 * 1000);
  if (fresh) return fresh;
  try {
    const xml = await fetchAtom(url);
    const parsed = parseAtom(xml);
    const result: FeedResult = {
      ok: true,
      papers: parsed.papers,
      total: parsed.total,
      query: search,
      fetchedAt: parsed.updated || new Date().toISOString(),
      source: "arxiv",
      fromCache: false,
      error: null,
    };
    writeCache(key, result);
    return result;
  } catch (error) {
    const stale = readCacheAny<FeedResult>(key);
    const message = error instanceof Error ? error.message : "arXiv did not respond";
    if (stale) {
      return {
        ...stale,
        fromCache: true,
        error: `Showing a saved copy. ${message}.`,
      };
    }
    return emptyResult(search, `${message}. Saved papers are still available in the Saved tab.`);
  }
}

export async function getFeed(query: FeedQuery = {}): Promise<FeedResult> {
  "use cache";
  cacheLife("minutes");
  return loadFeed(query);
}

export async function getPaper(id: string): Promise<Paper | null> {
  "use cache";
  cacheLife("hours");
  const clean = id.replace(/^arxiv:/i, "").replace(/v\d+$/, "");
  const key = `paper:${clean}`;
  const fresh = readCache<Paper>(key, 12 * 60 * 60 * 1000);
  if (fresh) return fresh;
  try {
    const xml = await fetchAtom(`${ARXIV}?id_list=${encodeURIComponent(clean)}`);
    const paper = parseAtom(xml).papers[0] ?? null;
    if (paper) writeCache(key, paper);
    return paper;
  } catch {
    return readCacheAny<Paper>(key);
  }
}

export async function getWindow(
  from: string,
  to: string,
  max = 40,
): Promise<FeedResult> {
  return getFeed({ from, to, max, categories: [...TRACKED_CATEGORIES] });
}
