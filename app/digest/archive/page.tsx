import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState, FeedSkeleton, PageHeader } from "@/components/ui";
import { digestDates } from "@/lib/digest/read";
import { longDate } from "@/lib/digest/time";

export const metadata: Metadata = { title: "Past digests" };

export default function Page() {
  return (
    <div>
      <PageHeader kicker="Daily digest" title="Past digests" lede="One digest each weekday morning, Toronto time. Each one keeps its sources and evidence labels." />
      <Suspense fallback={<FeedSkeleton />}>
        <Archive />
      </Suspense>
    </div>
  );
}

async function Archive() {
  await connection();
  const dates = await digestDates();
  if (!dates.length) return <EmptyState title="No digests yet">The first one appears on the next weekday morning.</EmptyState>;
  return (
    <ul className="surface divide-y divide-[var(--line)]">
      {dates.map((date) => (
        <li key={date}>
          <Link href={`/digest/${date}`} className="flex min-h-12 items-center justify-between px-5 py-3 font-semibold text-ink hover:underline">
            <span>{longDate(date)}</span>
            <span aria-hidden className="text-muted">→</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
