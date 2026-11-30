import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { TriangleAlert, CloudOff, Info, LoaderCircle, RefreshCw } from "lucide-react";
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
  primary: "btn-primary",
  quiet: "btn-secondary",
  ghost: "btn-ghost",
};

export function Button({ variant = "primary", className = "", type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={`btn ${buttonClass[variant]} ${className}`}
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
      className="group inline-flex min-h-11 items-center rounded-full"
      title={EVIDENCE_HELP[status]}
      aria-label={`Evidence: ${EVIDENCE_LABEL[status]}. What this label means`}
    >
      <span className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-sm font-bold group-hover:underline ${badgeClass[status]}`}>
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
        {EVIDENCE_LABEL[status]}
      </span>
    </Link>
  );
}

const toneClass = {
  info: "border-line bg-card text-soft",
  warn: "border-[color-mix(in_oklab,var(--early)_30%,var(--line))] bg-[var(--early-bg)] text-ink",
  loading: "border-line bg-card text-soft",
} as const;

export function StatusNote({ children, tone = "info" }: { children: ReactNode; tone?: keyof typeof toneClass }) {
  return (
    <div className={`flex items-start gap-3 rounded-[var(--radius-md)] border px-4 py-3 ${toneClass[tone]}`} role="status">
      {tone === "loading" ? (
        <LoaderCircle size={18} className="mt-1 flex-none animate-spin text-link" aria-hidden />
      ) : tone === "warn" ? (
        <TriangleAlert size={18} className="mt-1 flex-none text-[var(--early)]" aria-hidden />
      ) : (
        <Info size={18} className="mt-1 flex-none text-link" aria-hidden />
      )}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Friendly problem state with an optional retry. Used for arXiv rate limits and failed loads. */
export function ProblemNote({
  title,
  children,
  onRetry,
  retryLabel = "Try again",
  busy = false,
}: {
  title: string;
  children?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  busy?: boolean;
}) {
  return (
    <div className="surface flex flex-col gap-3 p-5 sm:flex-row sm:items-start" role="status">
      <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-[var(--early-bg)] text-[var(--early)]" aria-hidden>
        <CloudOff size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">{title}</p>
        {children ? <div className="mt-1 text-soft">{children}</div> : null}
        {onRetry ? (
          <button type="button" className="btn btn-primary mt-4" onClick={onRetry} disabled={busy}>
            <RefreshCw size={18} className={busy ? "animate-spin" : ""} aria-hidden />
            {busy ? "Trying again…" : retryLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Empty state: icon, what is happening, and the next step. */
export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="surface flex flex-col items-center px-6 py-10 text-center">
      {icon ? <span className="grid h-14 w-14 place-items-center rounded-full bg-teal-soft text-link" aria-hidden>{icon}</span> : null}
      <p className="card-title mt-4">{title}</p>
      {children ? <div className="mt-2 max-w-md text-soft">{children}</div> : null}
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "quiet" | "ghost";
  className?: string;
}) {
  const cls = `btn ${buttonClass[variant]} ${className}`;
  if (href.startsWith("http")) {
    return <a href={href} target="_blank" rel="noreferrer" className={cls}>{children}</a>;
  }
  return <Link href={href} className={cls}>{children}</Link>;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-[var(--radius-md)] bg-line/70 ${className}`} />;
}

function CardSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className="surface space-y-3 p-5">
      <Skeleton className="h-3 w-24" />
      <Skeleton className={tall ? "h-8 w-11/12" : "h-6 w-10/12"} />
      <Skeleton className="h-3 w-1/2" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <div className="flex gap-2 pt-1">
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-20 rounded-full" />
      </div>
    </div>
  );
}

export function FeedSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading papers from arXiv">
      <div className="space-y-3 pb-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-10 w-4/5" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <CardSkeleton tall />
      <CardSkeleton />
      <CardSkeleton />
      <p className="text-center text-sm text-muted">Loading papers from arXiv…</p>
    </div>
  );
}
