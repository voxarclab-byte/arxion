import type { Metadata } from "next";
import { Suspense } from "react";
import { PaperView } from "@/components/paper-view";
import { FeedSkeleton } from "@/components/ui";
import { getPaperResult } from "@/lib/arxiv";
import { getEnrichment } from "@/lib/enrich";

type Params = { params: Promise<{ id: string[] }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  return { title: `arXiv:${id.join("/")}` };
}

export default function Page({ params }: Params) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <PaperData params={params} />
    </Suspense>
  );
}

async function PaperData({ params }: Params) {
  const { id } = await params;
  const paperId = decodeURIComponent(id.join("/"));
  const { paper, error, busy } = await getPaperResult(paperId);
  if (!paper) return <PaperView paper={null} enrichment={null} error={error} busy={busy} />;
  const enrichment = await getEnrichment(paper);
  return <PaperView paper={paper} enrichment={enrichment} error={null} />;
}
