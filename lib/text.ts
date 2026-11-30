import type { AbstractCheck, EvidenceStatus, Paper } from "./types";

export function cleanText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function splitSentences(text: string): string[] {
  const clean = cleanText(text);
  if (!clean) return [];
  return clean
    .split(/(?<=[.!?])\s+(?=[A-Z“"])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 1);
}

export function firstSentence(text: string): string {
  return splitSentences(text)[0] || cleanText(text);
}

const STOP = new Set([
  "what",
  "how",
  "why",
  "when",
  "where",
  "who",
  "whom",
  "whose",
  "which",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "the",
  "a",
  "an",
  "of",
  "in",
  "on",
  "for",
  "to",
  "and",
  "or",
  "with",
  "about",
  "does",
  "do",
  "did",
  "can",
  "could",
  "should",
  "would",
  "papers",
  "paper",
  "research",
  "researchers",
  "researcher",
  "today",
  "week",
  "this",
  "that",
  "from",
  "into",
  "their",
  "they",
  "them",
  "these",
  "those",
  "ai",
  "new",
  "using",
  "use",
  "used",
  "have",
  "has",
  "had",
  "not",
  "but",
  "its",
  "our",
  "your",
  "any",
  "some",
  "most",
  "more",
  "than",
  "over",
  "under",
  "between",
  "across",
  "latest",
  "recent",
  "please",
  "tell",
  "show",
  "explain",
  "happened",
]);

export function keywordsFromQuestion(question: string): string {
  const words = question
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP.has(word));
  const unique: string[] = [];
  for (const word of words) {
    if (!unique.includes(word)) unique.push(word);
    if (unique.length === 7) break;
  }
  return unique.join(" ");
}

export function titleKeywords(title: string): string {
  return keywordsFromQuestion(title);
}

export function authorClaims(abstract: string): string[] {
  return splitSentences(abstract)
    .filter(
      (sentence) =>
        /\b(we|our)\b/i.test(sentence) &&
        /\b(show|shows|propose|proposes|prove|proves|find|finds|demonstrate|demonstrates|introduce|introduces|present|presents|achieve|achieves|argue|argues)\b/i.test(
          sentence,
        ),
    )
    .slice(0, 3);
}

const BENCHMARKS = [
  "ImageNet",
  "MMLU",
  "GLUE",
  "SQuAD",
  "COCO",
  "GSM8K",
  "HumanEval",
  "ARC-AGI",
  "Wikitext",
  "MMMU",
  "GPQA",
  "SWE-bench",
];

export function benchmarkSentences(abstract: string): string[] {
  return splitSentences(abstract)
    .filter((sentence) => {
      const lower = sentence.toLowerCase();
      return (
        /\bbenchmarks?\b/i.test(sentence) ||
        BENCHMARKS.some((name) => lower.includes(name.toLowerCase()))
      );
    })
    .slice(0, 3);
}

export function abstractChecks(paper: Pick<Paper, "title" | "abstract">): AbstractCheck[] {
  const text = `${paper.title}. ${paper.abstract}`.toLowerCase();
  const has = (pattern: RegExp) => pattern.test(text);
  return [
    {
      id: "limit",
      label: "A limit or open question",
      met: has(/\b(limitation|limitations|future work|cannot|can't|we do not|does not|fail|fails|drawback|caveat)\b/),
      detail: "Searched the title and abstract for words like limitation, future work, or cannot.",
    },
    {
      id: "compare",
      label: "A comparison",
      met: has(/\b(baseline|compared|comparison|outperform|versus|vs\.|ablation)\b/),
      detail: "Searched the abstract for a baseline, comparison, or ablation.",
    },
    {
      id: "code",
      label: "Code",
      met: has(/github\.com|gitlab\.com|\bcode\b|\bimplementation\b/),
      detail: "Searched the abstract for a repository or the word code.",
    },
    {
      id: "bench",
      label: "A named test",
      met: has(/\b(benchmark|imagenet|mmlu|glue|squad|coco|gsm8k|humaneval|arc-agi|wikitext|mmmu|gpqa)\b/),
      detail: "Searched for the word benchmark or a widely used test name.",
    },
  ];
}

export type CueHit = {
  id: "replicate" | "contradict" | "improve";
  label: string;
  sentence: string;
};

const CUES: { id: CueHit["id"]; label: string; pattern: RegExp }[] = [
  {
    id: "replicate",
    label: "Mentions a replication",
    pattern: /\b(replicated|replicates|replication|reproduce|reproduced|reproduces)\b/i,
  },
  {
    id: "contradict",
    label: "Mentions a conflict",
    pattern: /\b(contradict\w*|refut\w*|fails to|cannot reproduce|does not hold|do not hold|overstated)\b/i,
  },
  {
    id: "improve",
    label: "Mentions a gain on earlier work",
    pattern: /\b(outperform\w*|state-of-the-art|state of the art|surpass\w*|improves upon)\b/i,
  },
];

export function cueHits(abstract: string): CueHit[] {
  const hits: CueHit[] = [];
  for (const sentence of splitSentences(abstract)) {
    for (const cue of CUES) {
      if (cue.pattern.test(sentence)) {
        hits.push({ id: cue.id, label: cue.label, sentence });
      }
    }
  }
  return hits.slice(0, 6);
}

export function githubUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/g) ?? [];
  return [...new Set(matches.map((url) => url.replace(/[).,]+$/, "")))];
}

export function auditAnswer(
  answer: string,
  allowed: Set<string>,
): { ok: boolean; citations: string[] } {
  const ids = new Set<string>();
  for (const match of answer.matchAll(/\[(\d{4}\.\d{4,5})\]/g)) ids.add(match[1]);
  for (const match of answer.matchAll(/arXiv:(\d{4}\.\d{4,5})/gi)) ids.add(match[1]);
  if (ids.size === 0) return { ok: false, citations: [] };
  for (const id of ids) {
    if (!allowed.has(id)) return { ok: false, citations: [] };
  }
  return { ok: true, citations: [...ids] };
}

export function bibtexFromPaper(paper: Paper): string {
  const last = (paper.authors[0] ?? "paper").split(" ").at(-1) ?? "paper";
  const key = `${last.replace(/[^A-Za-z]/g, "").toLowerCase()}${paper.published.slice(0, 4)}${paper.id.replace(".", "")}`;
  const authors = paper.authors.join(" and ");
  return `@misc{${key},
  title={${paper.title}},
  author={${authors}},
  year={${paper.published.slice(0, 4)}},
  eprint={${paper.id}},
  archivePrefix={arXiv},
  primaryClass={${paper.primaryCategory}},
  url={${paper.absUrl}}
}`;
}

export function parseVersions(html: string): { version: string; date: string }[] {
  const versions: { version: string; date: string }[] = [];
  const pattern =
    /\[(v\d+)\]\s*<\/strong>\s*([A-Za-z]{3},\s+\d{1,2}\s+[A-Za-z]{3}\s+\d{4}[^<]*)/g;
  for (const match of html.matchAll(pattern)) {
    versions.push({ version: match[1], date: cleanText(match[2]) });
  }
  return versions;
}

export function evidenceRank(status: EvidenceStatus): number {
  switch (status) {
    case "established":
      return 4;
    case "promising":
      return 3;
    case "preliminary":
      return 2;
    case "speculative":
      return 1;
    default:
      return 0;
  }
}

export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "Date unavailable";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatStamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
}
