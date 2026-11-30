import type { Metadata } from "next";
import { Suspense } from "react";
import { WeekView } from "@/components/digest-view";
import { FeedSkeleton } from "@/components/ui";
import { getFeed } from "@/lib/arxiv";
import { getTrendReport } from "@/lib/trends";

export const metadata: Metadata = { title: "This week" };

export default function Page() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <WeekData />
    </Suspense>
  );
}

async function WeekData() {
  const [trends, feed] = await Promise.all([getTrendReport(), getFeed({ max: 12 })]);
  return (
    <WeekView
      feed={feed}
      recentTotal={trends.recentTotal}
      priorTotal={trends.priorTotal}
      rising={trends.topics.filter((topic) => topic.direction === "rising").map((topic) => topic.label)}
      fading={trends.topics.filter((topic) => topic.direction === "fading").map((topic) => topic.label)}
      error={trends.ok ? trends.error : trends.error || "Weekly counts are unavailable."}
    />
  );
}
