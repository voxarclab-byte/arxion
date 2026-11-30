import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DailyDigestView } from "@/components/daily-digest";
import { DigestView } from "@/components/digest-view";
import { FeedSkeleton } from "@/components/ui";
import { getAiConfig, getReading } from "@/lib/ai";
import { getFeed } from "@/lib/arxiv";
import { latestDigest } from "@/lib/digest/read";
import { isWeekday, longDate, torontoDate } from "@/lib/digest/time";
import type { ReadingResult } from "@/lib/types";

export const metadata: Metadata = { title: "Daily digest" };

export default function Page() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <DigestData />
    </Suspense>
  );
}

async function DigestData() {
  await connection();
  const digest = await latestDigest();
  if (digest) {
    const today = torontoDate();
    const notice =
      digest.date !== today && isWeekday(today)
        ? `Today’s digest is not ready yet (it is written each weekday morning). This is the one for ${longDate(digest.date)}.`
        : null;
    return <DailyDigestView digest={digest} latest notice={notice} />;
  }
  // No stored digest yet: keep the original live view.
  const feed = await getFeed({ max: 30 });
  const readings: Record<string, ReadingResult> = {};
  if (getAiConfig() && feed.ok) {
    const day = feed.papers.map((paper) => paper.published.slice(0, 10)).sort().at(-1);
    const focus = day ? feed.papers.filter((paper) => paper.published.startsWith(day)) : feed.papers;
    const top = (focus.length ? focus : feed.papers).slice(0, 3);
    const pairs = await Promise.all(top.map(async (paper) => [paper.id, await getReading(paper.id)] as const));
    for (const [id, reading] of pairs) readings[id] = reading;
  }
  return <DigestView feed={feed} readings={readings} />;
}
