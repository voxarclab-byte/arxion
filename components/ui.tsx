import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { EVIDENCE_HELP, EVIDENCE_LABEL, type EvidenceStatus } from "@/lib/types";

export function PageHeader({
  kicker,
  title,
  lede,
}: {
  kicker?: string;
  title: string;
  lede?: string;
}) {
  return (
    <header className="rise mb-8">
      {kicker ? <p className="kicker">{kicker}</p> : null}
      <h1 className="display">{title}</h1>
      {lede ? <p className="lede">{lede}</p> : null}
    </header>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "quiet" | "ghost";
};

const buttonClass: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary: "bg-teal text-white hover:opacity-90",
  quiet: "border border-line bg-card text-ink hover:bg-teal-soft",
  ghost: "text-link hover:bg-teal-soft",
};

export function Button({ variant = "primary", className = "", type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-base font-bold transition ${buttonClass[variant]} disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

export function TextLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  const external = href.startsWith("http");
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={`font-bold text-link underline decoration-link/40 underline-offset-4 ${className}`}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={`font-bold text-link underline decoration-link/40 underline-offset-4 ${className}`}>
      {children}
    </Link>
  );
}

const badgeClass: Record<EvidenceStatus, string> = {
  established: "bg-[var(--proven-bg)] text-[var(--proven)]",
  promising: "bg-[var(--promising-bg)] text-[var(--promising)]",
  preliminary: "bg-[var(--early-bg)] text-[var(--early)]",
  speculative: "bg-[var(--speculative-bg)] text-[var(--speculative)]",
  unassessed: "bg-teal-soft text-soft",
};

export function EvidenceBadge({ status }: { status: EvidenceStatus }) {
  return (
    <Link
      href={`/evidence#${status}`}
      className={`inline-flex min-h-8 items-center rounded-full px-3 text-sm font-bold ${badgeClass[status]}`}
      title={EVIDENCE_HELP[status]}
    >
      {EVIDENCE_LABEL[status]}
    </Link>
  );
}

export function StatusNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-line bg-card px-4 py-3 text-soft" role="status">
      {children}
    </p>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-line/80 ${className}`} />;
}

export function FeedSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}
