const hits = new Map<string, { n: number; t: number }>();

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (forwarded || "local").split(",")[0]?.trim() || "local";
}

export function tooMany(ip: string, limit = 30): boolean {
  const now = Date.now();
  const row = hits.get(ip);
  if (!row || now - row.t > 60 * 60 * 1000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  row.n += 1;
  return row.n > limit;
}
