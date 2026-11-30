import { getLab } from "@/lib/openalex";

export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("name") ?? "";
  return Response.json(await getLab(name));
}
