import { getTrendReport } from "@/lib/trends";

export async function GET() {
  return Response.json(await getTrendReport());
}
