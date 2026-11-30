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

export const ARXIV_BUSY_MESSAGE =
  "arXiv is getting a lot of requests right now and asked apps to slow down for a moment. This usually clears within a minute.";
const ARXIV_DOWN_MESSAGE = "arXiv did not answer in time. This is usually brief.";

export class ArxivBusyError extends Error {
  constructor() {
    super(ARXIV_BUSY_MESSAGE);
    this.name = "ArxivBusyError";
  }
}

function isBusy(error: unknown): boolean {
  return error instanceof Error && (error.name === "ArxivBusyError" || error.message === ARXIV_BUSY_MESSAGE);
}

function friendly(error: unknown): string {
  if (isBusy(error)) return ARXIV_BUSY_MESSAGE;
  if (error instanceof Error && /timeout|abort/i.test(error.name + error.message)) return ARXIV_DOWN_MESSAGE;
  return "arXiv could not be reached just now.";
}

async function fetchAtom(url: string): Promise<string> {
  return enqueue(async () => {
    // One polite retry: arXiv asks clients to wait a few seconds after a 429/503.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/atom+xml" },
        signal: AbortSignal.timeout(25_000),
        cache: "no-store",
      });
      if (response.ok) return response.text();
      if (response.status === 429 || response.status === 503) {
        if (attempt === 0) {
          const after = Number(response.headers.get("retry-after"));
          const wait = Number.isFinite(after) && after > 0 ? Math.min(after * 1000, 4000) : 3000;
          await new Promise((resolve) => setTimeout(resolve, wait));
          continue;
        }
        throw new ArxivBusyError();
      }
      throw new Error(`arXiv returned ${response.status}`);
    }
    throw new ArxivBusyError();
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

function feedUrl(query: FeedQuery) {
  const search = buildSearchQuery(query);
  const max = Math.min(Math.max(query.max ?? 30, 1), 50);
  const url = `${ARXIV}?search_query=${encodeURIComponent(search)}&start=0&max_results=${max}&sortBy=submittedDate&sortOrder=descending`;
  return { search, url, key: `feed:${url}` };
}

// Cached layer. A failure is cached only for seconds (cacheLife "seconds"), so an arXiv
// rate-limit answer is re-checked almost immediately instead of being kept like a good feed.
async function loadFeedLive(query: FeedQuery): Promise<FeedResult> {
  "use cache";
  const { search, url, key } = feedUrl(query);
  const fresh = readCache<FeedResult>(key, 15 * 60 * 1000);
  if (fresh) {
    cacheLife("minutes");
    return fresh;
  }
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
    cacheLife("minutes");
    return result;
  } catch (error) {
    cacheLife("seconds");
    const stale = readCacheAny<FeedResult>(key);
    const busy = isBusy(error);
    if (stale) {
      return {
        ...stale,
        fromCache: true,
        busy,
        error: busy
          ? "arXiv is busy right now, so this is the most recent copy Arxion saved."
          : "arXiv could not be reached, so this is the most recent copy Arxion saved.",
      };
    }
    return { ...emptyResult(search, friendly(error)), busy };
  }
}

export async function getFeed(query: FeedQuery = {}): Promise<FeedResult> {
  return loadFeedLive(query);
}

export type PaperLookup = { paper: Paper | null; error: string | null; busy: boolean };

async function loadPaperLive(clean: string): Promise<PaperLookup> {
  "use cache";
  const key = `paper:${clean}`;
  const fresh = readCache<Paper>(key, 12 * 60 * 60 * 1000);
  if (fresh) {
    cacheLife("hours");
    return { paper: fresh, error: null, busy: false };
  }
  try {
    const xml = await fetchAtom(`${ARXIV}?id_list=${encodeURIComponent(clean)}`);
    const paper = parseAtom(xml).papers[0] ?? null;
    if (paper) {
      writeCache(key, paper);
      cacheLife("hours");
      return { paper, error: null, busy: false };
    }
    cacheLife("minutes");
    return { paper: null, error: "arXiv has no paper with this id. It may be mistyped or withdrawn.", busy: false };
  } catch (error) {
    cacheLife("seconds");
    const stale = readCacheAny<Paper>(key);
    if (stale) return { paper: stale, error: null, busy: false };
    return { paper: null, error: friendly(error), busy: isBusy(error) };
  }
}

/** Like getPaper, but says why a paper is missing (not found vs arXiv busy/unreachable). */
export async function getPaperResult(id: string): Promise<PaperLookup> {
  const clean = id.replace(/^arxiv:/i, "").replace(/v\d+$/, "");
  return loadPaperLive(clean);
}

export async function getPaper(id: string): Promise<Paper | null> {
  return (await getPaperResult(id)).paper;
}

export async function getWindow(
  from: string,
  to: string,
  max = 40,
): Promise<FeedResult> {
  return getFeed({ from, to, max, categories: [...TRACKED_CATEGORIES] });
}
