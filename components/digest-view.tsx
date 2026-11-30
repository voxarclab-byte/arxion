"use client";

import type { FeedResult, ReadingResult } from "@/lib/types";
import { formatWhen } from "@/lib/text";
import { DigestFields, Provenance } from "./cards";
import { RetryProblem } from "./retry";
import { PageHeader, StatusNote, TextLink } from "./ui";

export function DigestView({ feed, readings }: { feed: FeedResult; readings: Record<string, ReadingResult> }) {
  if (!feed.ok) {
    return (
      <div>
        <PageHeader kicker="Daily digest" title="Today’s reading" lede="A short list, each item with a summary, a limit, an evidence label, and a source." />
        <RetryProblem busy={feed.busy} message={feed.error} />
      </div>
    );
  }
  const day = [...feed.papers].map((paper) => paper.published.slice(0, 10)).sort().at(-1);
  const focus = day ? feed.papers.filter((paper) => paper.published.startsWith(day)) : feed.papers;
  const items = (focus.length ? focus : feed.papers).slice(0, 8);
  return (
    <div>
      <PageHeader
        kicker="Daily digest"
        title={day ? formatWhen(day) : "Latest papers"}
        lede="Each item keeps the same shape: summary, why it matters, limitations, evidence, and the source. If a line is not assessed, Arxion says so."
      />
      {day && day !== new Date().toISOString().slice(0, 10) ? (
        <StatusNote>The newest papers in this sample were submitted on {formatWhen(day)} UTC. arXiv often posts on weekday evenings US time, so a quiet Sunday is a quiet feed.</StatusNote>
      ) : null}
      <div className="mt-6 space-y-5">
        {items.map((paper) => (
          <DigestFields key={paper.id} paper={paper} reading={readings[paper.id]} />
        ))}
      </div>
      <p className="mt-6 text-soft">
        Want the longer view? <TextLink href="/week">Open the week</TextLink>.
      </p>
      <div className="mt-4">
        <Provenance feed={feed} />
      </div>
    </div>
  );
}

export function WeekView({
  feed,
  recentTotal,
  priorTotal,
  rising,
  fading,
  error,
}: {
  feed: FeedResult;
  recentTotal: number | null;
  priorTotal: number | null;
  rising: string[];
  fading: string[];
  error: string | null;
}) {
  return (
    <div>
      <PageHeader
        kicker="Weekly overview"
        title="What showed up this week"
        lede="Counts come from arXiv. Phrase shares come from a sample of titles and abstracts. Neither one is a measure of importance."
      />
      {error ? <StatusNote>{error}</StatusNote> : null}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Stat label="Papers matched, last 7 days" value={recentTotal} />
        <Stat label="Papers matched, the 7 days before" value={priorTotal} />
      </div>
      <section className="mt-8">
        <h2 className="section-title">Phrases that took a larger share</h2>
        <p className="mt-2 text-soft">{rising.length ? rising.join(", ") : "No phrase cleared the bar for a rise in this sample."}</p>
      </section>
      <section className="mt-6">
        <h2 className="section-title">Phrases that took a smaller share</h2>
        <p className="mt-2 text-soft">{fading.length ? fading.join(", ") : "No phrase cleared the bar for a drop in this sample."}</p>
      </section>
      <section className="mt-8 space-y-5">
        <h2 className="section-title">Papers to open</h2>
        {feed.papers.slice(0, 6).map((paper) => (
          <DigestFields key={paper.id} paper={paper} />
        ))}
      </section>
      <p className="mt-6 text-soft">This overview cannot tell you what is true, what a lab announced outside arXiv, or who changed jobs.</p>
      <Provenance feed={feed} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="surface p-5">
      <p className="text-sm font-bold text-muted">{label}</p>
      <p className="mt-2 font-serif text-4xl">{value === null ? "—" : value.toLocaleString("en-US")}</p>
    </div>
  );
}
