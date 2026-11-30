export const TZ = "America/Toronto";

/** Toronto calendar date (YYYY-MM-DD) for an instant. */
export function torontoDate(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(at);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Minutes east of UTC for Toronto at an instant (e.g. -300 in winter). */
function offsetMinutes(at: Date): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "shortOffset" })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value ?? "GMT-5";
  const match = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!match) return -300;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0));
}

/** The UTC instant for a Toronto wall-clock time on a date. */
export function torontoToUtc(date: string, hour: number, minute = 0): Date {
  const [y, m, d] = date.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hour, minute));
  const first = new Date(guess.getTime() - offsetMinutes(guess) * 60_000);
  // Re-check once in case the guess straddled a DST change.
  return new Date(guess.getTime() - offsetMinutes(first) * 60_000);
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d + days));
  return at.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, for a calendar date. */
export function weekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isWeekday(date: string): boolean {
  const day = weekday(date);
  return day >= 1 && day <= 5;
}

export function longDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric", year: "numeric" }).format(
    new Date(Date.UTC(y, m - 1, d, 12)),
  );
}

function shortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(
    new Date(Date.UTC(y, m - 1, d, 12)),
  );
}

/** The weekday digest before this one (Mon → Fri). */
export function previousWeekday(date: string): string {
  let prev = addDays(date, -1);
  while (!isWeekday(prev)) prev = addDays(prev, -1);
  return prev;
}

/**
 * arXiv's submission cutoff is 14:00 US Eastern. A morning digest covers the most recent
 * listing: Mon = Thu→Fri submissions (Sunday-night listing); Tue = Fri→Mon; Wed–Fri = previous day.
 * With `catchUp` (the previous weekday has no stored digest) the window also takes in that
 * day's listing, so nothing falls between digests. It never reaches back more than one listing.
 */
export function listingWindow(date: string, catchUp = false): { from: Date; to: Date; label: string; labsFrom: Date; catchUp: boolean } {
  const day = weekday(date);
  const endDay = day === 1 ? addDays(date, -3) : addDays(date, -1);
  let startDay = day === 1 ? addDays(date, -4) : day === 2 ? addDays(date, -4) : addDays(date, -2);
  let labsDay = day === 1 ? addDays(date, -3) : addDays(date, -1);
  if (catchUp) {
    const prev = previousWeekday(date);
    const prevDay = weekday(prev);
    startDay = prevDay === 1 ? addDays(prev, -4) : prevDay === 2 ? addDays(prev, -4) : addDays(prev, -2);
    labsDay = prevDay === 1 ? addDays(prev, -3) : addDays(prev, -1);
  }
  return {
    from: torontoToUtc(startDay, 14),
    to: torontoToUtc(endDay, 14),
    label: `${shortDate(startDay)} 2 PM → ${shortDate(endDay)} 2 PM ET`,
    labsFrom: torontoToUtc(labsDay, 6),
    catchUp,
  };
}

export function arxivStamp(at: Date): string {
  return at.toISOString().slice(0, 16).replace(/[-T:]/g, "");
}
