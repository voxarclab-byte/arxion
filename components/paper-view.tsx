"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { categoryPlain } from "@/lib/domains";
import { authorClaims, benchmarkSentences, bibtexFromPaper, firstSentence, formatWhen, titleKeywords } from "@/lib/text";
import type { Enrichment, FeedResult, Paper, ReadingResult } from "@/lib/types";
import { Checks, SaveButton, ShareButton, SoWhat } from "./cards";
import { useShell } from "./shell";
import { TermText } from "./term-text";
import { RetryProblem } from "./retry";
import { Button, ButtonLink, EmptyState, EvidenceBadge, StatusNote, TextLink } from "./ui";
import { ArrowLeft, ExternalLink, FileQuestionMark, FileText, LoaderCircle, Microscope, Sparkles } from "lucide-react";

function BackLink() {
  return (
    <Link href="/feed" className="btn btn-ghost -ml-3 text-sm">
      <ArrowLeft size={18} aria-hidden /> Papers
    </Link>
  );
}

export function PaperView({
  paper,
  enrichment,
  error,
  busy = false,
}: {
  paper: Paper | null;
  enrichment: Enrichment | null;
  error: string | null;
  busy?: boolean;
}) {
  const { prefs, updatePrefs, toast } = useShell();
  const [reading, setReading] = useState<ReadingResult | null>(null);
  const [readingState, setReadingState] = useState<"idle" | "loading" | "done">("idle");
  const [related, setRelated] = useState<FeedResult | null>(null);
  const [bibtexOpen, setBibtexOpen] = useState(false);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/health")
      .then((response) => response.json())
      .then((data: { ai?: boolean }) => {
        if (live) setAiAvailable(Boolean(data.ai));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!paper || prefs.mode !== "expert") return;
    const q = titleKeywords(paper.title);
    if (!q) return;
    let live = true;
    fetch(`/api/feed?q=${encodeURIComponent(q)}&max=6`)
      .then((response) => response.json())
      .then((data: FeedResult) => {
        if (live) setRelated(data);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [paper, prefs.mode]);

  if (!paper) {
    return (
      <div className="space-y-6">
        <BackLink />
        {busy || (error && !/no paper with this id/i.test(error)) ? (
          <>
            <h1 className="display">This paper is taking a moment</h1>
            <RetryProblem busy={busy} message={error} />
          </>
        ) : (
          <EmptyState
            icon={<FileQuestionMark size={26} />}
            title="This paper is not available"
            action={<ButtonLink href="/feed">Browse today’s papers</ButtonLink>}
          >
            {error || "arXiv did not return it. It may have been withdrawn."}
          </EmptyState>
        )}
      </div>
    );
  }

  const explain = prefs.explain;
  const expert = prefs.mode === "expert";
  const bibtex = enrichment?.bibtex || bibtexFromPaper(paper);
  const claims = authorClaims(paper.abstract);
  const benches = benchmarkSentences(paper.abstract);

  async function requestReading() {
    setReadingState("loading");
    try {
      const response = await fetch("/api/reading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: paper!.id }),
      });
      const data = (await response.json()) as ReadingResult;
      setReading(data);
      setReadingState("done");
    } catch {
      setReadingState("done");
      setReading({
        mode: "abstract",
        checks: [],
        authorClaims: [],
        benchmarkSentences: [],
        ai: null,
        notice: "The reading request failed. The abstract below is still the authors’ text.",
      });
    }
  }

  return (
    <article>
      <BackLink />
      <p className="kicker mt-5">{categoryPlain(paper.primaryCategory)} · {paper.primaryCategory}</p>
      <h1 className="display text-[1.875rem] md:text-[2.6rem]">{paper.title}</h1>
      <p className="mt-3 text-soft">
        {paper.authors.join(", ")}
      </p>
      <p className="mt-1 text-sm text-muted">
        Submitted {formatWhen(paper.published)}
        {paper.updated && paper.updated !== paper.published ? ` · Updated ${formatWhen(paper.updated)}` : ""} · {paper.version} · arXiv:{paper.id}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <a className="btn btn-primary" href={paper.absUrl} target="_blank" rel="noreferrer">
          <ExternalLink size={18} aria-hidden /> Read the paper
          <span className="sr-only"> on arXiv (opens in a new tab)</span>
        </a>
        <a className="btn btn-secondary" href={paper.pdfUrl} target="_blank" rel="noreferrer">
          <FileText size={18} aria-hidden /> PDF
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <SaveButton paper={paper} />
        <ShareButton paper={paper} />
      </div>
      <div className="surface-quiet mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
        <span className="text-sm font-bold text-muted">Evidence</span>
        <EvidenceBadge status={reading?.ai?.evidence ?? "unassessed"} />
        <span className="hidden h-6 w-px bg-line sm:block" aria-hidden />
        <button
          type="button"
          aria-pressed={explain}
          className="chip"
          onClick={() => updatePrefs({ explain: !explain })}
        >
          <Sparkles size={16} aria-hidden /> Explain simply
        </button>
        <button
          type="button"
          aria-pressed={expert}
          className="chip"
          onClick={() => updatePrefs({ mode: expert ? "simple" : "expert", explain: expert })}
        >
          <Microscope size={16} aria-hidden /> Technical detail
        </button>
      </div>
      <section className="surface mt-8 p-5 md:p-6">
        <h2 className="section-title">{explain ? "In one sentence" : "Abstract"}</h2>
        <div className="mt-3 text-[1.0625rem] leading-7">
          <TermText text={explain ? firstSentence(paper.abstract) : paper.abstract} enabled={explain} />
        </div>
        <p className="mt-3 text-sm text-muted">The authors’ words.{explain ? " Dotted words have a plain definition — tap one." : ""}</p>
      </section>
      {reading?.notice ? <div className="mt-4"><StatusNote>{reading.notice}</StatusNote></div> : null}
      {reading?.ai ? (
        <section className="surface mt-6 bg-copper-soft p-5">
          <h2 className="card-title">Plain-language reading</h2>
          <p className="mt-2">{reading.ai.plainSummary}</p>
          <p className="mt-3"><span className="font-bold">Why it might matter. </span>{reading.ai.whyItMatters || "The model left this blank."}</p>
          <p className="mt-2"><span className="font-bold">Limits. </span>{reading.ai.limitations || "The model left this blank."}</p>
          <p className="mt-3 text-sm text-muted">
            AI-generated by {reading.ai.provider} ({reading.ai.model}) at {reading.ai.generatedAt}.{" "}
            <TextLink href={paper.absUrl}>Check the paper</TextLink>.
          </p>
        </section>
      ) : (
        <div className="mt-6">
          {aiAvailable === false ? (
            <StatusNote>
              <span className="font-bold text-ink">AI summaries are off.</span> Arxion has no AI model switched on right now, so this page shows only the authors’ own abstract and the checks below. Nothing here is AI-written.
            </StatusNote>
          ) : (
            <>
              <Button onClick={requestReading} disabled={readingState === "loading"}>
                {readingState === "loading" ? <LoaderCircle size={18} className="animate-spin" aria-hidden /> : <Sparkles size={18} aria-hidden />}
                {readingState === "loading" ? "Writing a reading…" : "Write a plain-language reading"}
              </Button>
              <p className="mt-2 text-sm text-muted">Uses an AI model on the server. The result is labeled as AI-written.</p>
            </>
          )}
        </div>
      )}
      <section className="mt-8">
        <h2 className="section-title">What the abstract does and does not say</h2>
        <p className="mt-2 mb-4 text-soft">These checks look only at the title and abstract. A “not found” can still be in the PDF.</p>
        <Checks paper={paper} />
      </section>
      {claims.length ? (
        <section className="mt-8">
          <h2 className="section-title">Claims in the authors’ words</h2>
          <ul className="mt-3 space-y-3">
            {claims.map((claim) => (
              <li key={claim} className="surface-quiet px-4 py-3">“{claim}” <span className="text-muted">Not assessed.</span></li>
            ))}
          </ul>
        </section>
      ) : null}
      <SoWhat impact={reading?.ai?.impact} />
      {expert ? (
        <section className="mt-10 space-y-8 border-t border-line pt-8">
          <div>
            <h2 className="section-title">Full abstract</h2>
            <p className="mt-3 whitespace-pre-wrap leading-7">{paper.abstract}</p>
          </div>
          <div>
            <h2 className="section-title">Authors and categories</h2>
            <ul className="mt-3 space-y-1">
              {paper.authors.map((author) => <li key={author}>{author}</li>)}
            </ul>
            <p className="mt-3 text-soft">Categories: {paper.categories.join(", ") || paper.primaryCategory}</p>
            {paper.comment ? <p className="mt-2 text-soft">arXiv comment: {paper.comment}</p> : null}
            {paper.journalRef ? <p className="mt-2 text-soft">Journal ref: {paper.journalRef}</p> : null}
            {paper.doi ? <p className="mt-2 text-soft">DOI: {paper.doi}</p> : null}
          </div>
          <div>
            <h2 className="section-title">Affiliations</h2>
            {enrichment?.affiliations.length ? (
              <ul className="mt-3 space-y-1">
                {enrichment.affiliations.map((row) => (
                  <li key={`${row.name}-${row.institution}`}>{row.name}{row.institution ? ` — ${row.institution}` : ""}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-soft">OpenAlex did not return affiliations for this arXiv id.</p>
            )}
            <p className="mt-2 text-sm text-muted">Affiliation text is from OpenAlex, matched by arXiv id. It can be missing or wrong, especially for new papers.</p>
          </div>
          <div>
            <h2 className="section-title">Versions</h2>
            {enrichment?.versions.length ? (
              <ul className="mt-3">{enrichment.versions.map((version) => <li key={version.version}>{version.version} · {version.date}</li>)}</ul>
            ) : (
              <p className="mt-2 text-soft">The version list was not parsed.</p>
            )}
            <p className="mt-2"><TextLink href={paper.absUrl}>Version history on arXiv</TextLink></p>
          </div>
          <div>
            <h2 className="section-title">Citations and code</h2>
            <p className="mt-2">
              {enrichment?.citationCount === null || enrichment?.citationCount === undefined
                ? "Citation count unavailable."
                : `${enrichment.citationCount} citations${enrichment.citationSource === "semantic-scholar" ? " on Semantic Scholar" : " on OpenAlex"}.`}
              {enrichment?.influentialCitationCount !== null && enrichment?.influentialCitationCount !== undefined
                ? ` ${enrichment.influentialCitationCount} marked influential by Semantic Scholar.`
                : ""}
            </p>
            {enrichment?.semanticScholarUrl ? <p className="mt-2"><TextLink href={enrichment.semanticScholarUrl}>Semantic Scholar record</TextLink></p> : null}
            {enrichment?.tldr ? <p className="mt-3 text-soft">Semantic Scholar automatic TLDR, not written by Arxion or the authors: {enrichment.tldr}</p> : null}
            {enrichment?.githubUrls.length ? (
              <ul className="mt-3">{enrichment.githubUrls.map((url) => <li key={url}><TextLink href={url}>{url}</TextLink></li>)}</ul>
            ) : (
              <p className="mt-2 text-soft">No GitHub link was found in the abstract or arXiv comment.</p>
            )}
            <p className="mt-2"><TextLink href={`https://paperswithcode.com/search?q=${encodeURIComponent(paper.title)}`}>Search Papers with Code</TextLink></p>
            <p className="mt-2"><TextLink href={`https://openreview.net/search?q=${encodeURIComponent(paper.id)}`}>Search OpenReview</TextLink></p>
            <p className="mt-2 text-sm text-muted">Those two links are searches, not confirmed pages for this paper.</p>
          </div>
          <div>
            <h2 className="section-title">Benchmarks named in the abstract</h2>
            {benches.length ? (
              <ul className="mt-3 space-y-2">{benches.map((sentence) => <li key={sentence}>“{sentence}”</li>)}</ul>
            ) : (
              <p className="mt-2 text-soft">No benchmark name was found in the abstract. Arxion does not keep a live leaderboard.</p>
            )}
          </div>
          <div>
            <h2 className="section-title">BibTeX</h2>
            <p className="mt-2 text-sm text-muted">{enrichment?.bibtexSource === "arxiv" ? "Fetched from arXiv’s BibTeX service." : "Built from the arXiv record on this page."}</p>
            <button type="button" className="btn btn-ghost mt-2 -ml-3" aria-expanded={bibtexOpen} onClick={() => setBibtexOpen((open) => !open)}>{bibtexOpen ? "Hide BibTeX" : "Show BibTeX"}</button>
            {bibtexOpen ? (
              <>
                <pre className="mt-3 overflow-auto rounded-[var(--radius-md)] bg-[#1a1714] p-4 text-sm text-[#f4f1ea]">{bibtex}</pre>
                <Button variant="quiet" className="mt-3" onClick={() => navigator.clipboard.writeText(bibtex).then(() => toast("BibTeX copied")).catch(() => toast("Copy failed"))}>Copy</Button>
              </>
            ) : null}
          </div>
          <div>
            <h2 className="section-title">Related by title words</h2>
            <p className="mt-2 text-sm text-muted">Other recent arXiv papers matching words from this title. This is not a citation graph.</p>
            <ul className="mt-3 space-y-2">
              {(related?.papers ?? []).filter((item) => item.id !== paper.id).slice(0, 5).map((item) => (
                <li key={item.id}><Link href={`/paper/${item.id}`} className="font-bold text-link">{item.title}</Link></li>
              ))}
            </ul>
            {!related ? <p className="mt-2 text-soft">Related papers load with technical detail.</p> : null}
          </div>
          {enrichment?.notes.length ? <ul className="text-sm text-muted">{enrichment.notes.map((note) => <li key={note}>{note}</li>)}</ul> : null}
        </section>
      ) : null}
    </article>
  );
}
