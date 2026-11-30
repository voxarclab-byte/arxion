import { cacheLife } from "next/cache";
import { readCache, writeCache } from "./disk-cache";
import type { AuthorReport, LabReport, LabWork } from "./types";

const USER_AGENT = "Arxion/1.0 (research reader)";

function daysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function api(pathname: string, params: Record<string, string>): URL {
  const url = new URL(pathname, "https://api.openalex.org");
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  if (process.env.OPENALEX_API_KEY) url.searchParams.set("api_key", process.env.OPENALEX_API_KEY);
  else if (process.env.OPENALEX_MAILTO) url.searchParams.set("mailto", process.env.OPENALEX_MAILTO);
  return url;
}

async function getJson(url: URL): Promise<unknown> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const text = await response.text();
  const data = JSON.parse(text) as { error?: string; message?: string };
  if (!response.ok) {
    throw new Error(data.message || data.error || `OpenAlex returned ${response.status}`);
  }
  return data;
}

type WorkRow = {
  id?: string;
  display_name?: string;
  publication_date?: string;
  primary_topic?: { display_name?: string };
  ids?: { openalex?: string; arxiv?: string };
};

function toWork(row: WorkRow): LabWork {
  const arxiv = row.ids?.arxiv ?? "";
  const match = arxiv.match(/(\d{4}\.\d{4,5})/);
  return {
    title: row.display_name || "Untitled work",
    date: row.publication_date ?? null,
    topic: row.primary_topic?.display_name ?? null,
    openAlexUrl: row.id ?? null,
    arxivId: match?.[1] ?? null,
  };
}

function tally(works: LabWork[]): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const work of works) {
    const name = work.topic || "Unclassified";
    map.set(name, (map.get(name) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

async function worksFor(filter: string): Promise<LabWork[]> {
  const url = api("/works", {
    filter,
    "per-page": "20",
    sort: "publication_date:desc",
    select: "id,display_name,publication_date,primary_topic,ids",
  });
  const data = (await getJson(url)) as { results?: WorkRow[] };
  return (data.results ?? []).map(toWork);
}

const LAB_NOTICE =
  "These are works OpenAlex links to the institution. The match can include papers outside a lab’s public AI agenda. Titles are shown so you can see the match. This is a sample, not a full history, and it is not a talent or hiring feed.";

async function loadLab(name: string): Promise<LabReport> {
  const query = name.trim().slice(0, 120);
  const key = `lab:${query.toLowerCase()}`;
  const fresh = readCache<LabReport>(key, 12 * 60 * 60 * 1000);
  if (fresh) return fresh;
  const base: LabReport = {
    ok: false,
    query,
    institution: null,
    openAlexId: null,
    fetchedAt: new Date().toISOString(),
    error: null,
    recent: [],
    prior: [],
    recentTopics: [],
    priorTopics: [],
    notice: LAB_NOTICE,
  };
  if (query.length < 2) return { ...base, error: "Enter an institution name." };
  try {
    const search = api("/institutions", {
      search: query,
      "per-page": "1",
      select: "id,display_name",
    });
    const found = (await getJson(search)) as {
      results?: { id?: string; display_name?: string }[];
    };
    const institution = found.results?.[0];
    const rawId = institution?.id?.split("/").pop();
    if (!rawId || !institution?.display_name) {
      return { ...base, error: "OpenAlex did not return an institution for that name." };
    }
    const recentStart = daysAgo(90);
    const priorStart = daysAgo(180);
    const priorEnd = daysAgo(91);
    const [recent, prior] = await Promise.all([
      worksFor(`authorships.institutions.id:${rawId},from_publication_date:${recentStart}`),
      worksFor(
        `authorships.institutions.id:${rawId},from_publication_date:${priorStart},to_publication_date:${priorEnd}`,
      ),
    ]);
    const report: LabReport = {
      ...base,
      ok: true,
      institution: institution.display_name,
      openAlexId: institution.id ?? rawId,
      recent,
      prior,
      recentTopics: tally(recent),
      priorTopics: tally(prior),
    };
    writeCache(key, report);
    return report;
  } catch (error) {
    return {
      ...base,
      error: error instanceof Error ? error.message : "OpenAlex did not respond.",
    };
  }
}

export async function getLab(name: string): Promise<LabReport> {
  "use cache";
  cacheLife("hours");
  return loadLab(name);
}

async function loadAuthor(query: string, authorId?: string): Promise<AuthorReport> {
  const q = query.trim().slice(0, 120);
  const key = `author:${authorId || q.toLowerCase()}`;
  const fresh = readCache<AuthorReport>(key, 12 * 60 * 60 * 1000);
  if (fresh) return fresh;
  const base: AuthorReport = {
    ok: false,
    query: q,
    fetchedAt: new Date().toISOString(),
    error: null,
    candidates: [],
    selected: null,
    works: [],
    notice:
      "Names are matched by OpenAlex. Two people can share a name. The institution and work list are there so you can check the match.",
  };
  try {
    let selectedId = authorId;
    let candidates: AuthorReport["candidates"] = [];
    if (!selectedId) {
      const search = api("/authors", {
        search: q,
        "per-page": "5",
        select: "id,display_name,works_count,last_known_institutions",
      });
      const found = (await getJson(search)) as {
        results?: {
          id?: string;
          display_name?: string;
          works_count?: number;
          last_known_institutions?: { display_name?: string }[];
        }[];
      };
      candidates = (found.results ?? []).map((row) => ({
        id: row.id?.split("/").pop() || "",
        name: row.display_name || "Unknown",
        institution: row.last_known_institutions?.[0]?.display_name ?? null,
        worksCount: row.works_count ?? null,
      })).filter((row) => row.id);
      selectedId = candidates[0]?.id;
      if (!selectedId) return { ...base, error: "OpenAlex did not find an author with that name." };
    }
    const works = await worksFor(`authorships.author.id:${selectedId}`);
    const selected = candidates.find((candidate) => candidate.id === selectedId) ?? {
      id: selectedId,
      name: q || selectedId,
      institution: null,
      worksCount: null,
    };
    const report: AuthorReport = { ...base, ok: true, candidates, selected, works };
    writeCache(key, report);
    return report;
  } catch (error) {
    return { ...base, error: error instanceof Error ? error.message : "OpenAlex did not respond." };
  }
}

export async function getAuthor(query: string, authorId?: string): Promise<AuthorReport> {
  "use cache";
  cacheLife("hours");
  return loadAuthor(query, authorId);
}

