"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { INTERESTS, categoryPlain, paperMatchesInterests } from "@/lib/domains";
import { scanAlerts } from "@/lib/client-store";
import { notifyDigest } from "@/lib/native";
import type { FeedResult } from "@/lib/types";
import { PaperCard, Provenance, WatchHow } from "./cards";
import { useShell } from "./shell";
import { ArrowRight, Inbox } from "lucide-react";
import { RetryProblem } from "./retry";
import { Button, ButtonLink, EmptyState, StatusNote } from "./ui";

export function TodayView({ feed }: { feed: FeedResult }) {
  const { prefs, ready, updatePrefs } = useShell();
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [mode, setMode] = useState<"simple" | "expert">("simple");
  const [hour, setHour] = useState(8);

  useEffect(() => {
    if (!feed.ok) return;
    const hits = scanAlerts(feed.papers);
    if (hits.length && prefs.notifications) {
      notifyDigest(`${hits.length} new ${hits.length === 1 ? "paper matches" : "papers match"} your alerts.`);
    }
  }, [feed, prefs.notifications]);

  const papers = useMemo(() => {
    if (!ready || prefs.interests.length === 0) return feed.papers;
    const matched = feed.papers.filter((paper) => paperMatchesInterests(paper, prefs.interests));
    return matched.length >= 3 ? matched : feed.papers;
  }, [feed.papers, prefs.interests, ready]);
  const widened = ready && prefs.interests.length > 0 && papers === feed.papers && feed.papers.some((paper) => !paperMatchesInterests(paper, prefs.interests));

  // Tracked fields keep their plain names; everything else is grouped so laypeople are not shown raw arXiv codes.
  const OTHER = "__other";
  const counts = new Map<string, number>();
  const otherCodes = new Set<string>();
  for (const paper of papers) {
    const known = categoryPlain(paper.primaryCategory) !== paper.primaryCategory;
    const key = known ? paper.primaryCategory : OTHER;
    if (!known) otherCodes.add(paper.primaryCategory);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const max = Math.max(1, ...counts.values());
  const localDate = useLocalDate();

  return (
    <div>
      <p className="kicker">{localDate}</p>
      <h1 className="display">What happened in AI today?</h1>
      <p className="lede">New papers from arXiv, in plain language. Judgments stay labeled. The source is always attached.</p>
      <WatchHow />
      {ready && !prefs.onboarded ? (
        <section className="surface mt-8 p-5 md:p-7">
          <div className="mb-4 flex items-center gap-3">
            <p className="text-sm font-bold text-muted">Step {step + 1} of 2</p>
            <div className="flex flex-1 gap-1.5" aria-hidden>
              <span className="h-1.5 flex-1 rounded-full bg-teal" />
              <span className={`h-1.5 flex-1 rounded-full ${step === 1 ? "bg-teal" : "bg-line"}`} />
            </div>
          </div>
          {step === 0 ? (
            <>
              <h2 className="section-title">What should Arxion watch for you?</h2>
              <p className="mt-2 text-soft">Pick a few. You can change this anytime. Skip it and you will see the whole set.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {INTERESTS.map((interest) => {
                  const on = picked.includes(interest.id);
                  return (
                    <button
                      key={interest.id}
                      type="button"
                      aria-pressed={on}
                      className="chip" data-on={on}
                      onClick={() => setPicked((current) => (current.includes(interest.id) ? current.filter((id) => id !== interest.id) : [...current, interest.id]))}
                    >
                      {interest.label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button onClick={() => setStep(1)}>
                  {picked.length ? `Continue with ${picked.length}` : "Continue"} <ArrowRight size={18} aria-hidden />
                </Button>
                <Button variant="ghost" onClick={() => updatePrefs({ onboarded: true, interests: [] })}>Show everything</Button>
              </div>
            </>
          ) : (
            <>
              <h2 className="section-title">How do you want papers explained?</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button type="button" aria-pressed={mode === "simple"} className={`flex min-h-11 gap-3 rounded-[var(--radius-lg)] border-2 p-4 text-left transition-colors ${mode === "simple" ? "border-teal bg-teal-soft" : "border-line bg-card hover:border-[color-mix(in_oklab,var(--link)_35%,var(--line))]"}`} onClick={() => setMode("simple")}>
                  <span className={`mt-1 grid h-5 w-5 flex-none place-items-center rounded-full border-2 ${mode === "simple" ? "border-teal" : "border-muted"}`} aria-hidden>{mode === "simple" ? <span className="h-2.5 w-2.5 rounded-full bg-teal" /> : null}</span>
                  <span><span className="font-bold">Simple words</span>
                  <span className="mt-1 block text-soft">Short lines, with hard words explained. Technical detail stays one tap away.</span></span>
                </button>
                <button type="button" aria-pressed={mode === "expert"} className={`flex min-h-11 gap-3 rounded-[var(--radius-lg)] border-2 p-4 text-left transition-colors ${mode === "expert" ? "border-teal bg-teal-soft" : "border-line bg-card hover:border-[color-mix(in_oklab,var(--link)_35%,var(--line))]"}`} onClick={() => setMode("expert")}>
                  <span className={`mt-1 grid h-5 w-5 flex-none place-items-center rounded-full border-2 ${mode === "expert" ? "border-teal" : "border-muted"}`} aria-hidden>{mode === "expert" ? <span className="h-2.5 w-2.5 rounded-full bg-teal" /> : null}</span>
                  <span><span className="font-bold">Expert detail</span>
                  <span className="mt-1 block text-soft">Full abstracts, authors, categories, and citation tools first.</span></span>
                </button>
              </div>
              <label className="mt-4 block font-bold" htmlFor="hour">Morning reminder</label>
              <input id="hour" className="field mt-2" type="time" value={`${String(hour).padStart(2, "0")}:00`} onChange={(event) => setHour(Number(event.target.value.slice(0, 2)) || 8)} />
              <div className="mt-5 flex flex-wrap gap-2">
                <Button
                  onClick={() =>
                    updatePrefs({
                      onboarded: true,
                      interests: picked,
                      mode,
                      explain: mode === "simple",
                      digestHour: hour,
                    })
                  }
                >
                  Show me today
                </Button>
                <Button variant="ghost" onClick={() => updatePrefs({ onboarded: true, interests: picked, mode, explain: mode === "simple", digestHour: null })}>
                  No reminder
                </Button>
              </div>
            </>
          )}
        </section>
      ) : null}
      {!feed.ok ? (
        <div className="mt-8">
          <RetryProblem busy={feed.busy} message={feed.error} />
        </div>
      ) : papers.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={<Inbox size={26} />} title="No new papers yet" action={<ButtonLink href="/feed" variant="quiet">Search all papers</ButtonLink>}>
            No papers came back for this search. arXiv posts new papers on weekday evenings (US time), so weekends can be quiet.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {widened ? <StatusNote>Your interests matched only a few new papers, so this page shows the wider set too.</StatusNote> : null}
          {feed.error ? <StatusNote tone="warn">{feed.error}</StatusNote> : null}
          <PaperCard paper={papers[0]} lead />
          <section>
            <h2 className="section-title">Where the new papers landed</h2>
            <p className="mt-2 text-soft">Counts in this sample. A longer bar means more papers, which is attention, not importance.</p>
            <ul className="mt-4 space-y-3" aria-label="Papers by field">
              {[...counts.entries()].sort((a, b) => (a[0] === OTHER ? 1 : b[0] === OTHER ? -1 : b[1] - a[1])).map(([category, count]) => (
                <li key={category} className="grid grid-cols-[minmax(0,8.5rem)_1fr_2rem] items-center gap-3 md:grid-cols-[11rem_1fr_2rem]">
                  <span className="truncate text-sm font-bold" title={category === OTHER ? [...otherCodes].join(", ") : category}>
                    {category === OTHER ? "Other fields" : categoryPlain(category)}
                    {category === OTHER && prefs.mode === "expert" ? <span className="block truncate text-xs font-normal text-muted">{[...otherCodes].join(", ")}</span> : null}
                  </span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-line/70" aria-hidden>
                    <span className={`block h-2.5 rounded-full ${category === OTHER ? "bg-muted/50" : "bg-teal"}`} style={{ width: `${Math.max(4, (count / max) * 100)}%` }} />
                  </span>
                  <span className="text-right font-bold">{count}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="space-y-4">
            <h2 className="section-title">Also new</h2>
            {papers.slice(1, 6).map((paper) => (
              <PaperCard key={paper.id} paper={paper} />
            ))}
          </section>
          <Provenance feed={feed} />
        </div>
      )}
    </div>
  );
}

function useLocalDate(): string {
  return useSyncExternalStore(
    () => () => undefined,
    () => new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }),
    () => "Today",
  );
}
