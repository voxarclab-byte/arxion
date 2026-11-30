import { cacheLife } from "next/cache";
import { listDigestDates, readDigest } from "./store";
import type { DailyDigest } from "./types";

export async function latestDigest(): Promise<DailyDigest | null> {
  "use cache";
  cacheLife("minutes");
  const [date] = await listDigestDates(1);
  return date ? readDigest(date) : null;
}

export async function digestFor(date: string): Promise<DailyDigest | null> {
  "use cache";
  cacheLife("hours");
  return readDigest(date);
}

export async function digestDates(): Promise<string[]> {
  "use cache";
  cacheLife("minutes");
  return listDigestDates(120);
}
