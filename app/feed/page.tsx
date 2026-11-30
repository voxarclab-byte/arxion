import type { Metadata } from "next";
import { Suspense } from "react";
import { FeedView } from "@/components/feed-view";
import { FeedSkeleton } from "@/components/ui";
import { getFeed } from "@/lib/arxiv";

export const metadata: Metadata = { title: "Papers" };

export default function Page() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <FeedData />
    </Suspense>
  );
}

async function FeedData() {
  const feed = await getFeed({ max: 30 });
  return <FeedView initial={feed} />;
}
