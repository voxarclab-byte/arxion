"use client";

import { useEffect, useState } from "react";
import { CATEGORIES, TRACKED_CATEGORIES } from "@/lib/domains";
import { scanAlerts } from "@/lib/client-store";
import { notifyDigest } from "@/lib/native";
import type { FeedResult } from "@/lib/types";
import { PaperCard, Provenance } from "./cards";
import { useShell } from "./shell";
import { PageHeader, StatusNote } from "./ui";

export function FeedView({ initial }: { initial: FeedResult }) {
  const { prefs } = useShell();
  const [categories, setCategories] = useState<string[]>([...TRACKED_CATEGORIES]);
  const [q, setQ] = useState("");
  const [range, setRange] = useState("latest");
  const [feed, setFeed] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [author, setAuthor] = useState("");

  useEffect(() => {
    if (!feed.ok) return;
    const hits = scanAlerts(feed.papers);
    if (hits.length && prefs.notifications) notifyDigest(`${hits.length} new papers match your alerts.`);
  }, [feed, prefs.notifications]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const params = new URLSearchParams();
      if (categories.length) params.set("categories", categories.join(","));
      if (q.trim()) params.set("q", q.trim());
      if (author.trim()) params.set("author", author.trim());
      if (range !== "latest") {
        const days = range === "30" ? 30 : 7;
        const to = new Date();
        const from = new Date();
        from.setUTCDate(from.getUTCDate() - days);
        params.set("from", from.toISOString().slice(0, 10));
        params.set("to", to.toISOString().slice(0, 10));
      }
      params.set("max", "30");
      const same =
        categories.join(",") === TRACKED_CATEGORIES.join(",") && !q.trim() && !author.trim() && range === "latest";
      if (same) {
        setFeed(initial);
        return;
      }
      setLoading(true);
      fetch(`/api/feed?${params.toString()}`)
        .then((response) => response.json())
        .then((data: FeedResult) => setFeed(data))
        .catch(() =>
          setFeed({
            ...initial,
            ok: false,
            papers: [],
            error: "The feed could not be loaded. Check the connection and try again.",
          }),
        )
        .finally(() => setLoading(false));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [categories, q, range, author, initial]);

  function toggle(id: string) {
    setCategories((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <div>
      <PageHeader kicker="Papers" title="The live arXiv feed" lede="Filter by field, date, words, or author. Every card links to the original paper." />
      <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
        <label className="block font-bold" htmlFor="keyword">Words in the title or abstract</label>
        <input id="keyword" value={q} onChange={(event) => setQ(event.target.value)} className="min-h-12 w-full rounded-2xl border border-line bg-card px-4" placeholder="diffusion, agents, benchmark" />
        <label className="block font-bold" htmlFor="author">Author name</label>
        <input id="author" value={author} onChange={(event) => setAuthor(event.target.value)} className="min-h-12 w-full rounded-2xl border border-line bg-card px-4" placeholder="Last name is usually enough" />
        <label className="block font-bold" htmlFor="range">When</label>
        <select id="range" value={range} onChange={(event) => setRange(event.target.value)} className="min-h-12 rounded-2xl border border-line bg-card px-4">
          <option value="latest">Latest submissions</option>
          <option value="7">Past 7 days</option>
          <option value="30">Past 30 days</option>
        </select>
        <fieldset>
          <legend className="font-bold">Fields</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {CATEGORIES.map((category) => (
              <button key={category.id} type="button" aria-pressed={categories.includes(category.id)} className={`min-h-11 rounded-full px-3 font-bold ${categories.includes(category.id) ? "bg-teal text-white" : "border border-line"}`} onClick={() => toggle(category.id)}>
                {category.plain}
              </button>
            ))}
          </div>
        </fieldset>
      </form>
      <div className="mt-8 space-y-4" aria-busy={loading}>
        {loading ? <StatusNote>Loading papers from arXiv.</StatusNote> : null}
        {!feed.ok ? <StatusNote>{feed.error}</StatusNote> : null}
        {feed.ok && feed.papers.length === 0 ? <StatusNote>Nothing matched. Remove a filter, or try a shorter word.</StatusNote> : null}
        {feed.papers.map((paper) => (
          <PaperCard key={paper.id} paper={paper} />
        ))}
        <Provenance feed={feed} extra={prefs.mode === "expert" ? `Query: ${feed.query}` : undefined} />
      </div>
    </div>
  );
}
