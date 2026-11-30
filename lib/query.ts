import { TRACKED_CATEGORIES } from "./domains";

export type FeedQuery = {
  categories?: string[];
  q?: string;
  author?: string;
  from?: string;
  to?: string;
  max?: number;
};

const CATEGORY = /^(?:[a-z]{2,}\.[A-Za-z]{2}|[a-z-]+(?:\.[A-Za-z]{2})?)$/;

function stamp(date: string, end: boolean): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return `${date.replaceAll("-", "")}${end ? "2359" : "0000"}`;
}

export function buildSearchQuery(query: FeedQuery): string {
  const parts: string[] = [];
  const requested = (query.categories ?? []).filter((category) => CATEGORY.test(category));
  const usable = requested.length ? requested : [...TRACKED_CATEGORIES];
  parts.push(`(${usable.map((category) => `cat:${category}`).join(" OR ")})`);
  const keyword = (query.q ?? "")
    .replace(/[^\p{L}\p{N}\s.'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  if (keyword) {
    const terms = keyword.split(" ").filter((term) => term.length > 1).slice(0, 7);
    if (terms.length) parts.push(terms.map((term) => `all:${term}`).join(" AND "));
  }
  const author = (query.author ?? "")
    .replace(/[^\p{L}\p{N}\s.'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  if (author) parts.push(`au:"${author}"`);
  const from = query.from ? stamp(query.from, false) : null;
  const to = query.to ? stamp(query.to, true) : null;
  if (from && to) parts.push(`submittedDate:[${from} TO ${to}]`);
  else if (from) parts.push(`submittedDate:[${from} TO 209912312359]`);
  return parts.join(" AND ");
}
