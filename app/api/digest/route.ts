import { readDigest, readRunStatus } from "@/lib/digest/store";
import { torontoDate } from "@/lib/digest/time";

/** The stored digest for a date as JSON (public content; used by the email phase and for checks). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const requested = url.searchParams.get("date");
  const date = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : torontoDate();
  if (url.searchParams.get("run") === "1") return Response.json((await readRunStatus(date)) ?? { status: "none", date }, { headers: { "Cache-Control": "no-store" } });
  const digest = await readDigest(date);
  if (!digest) return Response.json({ ok: false, error: "no digest for this date", date }, { status: 404 });
  return Response.json(digest, { headers: { "Cache-Control": "no-store" } });
}
