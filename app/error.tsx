"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div>
      <h1 className="display">This page hit a problem</h1>
      <p className="lede">{error.message || "Something failed while loading. Your saved papers are still on this device."}</p>
      <button type="button" className="mt-6 min-h-12 rounded-full bg-teal px-5 font-bold text-white" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
