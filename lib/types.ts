export type Paper = {
  id: string;
  version: string;
  title: string;
  abstract: string;
  authors: string[];
  categories: string[];
  primaryCategory: string;
  published: string;
  updated: string;
  absUrl: string;
  pdfUrl: string;
  comment: string | null;
  journalRef: string | null;
  doi: string | null;
};

export type FeedResult = {
  ok: boolean;
  papers: Paper[];
  total: number | null;
  query: string;
  fetchedAt: string;
  source: "arxiv";
  fromCache: boolean;
  error: string | null;
  /** True when arXiv asked us to slow down (HTTP 429/503). The UI shows a friendly retry state. */
  busy?: boolean;
};

export type EvidenceStatus =
  | "established"
  | "promising"
  | "preliminary"
  | "speculative"
  | "unassessed";

export const EVIDENCE_LABEL: Record<EvidenceStatus, string> = {
  established: "Proven",
  promising: "Promising",
  preliminary: "Early",
  speculative: "Speculative",
  unassessed: "Not assessed",
};

export const EVIDENCE_HELP: Record<EvidenceStatus, string> = {
  established:
    "The abstract presents this as settled, for example a proof. Still read the paper.",
  promising: "A careful result that still needs more checks.",
  preliminary: "An early result. A lot is still unknown.",
  speculative: "An idea, or a result with thin support in the abstract.",
  unassessed: "Arxion has not judged this. You are reading the source.",
};

export type AbstractCheck = {
  id: string;
  label: string;
  met: boolean;
  detail: string;
};

export type AiImpact = {
  researcher: string | null;
  builder: string | null;
  investor: string | null;
  policymaker: string | null;
  public: string | null;
};

export type AiReading = {
  provider: string;
  model: string;
  generatedAt: string;
  plainSummary: string;
  whyItMatters: string | null;
  limitations: string | null;
  evidence: EvidenceStatus;
  evidenceNote: string;
  claims: { text: string; evidence: EvidenceStatus; note: string }[];
  impact: AiImpact;
};

export type ReadingResult = {
  mode: "abstract" | "ai";
  checks: AbstractCheck[];
  authorClaims: string[];
  benchmarkSentences: string[];
  ai: AiReading | null;
  notice: string;
};

export type AskMode = "retrieval" | "grounded" | "refused";

export type AskResult = {
  question: string;
  interpreted: string;
  papers: Paper[];
  answer: string | null;
  citations: string[];
  mode: AskMode;
  notice: string;
  fetchedAt: string;
};

export type Affiliation = { name: string; institution: string | null };

export type VersionNote = { version: string; date: string };

export type Enrichment = {
  affiliations: Affiliation[];
  citationCount: number | null;
  citationSource: "semantic-scholar" | "openalex" | null;
  influentialCitationCount: number | null;
  semanticScholarUrl: string | null;
  tldr: string | null;
  githubUrls: string[];
  bibtex: string | null;
  bibtexSource: "arxiv" | "generated" | null;
  openAlexUrl: string | null;
  versions: VersionNote[];
  notes: string[];
};

export type PaperPayload = {
  ok: boolean;
  paper: Paper | null;
  enrichment: Enrichment | null;
  fetchedAt: string;
  error: string | null;
};

export type TrendTopic = {
  id: string;
  label: string;
  recentShare: number;
  priorShare: number;
  recentCount: number;
  priorCount: number;
  direction: "rising" | "fading" | "steady" | "quiet";
};

export type TrendReport = {
  ok: boolean;
  fetchedAt: string;
  fromCache: boolean;
  error: string | null;
  recentLabel: string;
  priorLabel: string;
  recentTotal: number | null;
  priorTotal: number | null;
  recentSample: number;
  priorSample: number;
  recentSpan: { start: string | null; end: string | null };
  topics: TrendTopic[];
  papers: Paper[];
};

export type LabWork = {
  title: string;
  date: string | null;
  topic: string | null;
  openAlexUrl: string | null;
  arxivId: string | null;
};

export type LabReport = {
  ok: boolean;
  query: string;
  institution: string | null;
  openAlexId: string | null;
  fetchedAt: string;
  error: string | null;
  recent: LabWork[];
  prior: LabWork[];
  recentTopics: { name: string; count: number }[];
  priorTopics: { name: string; count: number }[];
  notice: string;
};

export type AuthorCandidate = {
  id: string;
  name: string;
  institution: string | null;
  worksCount: number | null;
};

export type AuthorReport = {
  ok: boolean;
  query: string;
  fetchedAt: string;
  error: string | null;
  candidates: AuthorCandidate[];
  selected: AuthorCandidate | null;
  works: LabWork[];
  notice: string;
};

export type HealthStatus = {
  ok: true;
  ai: boolean;
  provider: string | null;
  model: string | null;
  openAlexKey: boolean;
};
