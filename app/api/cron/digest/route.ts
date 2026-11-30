import { after } from "next/server";
import { generateDigest } from "@/lib/digest/generate";
import { readDigest, saveDigest, saveRunStatus } from "@/lib/digest/store";
import { isWeekday, previousWeekday, torontoDate } from "@/lib/digest/time";

export const maxDuration = 300;

/**
 * Daily digest generator. Vercel Cron calls this on weekday mornings with
 * `Authorization: Bearer $CRON_SECRET`. Production always requires the secret;
 * preview deployments (behind Vercel Authentication) and local dev may run it by hand.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  const production = process.env.VERCEL_ENV === "production";
  if (production || auth) {
    if (!secret || auth !== `Bearer ${secret}`) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const requested = url.searchParams.get("date");
  const date = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : torontoDate();
  const force = url.searchParams.get("force") === "1";
  if (!isWeekday(date)) return Response.json({ ok: true, status: "skipped", reason: "weekend (no new arXiv listing)", date });
  if (!force) {
    const existing = await readDigest(date);
    if (existing) return Response.json({ ok: true, status: "exists", date, items: existing.items.length });
  }
  const started = Date.now();
  const log: string[] = [];
  // Catch up one listing when the previous weekday has no digest (first run, or a failed day).
  const catchParam = url.searchParams.get("catchup");
  const catchUp = catchParam === "1" ? true : catchParam === "0" ? false : !(await readDigest(previousWeekday(date)));
  if (url.searchParams.get("background") === "1") {
    // Manual runs: answer at once and finish after the response (the result lands in storage, see /api/digest).
    after(async () => {
      const runLog: string[] = [];
      let last = 0;
      const log = (line: string) => {
        runLog.push(`${Math.round((Date.now() - started) / 1000)}s ${line}`);
        // Checkpoint progress so a run cut off by the time limit still leaves a trace.
        if (Date.now() - last > 20_000) {
          last = Date.now();
          void saveRunStatus(date, { status: "running", log: runLog });
        }
      };
      await saveRunStatus(date, { status: "running", log: runLog });
      try {
        const digest = await generateDigest(date, { catchUp, log });
        await saveDigest(digest);
        await saveRunStatus(date, { status: "written", items: digest.items.length, notable: digest.notable.length, model: digest.model, seconds: Math.round((Date.now() - started) / 1000), log: runLog });
      } catch (error) {
        const message = error instanceof Error ? error.message : "error";
        console.error("digest generation failed", message);
        await saveRunStatus(date, { status: "failed", error: message, seconds: Math.round((Date.now() - started) / 1000), log: runLog });
      }
    });
    return Response.json({ ok: true, status: "started", date, catchUp });
  }
  try {
    const digest = await generateDigest(date, { log: (line) => log.push(line), catchUp });
    const stored = await saveDigest(digest);
    return Response.json({
      ok: true,
      status: "written",
      date,
      stored,
      items: digest.items.length,
      notable: digest.notable.length,
      scanned: digest.scanned,
      dropped: digest.rigor.dropped,
      notes: digest.rigor.notes,
      model: digest.model,
      seconds: Math.round((Date.now() - started) / 1000),
      log,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Digest generation failed";
    console.error("digest generation failed", message);
    return Response.json({ ok: false, status: "failed", date, error: message, log, seconds: Math.round((Date.now() - started) / 1000) }, { status: 500 });
  }
}
