import { getPaperResult } from "@/lib/arxiv";
import { getEnrichment } from "@/lib/enrich";

export async function GET(_request: Request, context: { params: Promise<{ id: string[] }> }) {
  const { id } = await context.params;
  const paperId = decodeURIComponent(id.join("/"));
  const { paper, error, busy } = await getPaperResult(paperId);
  if (!paper) {
    return Response.json({
      ok: false,
      paper: null,
      enrichment: null,
      fetchedAt: new Date().toISOString(),
      busy,
      error: error ?? "arXiv did not return this id.",
    });
  }
  const enrichment = await getEnrichment(paper);
  return Response.json({ ok: true, paper, enrichment, fetchedAt: paper.updated, error: null });
}
