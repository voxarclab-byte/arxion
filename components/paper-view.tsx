"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { categoryPlain } from "@/lib/domains";
import { authorClaims, benchmarkSentences, bibtexFromPaper, firstSentence, formatWhen, titleKeywords } from "@/lib/text";
import type { Enrichment, FeedResult, Paper, ReadingResult } from "@/lib/types";
import { Checks, SaveButton, ShareButton, SoWhat } from "./cards";
import { useShell } from "./shell";
import { TermText } from "./term-text";
import { Button, EvidenceBadge, StatusNote, TextLink } from "./ui";

export function PaperView({
  paper,
  enrichment,
  error,
}: {
  paper: Paper | null;
  enrichment: Enrichment | null;
  error: string | null;
}) {
  const { prefs, updatePrefs, toast } = useShell();
  const [reading, setReading] = useState<ReadingResult | null>(null);
  const [readingState, setReadingState] = useState<"idle" | "loading" | "done">("idle");
  const [related, setRelated] = useState<FeedResult | null>(null);
  const [bibtexOpen, setBibtexOpen] = useState(false);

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
      <div>
        <h1 className="display">This paper is not available</h1>
        <p className="lede">{error || "arXiv did not return it. It may have been withdrawn."}</p>
        <p className="mt-4"><TextLink href="/feed">Back to papers</TextLink></p>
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
      <p className="kicker">{categoryPlain(paper.primaryCategory)} · {paper.primaryCategory}</p>
      <h1 className="display text-[2rem] md:text-[2.7rem]">{paper.title}</h1>
      <p className="mt-3 text-soft">
        {paper.authors.join(", ")} · Submitted {formatWhen(paper.published)}
        {paper.updated && paper.updated !== paper.published ? ` · Updated ${formatWhen(paper.updated)}` : ""} · {paper.version}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <EvidenceBadge status={reading?.ai?.evidence ?? "unassessed"} />
        <button
          type="button"
          aria-pressed={explain}
          className="min-h-11 rounded-full border border-line px-4 font-bold"
          onClick={() => updatePrefs({ explain: !explain })}
        >
          Explain simply: {explain ? "on" : "off"}
        </button>
        <button
          type="button"
          className="min-h-11 rounded-full border border-line px-4 font-bold"
          onClick={() => updatePrefs({ mode: expert ? "simple" : "expert", explain: expert })}
        >
          {expert ? "Hide technical detail" : "Technical detail"}
        </button>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <a className="inline-flex min-h-11 items-center rounded-full bg-teal px-4 font-bold text-white" href={paper.absUrl} target="_blank" rel="noreferrer">Read the paper</a>
        <a className="inline-flex min-h-11 items-center rounded-full border border-line px-4 font-bold" href={paper.pdfUrl} target="_blank" rel="noreferrer">PDF</a>
        <SaveButton paper={paper} />
        <ShareButton paper={paper} />
      </div>
      <section className="mt-8">
        <h2 className="font-serif text-3xl">{explain ? "In one sentence" : "Abstract"}</h2>
        <div className="mt-3">
          <TermText text={explain ? firstSentence(paper.abstract) : paper.abstract} enabled={explain} />
        </div>
        <p className="mt-2 text-sm text-muted">The authors’ words. Dotted words have a plain definition.</p>
      </section>
      {reading?.notice ? <div className="mt-4"><StatusNote>{reading.notice}</StatusNote></div> : null}
      {reading?.ai ? (
        <section className="mt-6 rounded-3xl border border-line bg-copper-soft p-5">
          <h2 className="font-serif text-2xl">Plain-language reading</h2>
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
          <Button onClick={requestReading} disabled={readingState === "loading"}>
            {readingState === "loading" ? "Writing a reading…" : "Write a plain-language reading"}
          </Button>
          <p className="mt-2 text-sm text-muted">This uses a model only if the server has an AI key. Otherwise you stay with the abstract.</p>
        </div>
      )}
      <section className="mt-8">
        <h2 className="font-serif text-3xl">What the abstract does and does not say</h2>
        <p className="mt-2 mb-4 text-soft">These checks look only at the title and abstract. A “not found” can still be in the PDF.</p>
        <Checks paper={paper} />
      </section>
      {claims.length ? (
        <section className="mt-8">
          <h2 className="font-serif text-3xl">Claims in the authors’ words</h2>
          <ul className="mt-3 space-y-3">
            {claims.map((claim) => (
              <li key={claim} className="rounded-2xl border border-line px-4 py-3">“{claim}” <span className="text-muted">Not assessed.</span></li>
            ))}
          </ul>
        </section>
      ) : null}
      <SoWhat impact={reading?.ai?.impact} />
      {expert ? (
        <section className="mt-10 space-y-8 border-t border-line pt-8">
          <div>
            <h2 className="font-serif text-3xl">Full abstract</h2>
            <p className="mt-3 whitespace-pre-wrap leading-7">{paper.abstract}</p>
          </div>
          <div>
            <h2 className="font-serif text-3xl">Authors and categories</h2>
            <ul className="mt-3 space-y-1">
              {paper.authors.map((author) => <li key={author}>{author}</li>)}
            </ul>
            <p className="mt-3 text-soft">Categories: {paper.categories.join(", ") || paper.primaryCategory}</p>
            {paper.comment ? <p className="mt-2 text-soft">arXiv comment: {paper.comment}</p> : null}
            {paper.journalRef ? <p className="mt-2 text-soft">Journal ref: {paper.journalRef}</p> : null}
            {paper.doi ? <p className="mt-2 text-soft">DOI: {paper.doi}</p> : null}
          </div>
          <div>
            <h2 className="font-serif text-3xl">Affiliations</h2>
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
            <h2 className="font-serif text-3xl">Versions</h2>
            {enrichment?.versions.length ? (
              <ul className="mt-3">{enrichment.versions.map((version) => <li key={version.version}>{version.version} · {version.date}</li>)}</ul>
            ) : (
              <p className="mt-2 text-soft">The version list was not parsed.</p>
            )}
            <p className="mt-2"><TextLink href={paper.absUrl}>Version history on arXiv</TextLink></p>
          </div>
          <div>
            <h2 className="font-serif text-3xl">Citations and code</h2>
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
            <h2 className="font-serif text-3xl">Benchmarks named in the abstract</h2>
            {benches.length ? (
              <ul className="mt-3 space-y-2">{benches.map((sentence) => <li key={sentence}>“{sentence}”</li>)}</ul>
            ) : (
              <p className="mt-2 text-soft">No benchmark name was found in the abstract. Arxion does not keep a live leaderboard.</p>
            )}
          </div>
          <div>
            <h2 className="font-serif text-3xl">BibTeX</h2>
            <p className="mt-2 text-sm text-muted">{enrichment?.bibtexSource === "arxiv" ? "Fetched from arXiv’s BibTeX service." : "Built from the arXiv record on this page."}</p>
            <button type="button" className="mt-3 font-bold text-link" onClick={() => setBibtexOpen((open) => !open)}>{bibtexOpen ? "Hide BibTeX" : "Show BibTeX"}</button>
            {bibtexOpen ? (
              <>
                <pre className="mt-3 overflow-auto rounded-2xl bg-[#1a1714] p-4 text-sm text-[#f4f1ea]">{bibtex}</pre>
                <Button variant="quiet" className="mt-3" onClick={() => navigator.clipboard.writeText(bibtex).then(() => toast("BibTeX copied")).catch(() => toast("Copy failed"))}>Copy</Button>
              </>
            ) : null}
          </div>
          <div>
            <h2 className="font-serif text-3xl">Related by title words</h2>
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
