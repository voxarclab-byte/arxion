import { getAiConfig } from "@/lib/ai";

export async function GET() {
  const ai = getAiConfig();
  return Response.json({
    ok: true,
    ai: Boolean(ai),
    provider: ai?.provider ?? null,
    model: ai?.model ?? null,
    openAlexKey: Boolean(process.env.OPENALEX_API_KEY),
  });
}
