import { XMLParser } from "fast-xml-parser";
import type { Paper } from "./types";
import { cleanText, githubUrls } from "./text";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  removeNSPrefix: true,
  isArray: (name) => ["entry", "author", "link", "category"].includes(name),
});

type XmlLink = { href?: string; rel?: string; title?: string; type?: string };
type XmlAuthor = { name?: string };
type XmlCategory = { term?: string };
type XmlEntry = {
  id?: string;
  title?: string;
  summary?: string;
  published?: string;
  updated?: string;
  author?: XmlAuthor[];
  link?: XmlLink[];
  category?: XmlCategory[];
  primary_category?: { term?: string };
  comment?: string;
  journal_ref?: string;
  doi?: string;
};

export function parseArxivId(raw: string): { id: string; version: string } {
  const modern = raw.match(/(\d{4}\.\d{4,5})(v\d+)?/);
  if (modern) return { id: modern[1], version: modern[2] ?? "" };
  const legacy = raw.match(/((?:[a-z-]+)(?:\.[A-Z]{2})?\/\d{7})(v\d+)?/i);
  if (legacy) return { id: legacy[1], version: legacy[2] ?? "" };
  return { id: raw.trim(), version: "" };
}

function asText(value: unknown): string {
  if (typeof value === "string") return cleanText(value);
  if (typeof value === "number") return String(value);
  return "";
}

export function entryToPaper(entry: XmlEntry): Paper | null {
  const title = asText(entry.title);
  if (!title || title.toLowerCase() === "error") return null;
  const idRaw = asText(entry.id);
  const { id, version } = parseArxivId(idRaw);
  const modern = /^\d{4}\.\d{4,5}$/.test(id);
  const legacy = /^[a-z-]+(?:\.[A-Z]{2})?\/\d{7}$/i.test(id);
  if (!modern && !legacy) return null;
  const links = entry.link ?? [];
  const abs =
    links.find((link) => link.rel === "alternate" && link.href)?.href ??
    `https://arxiv.org/abs/${id}`;
  const pdf =
    links.find((link) => link.title === "pdf" || link.type === "application/pdf")?.href ??
    `https://arxiv.org/pdf/${id}`;
  const categories = (entry.category ?? [])
    .map((category) => category.term)
    .filter((term): term is string => Boolean(term));
  const primary = entry.primary_category?.term || categories[0] || "unknown";
  return {
    id,
    version: version || "v?",
    title,
    abstract: asText(entry.summary),
    authors: (entry.author ?? []).map((author) => asText(author.name)).filter(Boolean),
    categories,
    primaryCategory: primary,
    published: asText(entry.published),
    updated: asText(entry.updated),
    absUrl: abs.replace(/v\d+$/, "") || `https://arxiv.org/abs/${id}`,
    pdfUrl: pdf,
    comment: asText(entry.comment) || null,
    journalRef: asText(entry.journal_ref) || null,
    doi: asText(entry.doi) || null,
  };
}

export function parseAtom(xml: string): { papers: Paper[]; total: number | null; updated: string | null } {
  const doc = parser.parse(xml) as {
    feed?: {
      totalResults?: string | number;
      updated?: string;
      entry?: XmlEntry[];
    };
  };
  const feed = doc.feed;
  if (!feed) return { papers: [], total: null, updated: null };
  const totalRaw = feed.totalResults;
  const total = totalRaw === undefined ? null : Number(totalRaw);
  const papers = (feed.entry ?? [])
    .map(entryToPaper)
    .filter((paper): paper is Paper => paper !== null);
  return {
    papers,
    total: Number.isFinite(total) ? total : null,
    updated: feed.updated ?? null,
  };
}

export function paperGithub(paper: Paper): string[] {
  return githubUrls(`${paper.abstract}\n${paper.comment ?? ""}`);
}
