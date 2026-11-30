import { getFeed } from "@/lib/arxiv";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const categories = url.searchParams.get("categories")?.split(",").map((item) => item.trim()).filter(Boolean);
  const max = Number(url.searchParams.get("max") ?? "30");
  const result = await getFeed({
    categories,
    q: url.searchParams.get("q") ?? undefined,
    author: url.searchParams.get("author") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    max: Number.isFinite(max) ? max : 30,
  });
  return Response.json(result);
}
