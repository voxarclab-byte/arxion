"use client";

import Link from "next/link";
import { useState } from "react";
import { LAB_PRESETS } from "@/lib/domains";
import { OPEN_PROBLEMS } from "@/lib/problems";
import { cueHits } from "@/lib/text";
import type { AuthorReport, FeedResult, LabReport, Paper, TrendReport } from "@/lib/types";
import { useShell } from "./shell";
import { PageHeader, StatusNote, TextLink } from "./ui";

export function RadarView() {
  const [report, setReport] = useState<TrendReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);

  async function load() {
    setStarted(true);
    setError(null);
    try {
      const response = await fetch("/api/trends");
      const data = (await response.json()) as TrendReport;
      setReport(data);
      if (!data.ok && data.error) setError(data.error);
    } catch {
      setError("Trend counts did not load. arXiv may be slow. Try again in a minute.");
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Trend radar"
        title="What is taking up more of the week"
        lede="Rising means a phrase shows up in a larger share of a recent arXiv sample than in the week before. It does not mean the idea got better."
      />
      {!started ? <button type="button" className="min-h-12 rounded-full bg-teal px-5 font-bold text-white" onClick={() => void load()}>Count this week’s papers</button> : null}
      {started && !report && !error ? <StatusNote>Counting two weeks of arXiv submissions. This can take a few seconds.</StatusNote> : null}
      {error ? <div className="mt-4"><StatusNote>{error}</StatusNote></div> : null}
      {report?.ok ? (
        <div className="mt-6 space-y-6">
          <p className="text-soft">
            Last 7 days matched {report.recentTotal ?? "an unknown number of"} papers. The 7 days before matched {report.priorTotal ?? "an unknown number"}. Shares below use samples of {report.recentSample} and {report.priorSample} papers.
          </p>
          <ul className="space-y-3">
            {report.topics.map((topic) => (
              <li key={topic.id} className="rounded-2xl border border-line px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-bold">{topic.label}</p>
                  <p className="text-sm font-bold uppercase tracking-wide text-copper">{topic.direction}</p>
                </div>
                <p className="text-soft">{topic.recentCount} of {report.recentSample} recently · {topic.priorCount} of {report.priorSample} the week before</p>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">Windows: {report.recentLabel} and {report.priorLabel}. Cross-citations are not in this chart. Citation counts, when an index has them, are on each paper.</p>
        </div>
      ) : null}
    </div>
  );
}

export function ClaimsView() {
  const { setAlerts, alerts, toast } = useShell();
  const [query, setQuery] = useState("benchmark contamination");
  const [feed, setFeed] = useState<FeedResult | null>(null);
  const [loading, setLoading] = useState(false);

  async function run(q: string) {
    setLoading(true);
    try {
      const response = await fetch(`/api/feed?q=${encodeURIComponent(q)}&max=20`);
      setFeed((await response.json()) as FeedResult);
    } catch {
      setFeed(null);
    } finally {
      setLoading(false);
    }
  }

  const groups = new Map<string, { label: string; paper: Paper; sentence: string }[]>();
  for (const paper of feed?.papers ?? []) {
    for (const hit of cueHits(paper.abstract)) {
      const list = groups.get(hit.label) ?? [];
      list.push({ label: hit.label, paper, sentence: hit.sentence });
      groups.set(hit.label, list);
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Claim tracker"
        title="Follow a phrase across papers"
        lede="Arxion searches abstracts for the words you type, then highlights sentences that mention replication, conflict, or a gain. A phrase match is not a scientific verdict."
      />
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(event) => { event.preventDefault(); void run(query); }}>
        <label className="sr-only" htmlFor="claim">Claim or benchmark</label>
        <input id="claim" value={query} onChange={(event) => setQuery(event.target.value)} className="min-h-12 flex-1 rounded-2xl border border-line bg-card px-4" />
        <button type="submit" className="min-h-12 rounded-full bg-teal px-5 font-bold text-white">{loading ? "Searching…" : "Track"}</button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {["MMLU", "ARC-AGI", "mechanistic interpretability"].map((item) => (
          <button key={item} type="button" className="min-h-11 rounded-full border border-line px-3" onClick={() => { setQuery(item); void run(item); }}>{item}</button>
        ))}
      </div>
      {feed && !feed.ok ? <div className="mt-4"><StatusNote>{feed.error}</StatusNote></div> : null}
      {feed?.ok ? (
        <div className="mt-6 space-y-6">
          <button
            type="button"
            className="font-bold text-link"
            onClick={() => {
              if (alerts.some((rule) => rule.type === "keyword" && rule.value.toLowerCase() === query.toLowerCase())) {
                toast("That alert is already on");
                return;
              }
              setAlerts([...alerts, { id: crypto.randomUUID(), type: "keyword", value: query }]);
              toast("Alert saved on this device");
            }}
          >
            Watch this phrase in Alerts
          </button>
          {[...groups.entries()].map(([label, hits]) => (
            <section key={label}>
              <h2 className="font-serif text-2xl">{label}</h2>
              <ul className="mt-2 space-y-3">
                {hits.map((hit) => (
                  <li key={hit.sentence} className="rounded-2xl border border-line px-4 py-3">
                    <Link href={`/paper/${hit.paper.id}`} className="font-bold text-link">{hit.paper.title}</Link>
                    <p className="mt-1">“{hit.sentence}”</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {groups.size === 0 ? <StatusNote>No abstract in this set used words like replicate, contradict, or outperform. That does not mean the question is settled.</StatusNote> : null}
          <h2 className="font-serif text-2xl">All papers in the search</h2>
          <ul className="space-y-2">
            {feed.papers.map((paper) => (
              <li key={paper.id}><Link href={`/paper/${paper.id}`} className="font-bold text-link">{paper.title}</Link></li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function ProblemsView() {
  const [open, setOpen] = useState<string | null>(null);
  const [papers, setPapers] = useState<Record<string, FeedResult | "loading">>({});

  async function toggle(id: string, query: string) {
    setOpen((current) => (current === id ? null : id));
    if (papers[id]) return;
    setPapers((current) => ({ ...current, [id]: "loading" }));
    try {
      const response = await fetch(`/api/feed?q=${encodeURIComponent(query)}&max=5`);
      const data = (await response.json()) as FeedResult;
      setPapers((current) => ({ ...current, [id]: data }));
    } catch {
      setPapers((current) => ({
        ...current,
        [id]: { ok: false, papers: [], total: null, query, fetchedAt: "", source: "arxiv", fromCache: false, error: "The search failed." },
      }));
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Open problems"
        title="Questions the field is still working on"
        lede="These frames are Arxion’s map, written as orientation. The papers under each one are live arXiv matches for the search words, not a proof that the problem moved."
      />
      <div className="space-y-3">
        {OPEN_PROBLEMS.map((problem) => {
          const result = papers[problem.id];
          return (
            <section key={problem.id} className="rounded-3xl border border-line bg-card p-5">
              <button type="button" className="w-full text-left" aria-expanded={open === problem.id} onClick={() => void toggle(problem.id, problem.query)}>
                <h2 className="font-serif text-2xl">{problem.title}</h2>
                <p className="mt-2 text-soft">{problem.plain}</p>
              </button>
              {open === problem.id ? (
                <div className="mt-4">
                  <p>{problem.why}</p>
                  <p className="mt-2 text-sm text-muted">{problem.stallNote}</p>
                  {result === "loading" || !result ? <p className="mt-3">Looking up papers…</p> : null}
                  {result && result !== "loading" && !result.ok ? <p className="mt-3">{result.error}</p> : null}
                  {result && result !== "loading" && result.ok ? (
                    <ul className="mt-3 space-y-2">
                      {result.papers.map((paper) => (
                        <li key={paper.id}><Link href={`/paper/${paper.id}`} className="font-bold text-link">{paper.title}</Link></li>
                      ))}
                      {result.papers.length === 0 ? <li>No recent papers matched these words.</li> : null}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function LabsView() {
  const [name, setName] = useState(LAB_PRESETS[0]);
  const [report, setReport] = useState<LabReport | null>(null);
  const [authorQ, setAuthorQ] = useState("");
  const [author, setAuthor] = useState<AuthorReport | null>(null);
  const [loading, setLoading] = useState<"lab" | "author" | null>(null);

  async function loadLab(value: string) {
    setName(value);
    setLoading("lab");
    try {
      const response = await fetch(`/api/labs?name=${encodeURIComponent(value)}`);
      setReport((await response.json()) as LabReport);
    } catch {
      setReport(null);
    } finally {
      setLoading(null);
    }
  }

  async function loadAuthor(id?: string) {
    setLoading("author");
    try {
      const params = new URLSearchParams({ q: authorQ });
      if (id) params.set("id", id);
      const response = await fetch(`/api/author?${params.toString()}`);
      setAuthor((await response.json()) as AuthorReport);
    } catch {
      setAuthor(null);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Labs and people"
        title="Who is publishing, according to the indexes"
        lede="This is publication activity from OpenAlex, not a news desk. Hiring and job changes are not here, because Arxion will not invent them."
      />
      <div className="flex flex-wrap gap-2">
        {LAB_PRESETS.map((preset) => (
          <button key={preset} type="button" className={`min-h-11 rounded-full px-3 font-bold ${name === preset ? "bg-teal text-white" : "border border-line"}`} onClick={() => void loadLab(preset)}>
            {preset}
          </button>
        ))}
      </div>
      <form className="mt-4 flex gap-2" onSubmit={(event) => { event.preventDefault(); void loadLab(name); }}>
        <label className="sr-only" htmlFor="lab">Institution</label>
        <input id="lab" value={name} onChange={(event) => setName(event.target.value)} className="min-h-12 flex-1 rounded-2xl border border-line bg-card px-4" />
        <button className="min-h-12 rounded-full bg-teal px-4 font-bold text-white" type="submit">{loading === "lab" ? "Loading…" : "Look up"}</button>
      </form>
      {report ? <LabResult report={report} /> : <p className="mt-4 text-soft">Choose a lab to load a real sample. Nothing is shown until OpenAlex answers.</p>}
      <section className="mt-12">
        <h2 className="font-serif text-3xl">Look up a researcher</h2>
        <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void loadAuthor(); }}>
          <label className="sr-only" htmlFor="person">Name</label>
          <input id="person" value={authorQ} onChange={(event) => setAuthorQ(event.target.value)} className="min-h-12 flex-1 rounded-2xl border border-line bg-card px-4" placeholder="Name as it appears on papers" />
          <button className="min-h-12 rounded-full border border-line px-4 font-bold" type="submit">{loading === "author" ? "Searching…" : "Search"}</button>
        </form>
        {author?.error ? <div className="mt-4"><StatusNote>{author.error}</StatusNote></div> : null}
        {author?.candidates.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {author.candidates.map((candidate) => (
              <button key={candidate.id} type="button" className="min-h-11 rounded-full border border-line px-3" onClick={() => void loadAuthor(candidate.id)}>
                {candidate.name}{candidate.institution ? ` · ${candidate.institution}` : ""}
              </button>
            ))}
          </div>
        ) : null}
        {author?.ok ? (
          <div className="mt-4">
            <p className="text-soft">{author.notice}</p>
            <ul className="mt-3 space-y-2">
              {author.works.map((work) => (
                <li key={`${work.title}-${work.date}`}>
                  {work.arxivId ? <Link href={`/paper/${work.arxivId}`} className="font-bold text-link">{work.title}</Link> : work.openAlexUrl ? <TextLink href={work.openAlexUrl}>{work.title}</TextLink> : work.title}
                  <span className="text-muted"> · {work.date || "undated"}{work.topic ? ` · ${work.topic}` : ""}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function LabResult({ report }: { report: LabReport }) {
  if (!report.ok) return <div className="mt-4"><StatusNote>{report.error || "No institution returned."}</StatusNote></div>;
  return (
    <div className="mt-6 space-y-4">
      <h2 className="font-serif text-3xl">{report.institution}</h2>
      <p className="text-soft">{report.notice}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <TopicList title="Topics in the latest sample" topics={report.recentTopics} />
        <TopicList title="Topics in the earlier sample" topics={report.priorTopics} />
      </div>
      <h3 className="font-serif text-2xl">Latest works</h3>
      <ul className="space-y-2">
        {report.recent.map((work) => (
          <li key={`${work.title}-${work.date}`}>
            {work.arxivId ? <Link href={`/paper/${work.arxivId}`} className="font-bold text-link">{work.title}</Link> : work.title}
            <span className="text-muted"> · {work.date}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TopicList({ title, topics }: { title: string; topics: { name: string; count: number }[] }) {
  return (
    <div className="rounded-3xl border border-line p-4">
      <h3 className="font-bold">{title}</h3>
      <ul className="mt-2 space-y-1">
        {topics.length === 0 ? <li className="text-soft">No topics in this sample.</li> : null}
        {topics.map((topic) => (
          <li key={topic.name} className="flex justify-between gap-3"><span>{topic.name}</span><span className="font-bold">{topic.count}</span></li>
        ))}
      </ul>
    </div>
  );
}
