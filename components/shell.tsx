"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  Bell,
  Bookmark,
  BookA,
  BookOpen,
  Building2,
  CalendarRange,
  Info,
  Compass,
  Keyboard,
  Library,
  Menu,
  MessageCircle,
  Scale,
  ScrollText,
  Search,
  Settings,
  Shield,
  Tag,
  SunMedium,
  X,
} from "lucide-react";
import {
  ALERT_KEY,
  COMPARE_KEY,
  DEFAULT_PREFS,
  PREF_KEY,
  applyTheme,
  normalizePrefs,
  readAlerts,
  readCompare,
  writeAlerts,
  writeCompare,
  writePrefs,
  type AlertRule,
  type Prefs,
} from "@/lib/client-store";
import { haptic } from "@/lib/native";

type ShellContextValue = {
  prefs: Prefs;
  ready: boolean;
  updatePrefs: (patch: Partial<Prefs>) => void;
  alerts: AlertRule[];
  setAlerts: (alerts: AlertRule[]) => void;
  compare: string[];
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
  toast: (message: string) => void;
};

const listeners = new Set<() => void>();
function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener("arxion-prefs", onStorage);
  window.addEventListener("arxion-alerts", onStorage);
  window.addEventListener("arxion-compare", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("arxion-prefs", onStorage);
    window.removeEventListener("arxion-alerts", onStorage);
    window.removeEventListener("arxion-compare", onStorage);
  };
}

let memory = "";
function snapshot() {
  memory = [
    localStorage.getItem(PREF_KEY) ?? "",
    localStorage.getItem(ALERT_KEY) ?? "",
    sessionStorage.getItem(COMPARE_KEY) ?? "",
  ].join("\n");
  return memory;
}
function serverSnapshot() {
  return "";
}

const Ctx = createContext<ShellContextValue | null>(null);

export function useShell(): ShellContextValue {
  const value = useContext(Ctx);
  if (!value) throw new Error("useShell must be used inside Shell");
  return value;
}

function Mark() {
  return (
    <svg viewBox="0 0 100 100" className="h-7 w-7" aria-hidden>
      <path d="M18 68c0-18 13-34 32-34s32 16 32 34" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      <circle cx="50" cy="30" r="4.5" fill="#c4a574" />
      <path d="M32 78h36" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

const primary = [
  { href: "/", label: "Today", icon: SunMedium },
  { href: "/feed", label: "Papers", icon: Library },
  { href: "/ask", label: "Ask", icon: MessageCircle },
  { href: "/saved", label: "Saved", icon: Bookmark },
];

const more = [
  { href: "/digest", label: "Daily digest", icon: ScrollText },
  { href: "/week", label: "This week", icon: CalendarRange },
  { href: "/radar", label: "Trend radar", icon: Compass },
  { href: "/claims", label: "Claim tracker", icon: Scale },
  { href: "/problems", label: "Open problems", icon: BookOpen },
  { href: "/labs", label: "Labs and people", icon: Building2 },
  { href: "/alerts", label: "Alerts", icon: Bell },
  { href: "/glossary", label: "Glossary", icon: BookA },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/about", label: "About", icon: Info },
];

export function Shell({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const pathname = usePathname();
  const router = useRouter();
  const ready = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const [morePath, setMorePath] = useState<string | null>(null);
  const moreOpen = morePath === pathname;
  const [helpOpen, setHelpOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const offline = useSyncExternalStore(
    (callback) => {
      window.addEventListener("offline", callback);
      window.addEventListener("online", callback);
      return () => {
        window.removeEventListener("offline", callback);
        window.removeEventListener("online", callback);
      };
    },
    () => !navigator.onLine,
    () => false,
  );
  const [install, setInstall] = useState<BeforeInstallPromptEvent | null>(null);

  const value = useMemo<ShellContextValue>(() => {
    const [prefRaw, alertRaw, compareRaw] = raw ? raw.split("\n") : ["", "", ""];
    let prefs = DEFAULT_PREFS;
    try {
      prefs = prefRaw ? normalizePrefs(JSON.parse(prefRaw)) : DEFAULT_PREFS;
    } catch {
      prefs = DEFAULT_PREFS;
    }
    let alerts: AlertRule[] = [];
    try {
      alerts = alertRaw ? (JSON.parse(alertRaw) as AlertRule[]) : readAlerts();
    } catch {
      alerts = [];
    }
    if (!raw) alerts = [];
    let compare: string[] = [];
    try {
      compare = compareRaw ? (JSON.parse(compareRaw) as string[]) : [];
    } catch {
      compare = [];
    }
    return {
      prefs,
      ready,
      updatePrefs: (patch) => writePrefs({ ...prefs, ...patch }),
      alerts: Array.isArray(alerts) ? alerts : [],
      setAlerts: writeAlerts,
      compare: Array.isArray(compare) ? compare.slice(0, 3) : [],
      toggleCompare: (id) => {
        const current = readCompare();
        const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-3);
        writeCompare(next);
      },
      clearCompare: () => writeCompare([]),
      toast: (text) => {
        setMessage(text);
        window.setTimeout(() => setMessage(null), 2800);
      },
    };
  }, [raw, ready]);

  useLayoutEffect(() => {
    if (!ready) return;
    applyTheme(value.prefs.theme);
  }, [ready, value.prefs.theme]);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstall(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    let prefix = false;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (event.key === "?" && !typing) {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (event.key === "/" && !typing) {
        event.preventDefault();
        router.push("/ask");
        return;
      }
      if (typing) return;
      if (event.key === "e") {
        value.updatePrefs({ mode: value.prefs.mode === "expert" ? "simple" : "expert", explain: value.prefs.mode === "expert" });
        return;
      }
      if (event.key === "g") {
        prefix = true;
        window.setTimeout(() => {
          prefix = false;
        }, 800);
        return;
      }
      if (!prefix) return;
      const go: Record<string, string> = { t: "/", p: "/feed", a: "/ask", s: "/saved", d: "/digest", w: "/week" };
      if (go[event.key]) router.push(go[event.key]);
      prefix = false;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, value]);

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <Ctx.Provider value={value}>
      <div className="min-h-screen md:grid md:grid-cols-[16.5rem_1fr] md:bg-[linear-gradient(to_right,var(--card)_calc(16.5rem-1px),var(--line)_calc(16.5rem-1px),var(--line)_16.5rem,transparent_16.5rem)]">
        <aside className="sticky top-0 hidden h-screen flex-col gap-5 overflow-y-auto px-3 py-6 md:flex">
          <Link href="/" className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-1" aria-label="Arxion home">
            <span className="grid h-11 w-11 flex-none place-items-center brand-tile rounded-[var(--radius-md)] bg-[#1a1714] text-[#f4f1ea] shadow-[var(--shadow-sm)]">
              <Mark />
            </span>
            <span>
              <span className="block font-serif text-[1.65rem] leading-none tracking-[-0.01em]">Arxion</span>
              <span className="mt-1 block text-[0.8125rem] leading-tight text-muted">Research, in plain words</span>
            </span>
          </Link>
          <nav aria-label="Primary" className="flex flex-col gap-1">
            {primary.map((item) => (
              <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} current={active(item.href)} />
            ))}
          </nav>
          <nav aria-label="More" className="flex flex-col gap-1">
            <p className="px-3 pb-1 text-[0.75rem] font-bold uppercase tracking-[0.12em] text-muted">Go deeper</p>
            {more.map((item) => (
              <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} current={active(item.href)} />
            ))}
          </nav>
          <div className="mt-auto space-y-2 border-t border-line pt-4">
            <button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-md)] px-3 text-sm text-soft hover:bg-teal-soft" onClick={() => setHelpOpen(true)}>
              <Keyboard size={18} aria-hidden /> Keyboard shortcuts
            </button>
            <p className="px-3 text-xs leading-snug text-muted">A product of Polarify Consulting Inc.</p>
          </div>
        </aside>
        <div className="min-w-0">
          <header className="sticky top-0 z-30 border-b border-line bg-paper/90 pt-[env(safe-area-inset-top)] backdrop-blur-md md:hidden">
            <div className="flex h-14 items-center justify-between pl-4 pr-2">
              <Link href="/" className="flex min-h-11 items-center gap-2.5 font-serif text-[1.5rem] tracking-[-0.01em]" aria-label="Arxion home">
                <span className="grid h-9 w-9 place-items-center brand-tile rounded-[0.7rem] bg-[#1a1714] text-[#f4f1ea]">
                  <Mark />
                </span>
                Arxion
              </Link>
              <div className="flex items-center">
                <Link href="/saved" className="grid h-11 w-11 place-items-center rounded-full text-soft hover:bg-teal-soft" aria-label="Saved papers">
                  <Bookmark size={20} aria-hidden />
                </Link>
                <Link href="/ask" className="grid h-11 w-11 place-items-center rounded-full text-soft hover:bg-teal-soft" aria-label="Ask or search">
                  <Search size={20} aria-hidden />
                </Link>
              </div>
            </div>
          </header>
          {offline ? (
            <p className="bg-copper-soft px-4 py-2 text-center text-soft" role="status">
              You are offline. Saved papers still open. Fresh arXiv results need a connection.
            </p>
          ) : null}
          {install ? (
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <p>Install Arxion on this device for a full-screen reading app.</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    await install.prompt();
                    setInstall(null);
                  }}
                >
                  Install
                </button>
                <button type="button" className="min-h-11 rounded-full px-3" onClick={() => setInstall(null)} aria-label="Dismiss install">
                  Not now
                </button>
              </div>
            </div>
          ) : null}
          <main id="content" className="mx-auto w-full max-w-3xl px-4 pb-6 pt-6 md:max-w-[52rem] md:px-8 md:py-12">
            {children}
          </main>
          <footer className="mx-auto w-full max-w-3xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-6 text-sm text-muted md:max-w-[52rem] md:px-8 md:pb-10">
            <div className="flex flex-col gap-2 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p>Arxion · © 2026 Polarify Consulting Inc. · Papers from arXiv</p>
              <nav aria-label="Legal" className="-mx-2 flex flex-wrap">
                <Link href="/about" className="inline-flex min-h-11 items-center px-2 font-bold text-link">About</Link>
                <Link href="/privacy" className="inline-flex min-h-11 items-center px-2 font-bold text-link">Privacy</Link>
                <Link href="/terms" className="inline-flex min-h-11 items-center px-2 font-bold text-link">Terms</Link>
                <Link href="/evidence" className="inline-flex min-h-11 items-center px-2 font-bold text-link">Labels</Link>
              </nav>
            </div>
          </footer>
        </div>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Primary">
        <div className="grid grid-cols-5">
          {primary.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active(item.href) ? "page" : undefined}
              className={`group flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.8125rem] font-bold ${active(item.href) ? "text-link" : "text-muted"}`}
              onClick={() => void haptic(value.prefs.haptics)}
            >
              <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${active(item.href) ? "bg-teal-soft" : "group-hover:bg-teal-soft/60"}`}>
                <item.icon size={22} aria-hidden strokeWidth={active(item.href) ? 2.4 : 2} />
              </span>
              {item.label}
            </Link>
          ))}
          <button type="button" className={`group flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.8125rem] font-bold ${more.some((item) => active(item.href)) || moreOpen ? "text-link" : "text-muted"}`} onClick={() => setMorePath(pathname)} aria-haspopup="dialog" aria-expanded={moreOpen}>
            <span className={`grid h-8 w-14 place-items-center rounded-full ${more.some((item) => active(item.href)) || moreOpen ? "bg-teal-soft" : "group-hover:bg-teal-soft/60"}`}>
              <Menu size={22} aria-hidden />
            </span>
            More
          </button>
        </div>
      </nav>
      {value.compare.length > 0 ? (
        <div className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-3 rounded-full border border-line bg-card py-1.5 pl-5 pr-1.5 shadow-[var(--shadow-md)] md:bottom-6 md:left-auto md:right-8 md:w-[28rem]">
          <p className="text-sm font-bold">{value.compare.length} selected to compare</p>
          <div className="flex gap-2">
            <Link href={`/compare?ids=${value.compare.join(",")}`} className="btn btn-primary">
              Compare
            </Link>
            <button type="button" className="min-h-11 px-2 font-bold text-link" onClick={value.clearCompare}>
              Clear
            </button>
          </div>
        </div>
      ) : null}
      {message ? (
        <p className="rise fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#1a1714] px-5 py-2.5 font-bold text-[#f4f1ea] shadow-[var(--shadow-md)] md:bottom-8" role="status">
          {message}
        </p>
      ) : null}
      {moreOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button type="button" className="absolute inset-0 bg-[#1a1714]/40" aria-label="Close menu" onClick={() => setMorePath(null)} />
          <div role="dialog" aria-modal="true" aria-labelledby="more-title" className="rise absolute inset-x-0 bottom-0 max-h-[85vh] overflow-auto rounded-t-[var(--radius-xl)] bg-card px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2 shadow-[var(--shadow-md)]">
            <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-line" aria-hidden />
            <div className="mb-3 flex items-center justify-between">
              <h2 id="more-title" className="card-title px-2">More</h2>
              <button type="button" className="grid h-11 w-11 place-items-center rounded-full" onClick={() => setMorePath(null)} aria-label="Close">
                <X />
              </button>
            </div>
            <div className="grid gap-1">
              {more.map((item) => (
                <Link key={item.href} href={item.href} aria-current={active(item.href) ? "page" : undefined} className={`flex min-h-12 items-center gap-3 rounded-[var(--radius-md)] px-3 text-[1.0625rem] font-bold ${active(item.href) ? "bg-teal-soft text-link" : "text-ink hover:bg-teal-soft"}`}>
                  <item.icon size={20} aria-hidden className={active(item.href) ? "" : "text-muted"} /> {item.label}
                </Link>
              ))}
              <div className="my-2 h-px bg-line" aria-hidden />
              <Link href="/evidence" className="flex min-h-12 items-center gap-3 rounded-[var(--radius-md)] px-3 text-[1.0625rem] hover:bg-teal-soft"><Tag size={20} aria-hidden className="text-muted" /> How to read the labels</Link>
              <Link href="/privacy" className="flex min-h-12 items-center gap-3 rounded-[var(--radius-md)] px-3 text-[1.0625rem] hover:bg-teal-soft"><Shield size={20} aria-hidden className="text-muted" /> Privacy</Link>
              <p className="px-3 pt-3 text-sm text-muted">Arxion · © 2026 Polarify Consulting Inc.</p>
            </div>
          </div>
        </div>
      ) : null}
      {helpOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <button type="button" className="absolute inset-0 bg-[#1a1714]/40" aria-label="Close shortcuts" onClick={() => setHelpOpen(false)} />
          <div role="dialog" aria-modal="true" aria-labelledby="help-title" className="relative m-4 w-full max-w-lg rounded-3xl bg-card p-6">
            <h2 id="help-title" className="section-title">Keyboard</h2>
            <ul className="mt-4 space-y-2 text-soft">
              <li><kbd>/</kbd> Ask or search</li>
              <li><kbd>e</kbd> Switch simple and expert</li>
              <li><kbd>g</kbd> then <kbd>t</kbd> today, <kbd>p</kbd> papers, <kbd>a</kbd> ask, <kbd>s</kbd> saved, <kbd>d</kbd> digest, <kbd>w</kbd> week</li>
              <li><kbd>?</kbd> This list</li>
            </ul>
            <button type="button" className="btn btn-primary mt-5" onClick={() => setHelpOpen(false)}>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </Ctx.Provider>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  current,
}: {
  href: string;
  label: string;
  icon: typeof Library;
  current: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`relative flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] px-3 font-bold transition-colors ${current ? "bg-teal-soft text-link" : "text-soft hover:bg-paper hover:text-ink"}`}
    >
      {current ? <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-link" aria-hidden /> : null}
      <Icon size={18} aria-hidden className={current ? "" : "text-muted"} />
      {label}
    </Link>
  );
}

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void> };
