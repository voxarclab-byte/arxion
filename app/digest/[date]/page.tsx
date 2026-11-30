import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DailyDigestView } from "@/components/daily-digest";
import { FeedSkeleton } from "@/components/ui";
import { digestFor } from "@/lib/digest/read";

type Params = { params: Promise<{ date: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { date } = await params;
  return { title: `Daily digest ${date}` };
}

export default function Page({ params }: Params) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <DigestDay params={params} />
    </Suspense>
  );
}

async function DigestDay({ params }: Params) {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  const digest = await digestFor(date);
  if (!digest) notFound();
  return <DailyDigestView digest={digest} />;
}
