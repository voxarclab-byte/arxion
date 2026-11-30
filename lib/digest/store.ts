import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { get, list, put } from "@vercel/blob";
import type { DailyDigest } from "./types";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Production writes digests/…; previews and local runs write preview/digests/… so tests never touch production files. */
function prefix(): string {
  return process.env.VERCEL_ENV === "production" ? "digests/" : "preview/digests/";
}

function useBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

const LOCAL_DIR = path.join(process.cwd(), ".data", "digests");

export async function saveDigest(digest: DailyDigest): Promise<string> {
  const pathname = `${prefix()}${digest.date}.json`;
  const body = JSON.stringify(digest, null, 2);
  if (useBlob()) {
    await put(pathname, body, { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
    return pathname;
  }
  mkdirSync(LOCAL_DIR, { recursive: true });
  writeFileSync(path.join(LOCAL_DIR, `${digest.date}.json`), body);
  return `local:${digest.date}.json`;
}

export async function readDigest(date: string): Promise<DailyDigest | null> {
  if (!DATE.test(date)) return null;
  try {
    if (useBlob()) {
      const result = await get(`${prefix()}${date}.json`, { access: "private", useCache: false });
      if (!result || !("stream" in result) || !result.stream) return null;
      const text = await new Response(result.stream as ReadableStream).text();
      return JSON.parse(text) as DailyDigest;
    }
    return JSON.parse(readFileSync(path.join(LOCAL_DIR, `${date}.json`), "utf8")) as DailyDigest;
  } catch {
    return null;
  }
}

/** Dates with a stored digest, newest first. */
export async function listDigestDates(limit = 60): Promise<string[]> {
  try {
    if (useBlob()) {
      const dates: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix: prefix(), cursor, limit: 1000 });
        for (const blob of page.blobs) {
          const name = blob.pathname.slice(prefix().length).replace(/\.json$/, "");
          if (DATE.test(name)) dates.push(name);
        }
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return dates.sort().reverse().slice(0, limit);
    }
    return readdirSync(LOCAL_DIR)
      .map((name) => name.replace(/\.json$/, ""))
      .filter((name) => DATE.test(name))
      .sort()
      .reverse()
      .slice(0, limit);
  } catch {
    return [];
  }
}

/** Status of the latest manual/background run for a date (preview checks; never holds secrets). */
export async function saveRunStatus(date: string, status: Record<string, unknown>): Promise<void> {
  const pathname = `${prefix()}runs/${date}.json`;
  const body = JSON.stringify({ ...status, at: new Date().toISOString() }, null, 2);
  try {
    if (useBlob()) {
      await put(pathname, body, { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
      return;
    }
    mkdirSync(path.join(LOCAL_DIR, "runs"), { recursive: true });
    writeFileSync(path.join(LOCAL_DIR, "runs", `${date}.json`), body);
  } catch {
    // Status is best effort.
  }
}

export async function readRunStatus(date: string): Promise<unknown> {
  if (!DATE.test(date)) return null;
  try {
    if (useBlob()) {
      const result = await get(`${prefix()}runs/${date}.json`, { access: "private", useCache: false });
      if (!result || !("stream" in result) || !result.stream) return null;
      return JSON.parse(await new Response(result.stream as ReadableStream).text());
    }
    return JSON.parse(readFileSync(path.join(LOCAL_DIR, "runs", `${date}.json`), "utf8"));
  } catch {
    return null;
  }
}
