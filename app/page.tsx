import { Suspense } from "react";
import { TodayView } from "@/components/today-view";
import { FeedSkeleton } from "@/components/ui";
import { getFeed } from "@/lib/arxiv";

export default function Page() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <TodayData />
    </Suspense>
  );
}

async function TodayData() {
  const feed = await getFeed({ max: 36 });
  return <TodayView feed={feed} />;
}
