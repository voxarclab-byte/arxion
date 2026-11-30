import { cacheLife } from "next/cache";
import { readCache, readCacheAny, writeCache } from "./disk-cache";
import { bibtexFromPaper, githubUrls, parseVersions } from "./text";
import type { Enrichment, Paper } from "./types";

const USER_AGENT = "Arxion/1.0 (research reader; mailto:research@arxion.app)";

function empty(paper: Paper, notes: string[]): Enrichment {
  return {
    affiliations: [],
    citationCount: null,
    citationSource: null,
    influentialCitationCount: null,
    semanticScholarUrl: null,
    tldr: null,
    githubUrls: githubUrls(`${paper.abstract}\n${paper.comment ?? ""}`),
    bibtex: bibtexFromPaper(paper),
    bibtexSource: "generated",
    openAlexUrl: null,
    versions: [],
    notes,
  };
}

async function getText(url: string, headers: Record<string, string>, timeout = 12_000): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, ...headers },
      signal: AbortSignal.timeout(timeout),
      cache: "no-store",
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

async function loadEnrichment(paper: Paper): Promise<Enrichment> {
  const key = `enrich:${paper.id}`;
  const fresh = readCache<Enrichment>(key, 12 * 60 * 60 * 1000);
  if (fresh) return fresh;
  const notes: string[] = [];
  const enrichment = empty(paper, notes);

  const openAlexHeaders: Record<string, string> = {};
  const openAlex = new URL(`https://api.openalex.org/works/https://arxiv.org/abs/${paper.id}`);
  if (process.env.OPENALEX_API_KEY) openAlex.searchParams.set("api_key", process.env.OPENALEX_API_KEY);
  else if (process.env.OPENALEX_MAILTO) openAlex.searchParams.set("mailto", process.env.OPENALEX_MAILTO);

  const s2 = new URL(`https://api.semanticscholar.org/graph/v1/paper/ARXIV:${paper.id}`);
  s2.searchParams.set(
    "fields",
    "title,citationCount,influentialCitationCount,url,tldr,externalIds",
  );
  const s2Headers: Record<string, string> = {};
  if (process.env.S2_API_KEY) s2Headers["x-api-key"] = process.env.S2_API_KEY;

  const [alexRaw, s2Raw, bibtex, absHtml] = await Promise.all([
    getText(openAlex.toString(), openAlexHeaders),
    getText(s2.toString(), s2Headers),
    getText(`https://arxiv.org/bibtex/${paper.id}`, { Accept: "text/plain" }),
    getText(`https://arxiv.org/abs/${paper.id}`, { Accept: "text/html" }, 10_000),
  ]);

  if (alexRaw) {
    try {
      const data = JSON.parse(alexRaw) as {
        id?: string;
        cited_by_count?: number;
        authorships?: {
          author?: { display_name?: string };
          institutions?: { display_name?: string }[];
        }[];
      };
      enrichment.openAlexUrl = data.id ?? null;
      enrichment.affiliations = (data.authorships ?? [])
        .map((row) => ({
          name: row.author?.display_name ?? "Unknown author",
          institution: row.institutions?.[0]?.display_name ?? null,
        }))
        .filter((row) => row.name !== "Unknown author" || row.institution);
      if (typeof data.cited_by_count === "number") {
        enrichment.citationCount = data.cited_by_count;
        enrichment.citationSource = "openalex";
      }
    } catch {
      notes.push("OpenAlex returned a record Arxion could not read.");
    }
  } else {
    notes.push("OpenAlex has no matching record yet, or the request failed.");
  }

  if (s2Raw) {
    try {
      const data = JSON.parse(s2Raw) as {
        url?: string;
        citationCount?: number;
        influentialCitationCount?: number;
        tldr?: { text?: string } | null;
      };
      enrichment.semanticScholarUrl = data.url ?? null;
      if (typeof data.citationCount === "number") {
        enrichment.citationCount = data.citationCount;
        enrichment.citationSource = "semantic-scholar";
      }
      enrichment.influentialCitationCount =
        typeof data.influentialCitationCount === "number" ? data.influentialCitationCount : null;
      enrichment.tldr = data.tldr?.text ?? null;
    } catch {
      notes.push("Semantic Scholar returned a record Arxion could not read.");
    }
  } else {
    notes.push("Semantic Scholar has no matching record yet, or the request failed.");
  }

  if (bibtex && bibtex.includes("@")) {
    enrichment.bibtex = bibtex.trim();
    enrichment.bibtexSource = "arxiv";
  }

  if (absHtml) {
    enrichment.versions = parseVersions(absHtml);
    if (enrichment.versions.length === 0) {
      notes.push("The arXiv abstract page did not yield a version list. The history link still opens the source.");
    }
  }

  enrichment.notes = notes;
  writeCache(key, enrichment);
  return enrichment;
}

export async function getEnrichment(paper: Paper): Promise<Enrichment> {
  "use cache";
  cacheLife("hours");
  try {
    return await loadEnrichment(paper);
  } catch {
    return readCacheAny<Enrichment>(`enrich:${paper.id}`) ?? empty(paper, ["Enrichment failed."]);
  }
}
