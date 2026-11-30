"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ProblemNote } from "./ui";

/**
 * Friendly, honest problem state for server-rendered pages.
 * "Try again" re-asks the server (router.refresh) without a full reload.
 */
export function RetryProblem({
  busy,
  message,
  onRetry,
  retrying: retryingProp,
}: {
  busy?: boolean;
  message?: string | null;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const retrying = retryingProp ?? pending;
  const retry = onRetry ?? (() => start(() => router.refresh()));
  return (
    <ProblemNote
      title={busy ? "arXiv is busy for a moment" : "Papers could not load just now"}
      onRetry={retry}
      busy={retrying}
    >
      <p>
        {busy
          ? "arXiv, the free library Arxion reads from, is getting a lot of requests and asked apps to slow down. Nothing is wrong with your device. Wait a few seconds, then try again."
          : message || "arXiv could not be reached. Check your connection, then try again."}
      </p>
      <p className="mt-2 text-sm">
        Papers you saved still open in{" "}
        <Link href="/saved" className="font-bold text-link underline decoration-link/40 underline-offset-4">Saved</Link>, even offline.
      </p>
    </ProblemNote>
  );
}
