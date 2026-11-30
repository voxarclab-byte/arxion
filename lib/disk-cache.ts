import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const DIR = process.env.ARXION_CACHE_DIR || path.join(process.cwd(), ".data", "cache");

function fileFor(key: string): string {
  const name = createHash("sha256").update(key).digest("hex");
  return path.join(DIR, `${name}.json`);
}

export function readCache<T>(key: string, maxAgeMs: number): T | null {
  try {
    const file = fileFor(key);
    const age = Date.now() - statSync(file).mtimeMs;
    if (age > maxAgeMs) return null;
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return null;
  }
}

export function readCacheAny<T>(key: string): T | null {
  try {
    return JSON.parse(readFileSync(fileFor(key), "utf8")) as T;
  } catch {
    return null;
  }
}

export function writeCache(key: string, value: unknown): void {
  try {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(fileFor(key), JSON.stringify(value));
  } catch {
    // Cache is a convenience. A full disk should not break the page.
  }
}
