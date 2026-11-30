import type { EvidenceStatus } from "../types";

export const LIMITS = { headline: 14, keyResult: 30, method: 26, why: 26, limits: 26, result: 30, caveat: 20 } as const;

const HYPE = /\b(groundbreaking|revolutionary|revolutioni[sz]e\w*|breakthrough\w*|game[- ]chang\w*|unprecedented|remarkabl\w*|stunning|paradigm[- ]shift\w*|incredibl\w*|astonishing|major|significantly|dramatically|massive\w*|huge|vastly|crucial)\b/i;
const SOTA = /\b(state[- ]of[- ]the[- ]art|sota)\b/i;
const NUMBER = /\d+(?:,\d{3})*(?:\.\d+)?/g;

export function words(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function normalizeNumber(raw: string): string {
  const plain = raw.replace(/,/g, "");
  return plain.includes(".") ? plain.replace(/0+$/, "").replace(/\.$/, "") : plain;
}

export function numbersIn(text: string): string[] {
  return [...text.matchAll(NUMBER)].map((m) => normalizeNumber(m[0]));
}

/** Numbers in `text` that do not appear anywhere in the source (title, abstract, comment). */
export function unsupportedNumbers(text: string, source: string): string[] {
  const allowed = new Set(numbersIn(source));
  return numbersIn(text).filter((n) => !allowed.has(n));
}

export type FieldCheck = { ok: boolean; reason?: string; numbers: number };

/** The digest's rigor rules for one block of model-written text about one paper. */
export function checkFields(fields: Record<string, string>, limits: Record<string, number>, source: string): FieldCheck {
  let numbers = 0;
  for (const [name, value] of Object.entries(fields)) {
    if (typeof value !== "string" || !value.trim()) return { ok: false, reason: `empty ${name}`, numbers };
    const max = limits[name];
    if (max && words(value) > max) return { ok: false, reason: `${name} too long (${words(value)} words)`, numbers };
    const missing = unsupportedNumbers(value, source);
    numbers += numbersIn(value).length;
    if (missing.length) return { ok: false, reason: `${name} has numbers not in the abstract: ${missing.slice(0, 4).join(", ")}`, numbers };
    if (HYPE.test(value) && !HYPE.test(source)) return { ok: false, reason: `${name} uses hype words`, numbers };
    if (SOTA.test(value) && !SOTA.test(source)) return { ok: false, reason: `${name} claims state of the art; the abstract does not`, numbers };
    if (/https?:\/\//i.test(value)) return { ok: false, reason: `${name} contains a link`, numbers };
  }
  return { ok: true, numbers };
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
