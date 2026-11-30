import type { EvidenceStatus } from "../types";

export const LIMITS = { headline: 14, keyResult: 30, method: 26, why: 26, limits: 26, result: 30, caveat: 20 } as const;

const HYPE =
  /\b(groundbreaking|revolutionary|revolutioni[sz]\w*|breakthrough\w*|game[- ]chang\w*|unprecedented|remarkabl\w*|stunning|paradigm[- ]shift\w*|incredibl\w*|astonishing|major|significant(?:ly)?|dramatic(?:ally)?|drastic(?:ally)?|massive(?:ly)?|huge(?:ly)?|vast(?:ly)?|crucial(?:ly)?|critical(?:ly)?|vital|pivotal|transformative|powerful|novel|cutting[- ]edge|superior|impressive(?:ly)?|exceptional(?:ly)?|unparalleled|seamless(?:ly)?|robust(?:ly)?|key enabler|landmark)\b/i;
const SOTA = /\b(state[- ]of[- ]the[- ]art|sota)\b/i;
const NUMBER = /\d+(?:,\d{3})*(?:\.\d+)?/g;
// Units that change a number's meaning when dropped or swapped.
const UNIT = /^\s?(%|×|x(?![a-z])|-?fold\b|times\b|pp\b|percentage points?\b|points?\b|[KMBT]\b|billion\b|million\b|GB\b|ms\b|hours?\b|h\b|days?\b|fps\b|tokens?\b)/i;

export function words(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function normalizeNumber(raw: string): string {
  const plain = raw.replace(/,/g, "");
  return plain.includes(".") ? plain.replace(/0+$/, "").replace(/\.$/, "") : plain;
}

function normalizeUnit(raw: string | undefined): string {
  if (!raw) return "";
  const u = raw.trim().toLowerCase();
  if (u === "x" || u === "×" || u.endsWith("fold") || u === "times") return "×";
  if (u.startsWith("percentage point") || u === "pp") return "pp";
  if (u.startsWith("point")) return "pt";
  if (u === "billion") return "b";
  if (u === "million") return "m";
  if (u === "hours" || u === "hour" || u === "h") return "h";
  if (u.startsWith("day")) return "d";
  if (u.startsWith("token")) return "tok";
  return u;
}

type Token = { n: string; unit: string };

/** Numbers with the unit written right after them (`84%`, `45×`, `7B`, `2.0`). Range ends inherit the unit (`3-30%`). */
/** Undo common LaTeX in arXiv abstracts: "$7.1\\times$" → "7.1×", "84\\%" → "84%". */
function delatex(text: string): string {
  return text.replace(/\$?\s?\\times\s?\$?/g, "×").replace(/\\%/g, "%").replace(/\$(\d[\d.,]*)\$/g, "$1");
}

export function tokensIn(raw: string): Token[] {
  const text = delatex(raw);
  const tokens: Token[] = [];
  const matches = [...text.matchAll(NUMBER)];
  matches.forEach((m, i) => {
    const after = text.slice((m.index ?? 0) + m[0].length);
    let unit = normalizeUnit(after.match(UNIT)?.[1]);
    if (!unit) {
      const next = matches[i + 1];
      const gap = next ? text.slice((m.index ?? 0) + m[0].length, next.index) : "";
      if (next && /^\s?(?:--|-|–|—|to|and|,|, and|or)\s?$/.test(gap)) {
        unit = normalizeUnit(text.slice((next.index ?? 0) + next[0].length).match(UNIT)?.[1]);
      }
    }
    tokens.push({ n: normalizeNumber(m[0]), unit });
  });
  return tokens;
}

export function numbersIn(text: string): string[] {
  return [...text.matchAll(NUMBER)].map((m) => normalizeNumber(m[0]));
}

/** Numbers in `text` that do not appear anywhere in the source (title, abstract, comment). */
export function unsupportedNumbers(text: string, source: string): string[] {
  const allowed = new Set(numbersIn(source));
  return numbersIn(text).filter((n) => !allowed.has(n));
}

/** Numbers whose unit was dropped or changed compared with every use in the source. */
export function unitProblems(text: string, source: string): string[] {
  const src = tokensIn(source);
  const problems: string[] = [];
  for (const token of tokensIn(text)) {
    const units = new Set(src.filter((s) => s.n === token.n).map((s) => s.unit));
    if (!units.size || units.has(token.unit)) continue;
    // A bare number where the source always attaches a meaningful unit, or a different unit.
    const meaningful = [...units].filter((u) => u);
    // "×" written for a bare source number is fine when the source states a multiple near it ("7.1 and 8.1 times faster").
    if (token.unit === "×" && !meaningful.length && /(\d)[^.;]{0,40}\b(times|fold|faster|speed-?ups?|×)/i.test(source.slice(Math.max(0, source.indexOf(token.n)), source.indexOf(token.n) + 60))) continue;
    if (!token.unit && meaningful.length === units.size) problems.push(`${token.n} (needs ${meaningful[0]})`);
    else if (token.unit && !units.has(token.unit)) problems.push(`${token.n}${token.unit} (source: ${meaningful.join("/") || "no unit"})`);
  }
  return problems;
}

/** Comparatives glued to ranges ("over 94-98%") read wrongly. */
function badRange(text: string): boolean {
  return /\b(over|above|more than|under|below|less than|at least|up to|nearly|almost|about|around)\s+\d[\d.,]*\s?%?\s?(?:-|–|to)\s?\d/i.test(text);
}

const GENERIC_LIMITS = /\b(specific|selected|certain|particular|limited|some|chosen|select)\s+(\w+\s){0,2}?(tasks?|models?|datasets?|benchmarks?|settings?|architectures?|domains?|scenarios?|hardware|environments?|configurations?|pipelines?|backbones?|scales?|sizes?)\b/i;

/** "Limits" must name the stated scope (numbers, names, settings), not "tested on specific tasks". */
export function genericLimits(text: string): boolean {
  if (!GENERIC_LIMITS.test(text)) return false;
  const hasNumber = /\d/.test(text);
  const hasName = /\b[A-Z][A-Za-z0-9]*[A-Z0-9][A-Za-z0-9-]*\b|\b[A-Z][a-z]+[A-Z]\w*/.test(text.replace(/^\S+\s/, ""));
  return !(hasNumber || hasName);
}

export type FieldCheck = { ok: boolean; reason?: string; numbers: number; fixable: boolean };

/** The digest's rigor rules for one block of model-written text about one paper. */
export function checkFields(fields: Record<string, string>, limits: Record<string, number>, source: string): FieldCheck {
  let numbers = 0;
  const fixes: string[] = [];
  for (const [name, value] of Object.entries(fields)) {
    if (typeof value !== "string" || !value.trim()) return { ok: false, reason: `empty ${name}`, numbers, fixable: true };
    if (/https?:\/\//i.test(value)) return { ok: false, reason: `${name} contains a link`, numbers, fixable: true };
    numbers += numbersIn(value).length;
    const missing = unsupportedNumbers(value, source);
    if (missing.length) return { ok: false, reason: `${name} has numbers not in the abstract: ${missing.slice(0, 4).join(", ")}`, numbers, fixable: true };
    const max = limits[name];
    if (max && words(value) > max) fixes.push(`${name} too long (${words(value)} words, max ${max})`);
    const units = unitProblems(value, source);
    if (units.length) fixes.push(`${name} drops or changes units: ${units.slice(0, 3).join(", ")}`);
    if (badRange(value)) fixes.push(`${name} puts a comparative before a range; state the range exactly`);
    const hype = value.match(HYPE)?.[0];
    if (hype && !new RegExp(`\\b${hype}\\b`, "i").test(source)) fixes.push(`${name} uses the hype word "${hype}"`);
    if (SOTA.test(value) && !SOTA.test(source)) fixes.push(`${name} claims state of the art; the abstract does not`);
    if ((name === "limits" || name === "caveat") && genericLimits(value)) fixes.push(`${name} is generic; name the stated scope (benchmarks, task counts, model sizes, sim vs real)`);
  }
  if (fixes.length) return { ok: false, reason: fixes.join("; "), numbers, fixable: true };
  return { ok: true, numbers, fixable: false };
}

const STATUSES: EvidenceStatus[] = ["established", "promising", "preliminary", "speculative", "unassessed"];

/**
 * Evidence must be a known label. An abstract-only reading never earns "established":
 * it is capped at "promising" so the digest does not overstate what was checked.
 */
export function checkEvidence(value: unknown, _source?: string): { status: EvidenceStatus; note?: string } {
  const status = STATUSES.includes(value as EvidenceStatus) ? (value as EvidenceStatus) : "unassessed";
  if (status === "established") return { status: "promising", note: "established capped at promising (abstract-only reading)" };
  return { status };
}

/** Display polish that never changes a value: en dashes in numeric ranges, × for multipliers. */
export function tidyNumbers(text: string): string {
  return text
    .replace(/(?<![\w.])(\d[\d.,]*)x(?![a-z0-9])/gi, "$1×")
    .replace(/(?<![\w.])(\d[\d.,]*%?)\s?(?:--|-|–)\s?(\d[\d.,]*)(?![\w.]*-)/g, "$1–$2");
}

/** Candidate project links come only from the paper's own abstract or comment, never from the model. */
export function linksIn(text: string): string[] {
  const found = [...text.matchAll(/https?:\/\/[^\s<>"')\]}]+/g)].map((m) => m[0].replace(/[.,;:]+$/, ""));
  return [...new Set(found)].filter((url) => !/arxiv\.org\/(abs|pdf)/.test(url));
}

export function authorsShort(raw: string[]): string {
  // arXiv metadata sometimes carries separator artifacts such as ":" as an "author".
  const authors = raw.map((name) => name.trim()).filter((name) => /\p{L}/u.test(name));
  if (!authors.length) return "Unknown authors";
  if (authors.length <= 3) return authors.join(", ");
  return `${authors.slice(0, 3).join(", ")} et al.`;
}
