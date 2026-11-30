"use client";

import Link from "next/link";
import { RefreshCw, TriangleAlert } from "lucide-react";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="surface flex flex-col items-center px-6 py-12 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--early-bg)] text-[var(--early)]" aria-hidden>
        <TriangleAlert size={26} />
      </span>
      <h1 className="section-title mt-4">This page hit a problem</h1>
      <p className="mt-2 max-w-md text-soft">
        Something failed while loading. It is usually brief. Your saved papers are still on this device.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-primary" onClick={reset}>
          <RefreshCw size={18} aria-hidden /> Try again
        </button>
        <Link href="/saved" className="btn btn-secondary">Open saved papers</Link>
      </div>
    </div>
  );
}
