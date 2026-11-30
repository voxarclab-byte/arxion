import type { Paper } from "./types";

export type ReadingMode = "simple" | "expert";
export type ThemeChoice = "system" | "light" | "dark";

export type Prefs = {
  onboarded: boolean;
  interests: string[];
  mode: ReadingMode;
  explain: boolean;
  theme: ThemeChoice;
  haptics: boolean;
  digestHour: number | null;
  notifications: boolean;
};

export type AlertRule = {
  id: string;
  type: "keyword" | "author" | "category";
  value: string;
};

export const PREF_KEY = "arxion.prefs.v1";
export const ALERT_KEY = "arxion.alerts.v1";
const SEEN_KEY = "arxion.seen.v1";
const BOOT_KEY = "arxion.alerts.bootstrapped";
export const COMPARE_KEY = "arxion.compare";

export const DEFAULT_PREFS: Prefs = {
  onboarded: false,
  interests: [],
  mode: "simple",
  explain: true,
  theme: "system",
  haptics: true,
  digestHour: null,
  notifications: false,
};

export function normalizePrefs(value: unknown): Prefs {
  const raw = (value ?? {}) as Partial<Prefs>;
  const hour = typeof raw.digestHour === "number" && raw.digestHour >= 0 && raw.digestHour <= 23 ? raw.digestHour : null;
  return {
    onboarded: Boolean(raw.onboarded),
    interests: Array.isArray(raw.interests) ? raw.interests.filter((id) => typeof id === "string").slice(0, 12) : [],
    mode: raw.mode === "expert" ? "expert" : "simple",
    explain: raw.explain !== false,
    theme: raw.theme === "light" || raw.theme === "dark" ? raw.theme : "system",
    haptics: raw.haptics !== false,
    digestHour: hour,
    notifications: Boolean(raw.notifications),
  };
}

export function readPrefs(): Prefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return DEFAULT_PREFS;
    return normalizePrefs(JSON.parse(raw));
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writePrefs(prefs: Prefs): void {
  localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  window.dispatchEvent(new Event("arxion-prefs"));
  void caches.open("arxion-prefs").then((cache) =>
    cache.put(
      "/__arxion_prefs",
      new Response(JSON.stringify({ hour: prefs.digestHour, notifications: prefs.notifications }), {
        headers: { "Content-Type": "application/json" },
      }),
    ),
  );
}

export function readAlerts(): AlertRule[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(ALERT_KEY) || "[]") as AlertRule[];
    return Array.isArray(raw) ? raw.filter((rule) => rule && rule.id && rule.value && rule.type) : [];
  } catch {
    return [];
  }
}

export function writeAlerts(alerts: AlertRule[]): void {
  localStorage.setItem(ALERT_KEY, JSON.stringify(alerts));
  window.dispatchEvent(new Event("arxion-alerts"));
}

export function readCompare(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(sessionStorage.getItem(COMPARE_KEY) || "[]") as string[];
    return Array.isArray(raw) ? raw.slice(0, 3) : [];
  } catch {
    return [];
  }
}

export function writeCompare(ids: string[]): void {
  sessionStorage.setItem(COMPARE_KEY, JSON.stringify(ids.slice(0, 3)));
  window.dispatchEvent(new Event("arxion-compare"));
}

export function alertMatches(paper: Paper, rule: AlertRule): boolean {
  const value = rule.value.trim().toLowerCase();
  if (!value) return false;
  if (rule.type === "category") return paper.categories.includes(rule.value) || paper.primaryCategory === rule.value;
  if (rule.type === "author") return paper.authors.some((author) => author.toLowerCase().includes(value));
  const blob = `${paper.title} ${paper.abstract}`.toLowerCase();
  return blob.includes(value);
}

export function scanAlerts(papers: Paper[]): Paper[] {
  const alerts = readAlerts();
  if (!alerts.length || typeof window === "undefined") return [];
  const seen = new Set<string>(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
  const bootstrapped = localStorage.getItem(BOOT_KEY) === "yes";
  const matches = papers.filter((paper) => alerts.some((rule) => alertMatches(paper, rule)));
  const fresh = matches.filter((paper) => !seen.has(paper.id));
  const nextSeen = new Set(seen);
  for (const paper of papers) nextSeen.add(paper.id);
  localStorage.setItem(SEEN_KEY, JSON.stringify([...nextSeen].slice(-500)));
  if (!bootstrapped) {
    localStorage.setItem(BOOT_KEY, "yes");
    return [];
  }
  return fresh;
}

export function applyTheme(theme: ThemeChoice): void {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#12110f" : "#f4f1ea");
}
