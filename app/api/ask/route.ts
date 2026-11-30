import { askArxion } from "@/lib/ai";
import { clientIp, tooMany } from "@/lib/rate";

export async function POST(request: Request) {
  if (tooMany(clientIp(request), 20)) {
    return Response.json({
      question: "",
      interpreted: "",
      papers: [],
      answer: null,
      citations: [],
      mode: "refused",
      notice: "Too many questions this hour. Try again later.",
      fetchedAt: new Date().toISOString(),
    }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { question?: string } | null;
  const question = (body?.question ?? "").trim();
  if (!question) {
    return Response.json({
      question: "",
      interpreted: "",
      papers: [],
      answer: null,
      citations: [],
      mode: "refused",
      notice: "Type a question first.",
      fetchedAt: new Date().toISOString(),
    }, { status: 400 });
  }
  return Response.json(await askArxion(question));
}
