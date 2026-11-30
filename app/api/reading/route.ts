import { getReading } from "@/lib/ai";
import { clientIp, tooMany } from "@/lib/rate";

export async function POST(request: Request) {
  if (tooMany(clientIp(request))) {
    return Response.json({ notice: "Too many readings this hour. The abstract is still on the paper page." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  const id = body?.id ?? "";
  if (!/^\d{4}\.\d{4,5}$/.test(id) && !/^[a-z-]+\/\d{7}$/i.test(id)) {
    return Response.json({ notice: "That is not an arXiv id Arxion can read." }, { status: 400 });
  }
  return Response.json(await getReading(id));
}
