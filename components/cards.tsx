"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Bookmark, BookmarkCheck, Check, GitCompareArrows, Minus, CirclePlay, Share2 } from "lucide-react";
import { categoryPlain } from "@/lib/domains";
import { paperIsSaved, removePaper, savePaper } from "@/lib/idb";
import { haptic, shareLink } from "@/lib/native";
import { abstractChecks, firstSentence, formatStamp, formatWhen } from "@/lib/text";
import type { AiReading, EvidenceStatus, FeedResult, Paper, ReadingResult } from "@/lib/types";
import { useShell } from "./shell";
import { TermText } from "./term-text";
import { Button, EvidenceBadge, TextLink } from "./ui";

export function SaveButton({ paper, label = "Save" }: { paper: Paper; label?: string }) {
  const { prefs, toast } = useShell();
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let live = true;
    paperIsSaved(paper.id).then((value) => {
      if (live) setSaved(value);
    }).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [paper.id]);
  return (
    <button
      type="button"
      className="btn btn-secondary gap-2"
      aria-pressed={saved}
      onClick={async () => {
        if (saved) {
          await removePaper(paper.id);
          setSaved(false);
          toast("Removed from this device");
        } else {
          await savePaper(paper);
          setSaved(true);
          toast("Saved on this device");
          void haptic(prefs.haptics);
        }
      }}
    >
      {saved ? <BookmarkCheck size={18} aria-hidden /> : <Bookmark size={18} aria-hidden />}
      {saved ? "Saved" : label}
    </button>
  );
}

export function ShareButton({ paper }: { paper: Paper }) {
  const { toast } = useShell();
  return (
    <button
      type="button"
      className="btn btn-secondary gap-2"
      onClick={async () => {
        const result = await shareLink({ title: paper.title, url: paper.absUrl, text: paper.title });
        if (result === "copied") toast("Link copied");
        if (result === "failed") toast("Share did not finish");
      }}
    >
      <Share2 size={18} aria-hidden /> Share
    </button>
  );
}

export function Provenance({ feed, extra }: { feed?: FeedResult; extra?: string }) {
  if (!feed && !extra) return null;
  return (
    <p className="text-sm text-muted">
      {feed ? `Source: arXiv. Retrieved ${formatStamp(feed.fetchedAt)} UTC records.` : null}{" "}
      {feed?.fromCache ? "Showing a saved copy." : null} {extra}
    </p>
  );
}

export function Checks({ paper }: { paper: Pick<Paper, "title" | "abstract"> }) {
  const checks = abstractChecks(paper);
  return (
    <ul className="space-y-3">
      {checks.map((check) => (
        <li key={check.id} className="surface-quiet flex gap-3 px-4 py-3">
          <span
            className={`mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full ${check.met ? "bg-[var(--proven-bg)] text-[var(--proven)]" : "bg-line/70 text-muted"}`}
            aria-hidden
          >
            {check.met ? <Check size={16} strokeWidth={3} /> : <Minus size={16} strokeWidth={3} />}
          </span>
          <div className="min-w-0">
            <p className="font-bold">{check.label}</p>
            <p>{check.met ? "Mentioned in the abstract." : "Not found in the abstract."}</p>
            <p className="text-sm text-muted">{check.detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const audiences = [
  { id: "public", label: "General public", fixed: "This is a research preprint. It is an early public copy, not a product launch and not a settled fact." },
  { id: "researcher", label: "Researcher", fixed: "Start with the abstract, the comparisons it names, and whether code is linked. Then open the PDF." },
  { id: "builder", label: "Builder", fixed: "A code link is shown only when the paper text includes a repository. Arxion does not guess that an implementation exists." },
  { id: "investor", label: "Investor", fixed: "A preprint is not a company result. Arxion does not estimate a market from it." },
  { id: "policymaker", label: "Policymaker", fixed: "This page does not turn the paper into a recommendation. Use the source and the evidence label." },
] as const;

export function SoWhat({ impact }: { impact?: AiReading["impact"] | null }) {
  const [who, setWho] = useState<(typeof audiences)[number]["id"]>("public");
  const current = audiences.find((item) => item.id === who) ?? audiences[0];
  const aiNote = impact?.[who === "policymaker" ? "policymaker" : who] ?? null;
  return (
    <section className="mt-8">
      <h2 className="section-title">So what?</h2>
      <p className="mt-2 text-soft">The same paper reads differently depending on who you are. The lines below are reading instructions. They are not a verdict.</p>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Audience">
        {audiences.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={who === item.id}
            className="chip" data-on={who === item.id}
            onClick={() => setWho(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="surface mt-4 p-5" role="tabpanel">
        <p>{current.fixed}</p>
        {aiNote ? (
          <p className="mt-3 border-t border-line pt-3">
            <span className="font-bold">AI reading of the abstract. </span>
            {aiNote}
          </p>
        ) : null}
      </div>
    </section>
  );
}

export function PaperCard({ paper, lead = false }: { paper: Paper; lead?: boolean }) {
  const { prefs, toggleCompare, compare } = useShell();
  const explain = prefs.explain;
  const sentence = firstSentence(paper.abstract);
  return (
    <article className={`surface relative overflow-hidden px-5 py-5 transition-shadow hover:shadow-[var(--shadow-md)] ${lead ? "md:px-8 md:py-7" : "md:px-6"}`}>
      {lead ? <span className="absolute inset-y-0 left-0 w-1 bg-copper" aria-hidden /> : null}
      <p className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] font-bold uppercase tracking-[0.12em] text-copper">
        {lead ? <span className="rounded-full bg-copper-soft px-2 py-0.5 tracking-[0.08em]">Newest</span> : null}
        {categoryPlain(paper.primaryCategory)}
      </p>
      <h2 className={`mt-2 font-serif font-[540] leading-tight tracking-[-0.01em] ${lead ? "text-[1.75rem] md:text-[2.1rem]" : "text-[1.375rem] md:text-[1.5rem]"}`}>
        <Link href={`/paper/${paper.id}`} className="hover:text-link focus-visible:text-link">{paper.title}</Link>
      </h2>
      <p className="mt-2 text-sm text-muted">
        {paper.authors.slice(0, 3).join(", ")}
        {paper.authors.length > 3 ? ` and ${paper.authors.length - 3} more` : ""} · {formatWhen(paper.published)}
      </p>
      <div className="mt-4">
        {explain ? (
          <>
            <p className="text-sm font-bold text-muted">From the authors’ abstract</p>
            <TermText text={sentence} enabled />
          </>
        ) : (
          <TermText text={paper.abstract} enabled={false} />
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <EvidenceBadge status="unassessed" />
        <SaveButton paper={paper} />
        <Link href={`/paper/${paper.id}`} className="btn btn-ghost" aria-label={`Open: ${paper.title}`}>
          Open <ArrowRight size={18} aria-hidden />
        </Link>
        <button
          type="button"
          aria-pressed={compare.includes(paper.id)}
          className={`btn btn-ghost ${compare.includes(paper.id) ? "" : "text-soft"}`}
          onClick={() => toggleCompare(paper.id)}
        >
          {compare.includes(paper.id) ? <Check size={18} aria-hidden /> : <GitCompareArrows size={18} aria-hidden />}
          {compare.includes(paper.id) ? "Selected" : "Compare"}
        </button>
      </div>
    </article>
  );
}

export function DigestFields({
  paper,
  reading,
}: {
  paper: Paper;
  reading?: ReadingResult | null;
}) {
  const ai = reading?.ai;
  const status: EvidenceStatus = ai?.evidence ?? "unassessed";
  return (
    <article className="surface p-5 md:p-6">
      <p className="text-[0.8125rem] font-bold uppercase tracking-[0.12em] text-copper">{categoryPlain(paper.primaryCategory)}</p>
      <h2 className="card-title mt-2 md:text-[1.6rem]">
        <Link href={`/paper/${paper.id}`} className="hover:text-link">{paper.title}</Link>
      </h2>
      <p className="mt-2 text-sm text-muted">{formatWhen(paper.published)} · {paper.authors.slice(0, 4).join(", ")}</p>
      <Field label="Summary">
        {ai ? (
          <p>{ai.plainSummary}</p>
        ) : (
          <p>{firstSentence(paper.abstract)}</p>
        )}
        <p className="mt-2 text-sm text-muted">{ai ? "AI-generated from the abstract. Check the paper." : "From the authors’ abstract. Arxion did not rewrite it."}</p>
      </Field>
      <Field label="Why it matters">{ai?.whyItMatters || "Not assessed. Arxion will not invent a reason this matters."}</Field>
      <Field label="Limitations">{ai?.limitations || "Not assessed beyond the abstract checklist on the paper page."}</Field>
      <Field label="Evidence">
        <EvidenceBadge status={status} />
        <p className="mt-2 text-sm text-muted">{ai?.evidenceNote || "No judgment has been made."}</p>
      </Field>
      <p className="mt-4">
        <TextLink href={paper.absUrl}>Source: arXiv:{paper.id}</TextLink>
        {" · "}
        <TextLink href={paper.pdfUrl}>PDF</TextLink>
      </p>
    </article>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-muted">{label}</h3>
      <div className="mt-1 text-[1.05rem]">{children}</div>
    </div>
  );
}

export function WatchHow() {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-6">
      <Button variant="quiet" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <CirclePlay size={18} aria-hidden />
        {open ? "Hide the video" : "Watch how it works"}
      </Button>
      {open ? (
        <div className="surface mt-4 overflow-hidden">
          <video className="hidden w-full md:block" controls playsInline preload="metadata" poster="/video/poster.jpg">
            <source src="/video/arxion-16x9.mp4" type="video/mp4" />
          </video>
          <video className="w-full md:hidden" controls playsInline preload="metadata" poster="/video/poster.jpg">
            <source src="/video/arxion-9x16.mp4" type="video/mp4" />
          </video>
          <p className="px-4 py-3 text-sm text-muted">A short tour of the live app. Papers in the video are real arXiv records, not samples.</p>
        </div>
      ) : null}
    </div>
  );
}
