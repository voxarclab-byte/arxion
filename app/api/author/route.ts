import { getAuthor } from "@/lib/openalex";

export async function GET(request: Request) {
  const url = new URL(request.url);
  return Response.json(await getAuthor(url.searchParams.get("q") ?? "", url.searchParams.get("id") ?? undefined));
}
