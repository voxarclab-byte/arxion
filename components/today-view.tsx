"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { INTERESTS, categoryPlain, paperMatchesInterests } from "@/lib/domains";
import { scanAlerts } from "@/lib/client-store";
import { notifyDigest } from "@/lib/native";
import type { FeedResult } from "@/lib/types";
import { PaperCard, Provenance, WatchHow } from "./cards";
import { useShell } from "./shell";
import { Button, StatusNote } from "./ui";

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

  const counts = new Map<string, number>();
  for (const paper of papers) counts.set(paper.primaryCategory, (counts.get(paper.primaryCategory) ?? 0) + 1);
  const max = Math.max(1, ...counts.values());
  const localDate = useLocalDate();

  return (
    <div>
      <p className="kicker">{localDate}</p>
      <h1 className="display">What happened in AI today?</h1>
      <p className="lede">New papers from arXiv, in plain language. Judgments stay labeled. The source is always attached.</p>
      <WatchHow />
      {ready && !prefs.onboarded ? (
        <section className="mt-8 rounded-3xl border border-line bg-card p-5 md:p-7">
          {step === 0 ? (
            <>
              <h2 className="font-serif text-3xl">What should Arxion watch for you?</h2>
              <p className="mt-2 text-soft">Pick a few. You can change this anytime. Skip it and you will see the whole set.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {INTERESTS.map((interest) => {
                  const on = picked.includes(interest.id);
                  return (
                    <button
                      key={interest.id}
                      type="button"
                      aria-pressed={on}
                      className={`min-h-12 rounded-full px-4 text-left font-bold ${on ? "bg-teal text-white" : "border border-line"}`}
                      onClick={() => setPicked((current) => (current.includes(interest.id) ? current.filter((id) => id !== interest.id) : [...current, interest.id]))}
                    >
                      {interest.label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button onClick={() => setStep(1)}>Continue</Button>
                <Button variant="ghost" onClick={() => updatePrefs({ onboarded: true, interests: [] })}>Show everything</Button>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-serif text-3xl">How do you want papers explained?</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button type="button" aria-pressed={mode === "simple"} className={`rounded-3xl border p-4 text-left ${mode === "simple" ? "border-teal bg-teal-soft" : "border-line"}`} onClick={() => setMode("simple")}>
                  <span className="font-bold">Simple words</span>
                  <span className="mt-1 block text-soft">Short lines, with hard words explained. Technical detail stays one tap away.</span>
                </button>
                <button type="button" aria-pressed={mode === "expert"} className={`rounded-3xl border p-4 text-left ${mode === "expert" ? "border-teal bg-teal-soft" : "border-line"}`} onClick={() => setMode("expert")}>
                  <span className="font-bold">Expert detail</span>
                  <span className="mt-1 block text-soft">Full abstracts, authors, categories, and citation tools first.</span>
                </button>
              </div>
              <label className="mt-4 block font-bold" htmlFor="hour">Morning reminder</label>
              <input id="hour" className="mt-2 min-h-11 rounded-2xl border border-line bg-paper px-3" type="time" value={`${String(hour).padStart(2, "0")}:00`} onChange={(event) => setHour(Number(event.target.value.slice(0, 2)) || 8)} />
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
          <StatusNote>{feed.error} Try again in a moment, or open Saved.</StatusNote>
        </div>
      ) : papers.length === 0 ? (
        <div className="mt-8">
          <StatusNote>No papers came back for this search. Widen your interests, or check the connection and refresh.</StatusNote>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {widened ? <StatusNote>Your interests matched only a few new papers, so this page shows the wider set too.</StatusNote> : null}
          {feed.error ? <StatusNote>{feed.error}</StatusNote> : null}
          <PaperCard paper={papers[0]} lead />
          <section>
            <h2 className="font-serif text-3xl">Where the new papers landed</h2>
            <p className="mt-2 text-soft">Counts in this sample. A taller bar means more papers, which is attention, not importance.</p>
            <ul className="mt-4 space-y-3" aria-label="Papers by field">
              {[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([category, count]) => (
                <li key={category} className="grid grid-cols-[9.5rem_1fr_2rem] items-center gap-3">
                  <span className="text-sm font-bold">{categoryPlain(category)}</span>
                  <span className="h-3 overflow-hidden rounded-full bg-line" aria-hidden>
                    <span className="block h-3 rounded-full bg-teal" style={{ width: `${(count / max) * 100}%` }} />
                  </span>
                  <span className="text-right font-bold">{count}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="space-y-4">
            <h2 className="font-serif text-3xl">Also new</h2>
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
