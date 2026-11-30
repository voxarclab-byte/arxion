"use client";

import Link from "next/link";
import { useState } from "react";
import type { AskResult } from "@/lib/types";
import { PageHeader, StatusNote, TextLink } from "./ui";

const prompts = [
  "What are new papers trying with AI agents?",
  "How are people testing whether benchmarks are contaminated?",
  "What is showing up on robot learning?",
];

export function AskView({ initialQuestion = "" }: { initialQuestion?: string }) {
  const [question, setQuestion] = useState(initialQuestion);
  const [result, setResult] = useState<AskResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(text: string) {
    const q = text.trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      if (!response.ok) throw new Error("Ask failed");
      setResult((await response.json()) as AskResult);
    } catch {
      setError("Arxion could not reach the search. Check the connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Ask"
        title="Ask in your own words"
        lede="Arxion searches arXiv, then answers only from the papers it retrieved. If that is not enough, it says so and does not guess."
      />
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(question);
        }}
      >
        <label className="block font-bold" htmlFor="question">Your question</label>
        <textarea
          id="question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          rows={3}
          className="surface w-full px-4 py-3 text-lg"
          placeholder="What are researchers trying with agents this week?"
          aria-describedby="ask-privacy"
        />
        <p id="ask-privacy" className="text-sm text-muted">
          Questions are sent to Google’s Gemini API, which may use them to improve its products. Don’t enter personal or sensitive information.{" "}
          <Link className="font-bold text-link underline underline-offset-4" href="/privacy#ai">Privacy</Link>
        </p>
        <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
          {loading ? "Searching papers…" : "Search papers"}
        </button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        {prompts.map((prompt) => (
          <button key={prompt} type="button" className="btn btn-secondary h-auto max-w-full justify-start whitespace-normal py-2.5 text-left" onClick={() => { setQuestion(prompt); void submit(prompt); }}>
            {prompt}
          </button>
        ))}
      </div>
      {error ? <div className="mt-6"><StatusNote>{error}</StatusNote></div> : null}
      {result ? (
        <section className="mt-8 space-y-4">
          <StatusNote>
            {result.notice}
            {result.interpreted ? ` Searched for: ${result.interpreted}.` : ""}
          </StatusNote>
          {result.answer ? (
            <div className="surface p-5">
              <h2 className="card-title">Answer from these abstracts</h2>
              <p className="mt-3 whitespace-pre-wrap leading-7">{result.answer}</p>
              <p className="mt-3 text-sm text-muted">Bracketed numbers are arXiv ids from the list below.</p>
            </div>
          ) : null}
          <h2 className="section-title">Papers retrieved</h2>
          {result.papers.length === 0 ? <p className="text-soft">No papers to show.</p> : null}
          <ul className="space-y-3">
            {result.papers.map((paper) => (
              <li key={paper.id} className="surface-quiet px-4 py-3">
                <Link href={`/paper/${paper.id}`} className="font-bold text-link">{paper.title}</Link>
                <p className="text-sm text-muted">arXiv:{paper.id}</p>
                <p className="mt-1"><TextLink href={paper.absUrl}>Source</TextLink></p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
