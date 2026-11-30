"use client";

import { useId, useState } from "react";
import { splitGlossary, type GlossaryEntry } from "@/lib/glossary";

export function TermText({ text, enabled }: { text: string; enabled: boolean }) {
  const [active, setActive] = useState<GlossaryEntry | null>(null);
  const noteId = useId();
  if (!enabled) return <p className="whitespace-pre-wrap text-[1.05rem] leading-7 text-ink">{text}</p>;
  const parts = splitGlossary(text);
  return (
    <div>
      <p className="text-[1.05rem] leading-7 text-ink">
        {parts.map((part, index) =>
          part.type === "text" ? (
            <span key={index}>{part.value}</span>
          ) : (
            <button
              key={index}
              type="button"
              className="rounded px-0.5 py-1 font-bold text-link underline decoration-dotted decoration-link/70 underline-offset-4 hover:bg-teal-soft"
              aria-expanded={active?.id === part.entry.id}
              aria-controls={noteId}
              onClick={() => setActive((current) => (current?.id === part.entry.id ? null : part.entry))}
            >
              {part.value}
            </button>
          ),
        )}
      </p>
      {active ? (
        <div id={noteId} className="rise mt-3 rounded-[var(--radius-md)] border-l-4 border-link bg-teal-soft px-4 py-3 text-soft" role="note">
          <p className="font-bold text-ink">{active.term}</p>
          <p className="mt-1">{active.plain}</p>
          <button type="button" className="btn btn-ghost mt-1 -ml-3 min-h-11" onClick={() => setActive(null)}>
            Close
          </button>
        </div>
      ) : null}
    </div>
  );
}
