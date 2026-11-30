import type { EvidenceStatus } from "../types";

export type DigestItem = {
  n: number;
  id: string;
  title: string;
  authorsShort: string;
  submitted: string; // YYYY-MM-DD (UTC, from arXiv)
  headline: string;
  keyResult: string;
  method: string;
  why: string;
  limits: string;
  evidence: EvidenceStatus;
  paperUrl: string;
  projectUrl: string | null;
};

export type NotableItem = {
  id: string;
  title: string;
  authorsShort: string;
  submitted: string;
  result: string;
  caveat: string;
  paperUrl: string;
  projectUrl: string | null;
};

export type LabPost = { lab: string; title: string; url: string; published: string };

export type DailyDigest = {
  version: 1;
  date: string; // Toronto date, YYYY-MM-DD
  header: string;
  coverage: string;
  window: { from: string; to: string; label: string };
  scanned: number;
  items: DigestItem[];
  notable: NotableItem[];
  labs: { checked: string[]; failed: string[]; posts: LabPost[]; line: string };
  model: string;
  generatedAt: string;
  rigor: { dropped: { id: string; reason: string }[]; numbersChecked: number; linksChecked: number; notes: string[]; log?: string[] };
};
