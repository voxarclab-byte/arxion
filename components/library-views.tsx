"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { GLOSSARY } from "@/lib/glossary";
import { clearPapers, listPapers, removePaper, type SavedPaper } from "@/lib/idb";
import { cancelDigest, scheduleDigest } from "@/lib/native";
import { INTERESTS } from "@/lib/domains";
import { CATEGORIES } from "@/lib/domains";
import type { Paper } from "@/lib/types";
import { formatWhen } from "@/lib/text";
import { useShell } from "./shell";
import { Button, PageHeader, StatusNote } from "./ui";

const savedListeners = new Set<() => void>();
let savedCache: SavedPaper[] | null = null;
let savedError: string | null = null;
let savedLoad: Promise<void> | null = null;

function notifySaved() {
  for (const listener of savedListeners) listener();
}

function loadSaved() {
  if (savedLoad || typeof indexedDB === "undefined") return;
  savedLoad = listPapers()
    .then((rows) => {
      savedCache = rows;
      savedError = null;
      notifySaved();
    })
    .catch(() => {
      savedCache = [];
      savedError = "Saved papers could not be opened on this device.";
      notifySaved();
    });
}

async function reloadSaved() {
  savedLoad = null;
  loadSaved();
  await savedLoad;
}

function useSavedPapers() {
  const rows = useSyncExternalStore(
    (callback) => {
      savedListeners.add(callback);
      loadSaved();
      return () => savedListeners.delete(callback);
    },
    () => savedCache,
    () => null,
  );
  const error = useSyncExternalStore(
    (callback) => {
      savedListeners.add(callback);
      return () => savedListeners.delete(callback);
    },
    () => savedError,
    () => null,
  );
  return { rows, error };
}

export function SavedView() {
  const { toast, toggleCompare, compare } = useShell();
  const { rows, error } = useSavedPapers();

  return (
    <div>
      <PageHeader kicker="Saved" title="Reading list on this device" lede="Saved papers stay in this browser or app, including when you are offline. They are not uploaded to an account." />
      {error ? <StatusNote>{error}</StatusNote> : null}
      {rows === null ? <StatusNote>Opening your saved papers.</StatusNote> : null}
      {rows && rows.length === 0 ? (
        <StatusNote>Nothing saved yet. Open a paper and choose Save. It will be here later, even without a connection.</StatusNote>
      ) : null}
      <ul className="mt-6 space-y-3">
        {(rows ?? []).map((paper) => (
          <li key={paper.id} className="rounded-3xl border border-line bg-card p-4">
            <Link href={`/paper/${paper.id}`} className="font-serif text-2xl">{paper.title}</Link>
            <p className="mt-1 text-sm text-muted">Saved {formatWhen(paper.savedAt)} · {paper.authors.slice(0, 2).join(", ")}</p>
            <p className="mt-3 line-clamp-3 text-soft">{paper.abstract}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="min-h-11 rounded-full border border-line px-3 font-bold" onClick={() => toggleCompare(paper.id)}>
                {compare.includes(paper.id) ? "Selected" : "Compare"}
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full px-3 font-bold text-link"
                onClick={async () => {
                  await removePaper(paper.id);
                  toast("Removed from this device");
                  await reloadSaved();
                }}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AlertsView() {
  const { alerts, setAlerts, toast } = useShell();
  const [type, setType] = useState<"keyword" | "author" | "category">("keyword");
  const [value, setValue] = useState("");

  return (
    <div>
      <PageHeader kicker="Alerts" title="Tell me when this shows up" lede="Arxion checks these when you open Today or Papers. A notification fires only if you allowed it, and only for papers that were not already in the feed the first time alerts ran." />
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = value.trim();
          if (!trimmed) return;
          setAlerts([...alerts, { id: crypto.randomUUID(), type, value: trimmed }]);
          setValue("");
          toast("Alert saved on this device");
        }}
      >
        <label className="font-bold" htmlFor="alert-type">Kind</label>
        <select id="alert-type" value={type} onChange={(event) => setType(event.target.value as typeof type)} className="min-h-12 rounded-2xl border border-line bg-card px-3">
          <option value="keyword">Keyword</option>
          <option value="author">Author</option>
          <option value="category">Category</option>
        </select>
        {type === "category" ? (
          <select aria-label="Category" value={value} onChange={(event) => setValue(event.target.value)} className="min-h-12 rounded-2xl border border-line bg-card px-3">
            <option value="">Choose a field</option>
            {CATEGORIES.map((category) => (
              <option key={category.id} value={category.id}>{category.plain} ({category.id})</option>
            ))}
          </select>
        ) : (
          <input aria-label={type === "author" ? "Author" : "Keyword"} value={value} onChange={(event) => setValue(event.target.value)} className="min-h-12 rounded-2xl border border-line bg-card px-4" placeholder={type === "author" ? "Author name" : "Word or phrase"} />
        )}
        <Button type="submit">Add alert</Button>
      </form>
      <ul className="mt-6 space-y-2">
        {alerts.length === 0 ? <li className="text-soft">No alerts yet.</li> : null}
        {alerts.map((rule) => (
          <li key={rule.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3">
            <span><span className="font-bold capitalize">{rule.type}.</span> {rule.value}</span>
            <button type="button" className="min-h-11 font-bold text-link" onClick={() => setAlerts(alerts.filter((item) => item.id !== rule.id))}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SettingsView() {
  const { prefs, updatePrefs, toast, setAlerts } = useShell();
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function reminder(enabled: boolean) {
    if (!enabled || prefs.digestHour === null) {
      await cancelDigest();
      updatePrefs({ notifications: false });
      setNote("The reminder is off.");
      return;
    }
    const result = await scheduleDigest(prefs.digestHour);
    if (result === "denied") setNote("Notifications were blocked. You can allow them in the browser or phone settings.");
    else if (result === "unsupported") setNote("This browser cannot schedule a reminder. The installed phone app can.");
    else if (result === "scheduled") {
      updatePrefs({ notifications: true });
      setNote("The phone will remind you at that hour, even when Arxion is closed.");
    } else {
      updatePrefs({ notifications: true });
      setNote("In a browser, the reminder can fire while Arxion is open, or from an installed PWA if the browser allows background sync. The iOS and Android apps schedule it on the device.");
    }
  }

  return (
    <div>
      <PageHeader kicker="Settings" title="This device" lede="Arxion does not create an account in this version. Interests, alerts, and saved papers stay here." />
      <fieldset className="space-y-3">
        <legend className="font-bold">Appearance</legend>
        {(["system", "light", "dark"] as const).map((theme) => (
          <label key={theme} className="flex min-h-11 items-center gap-3">
            <input type="radio" name="theme" checked={prefs.theme === theme} onChange={() => updatePrefs({ theme })} />
            <span className="capitalize">{theme}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="mt-6 space-y-3">
        <legend className="font-bold">Reading</legend>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={prefs.mode === "expert"} onChange={(event) => updatePrefs({ mode: event.target.checked ? "expert" : "simple", explain: !event.target.checked })} />
          Expert mode
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={prefs.explain} onChange={(event) => updatePrefs({ explain: event.target.checked })} />
          Explain simply, with glossary
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={prefs.haptics} onChange={(event) => updatePrefs({ haptics: event.target.checked })} />
          Light haptic tap when saving
        </label>
      </fieldset>
      <section className="mt-6">
        <h2 className="font-bold">Interests</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {INTERESTS.map((interest) => {
            const on = prefs.interests.includes(interest.id);
            return (
              <button
                key={interest.id}
                type="button"
                aria-pressed={on}
                className={`min-h-11 rounded-full px-3 font-bold ${on ? "bg-teal text-white" : "border border-line"}`}
                onClick={() =>
                  updatePrefs({
                    interests: on ? prefs.interests.filter((id) => id !== interest.id) : [...prefs.interests, interest.id],
                    onboarded: true,
                  })
                }
              >
                {interest.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-muted">None selected means the whole tracked set.</p>
      </section>
      <section className="mt-6">
        <h2 className="font-bold">Daily reminder</h2>
        <label className="mt-2 block" htmlFor="digest-hour">Hour</label>
        <input
          id="digest-hour"
          type="time"
          className="mt-2 min-h-12 rounded-2xl border border-line bg-card px-3"
          value={`${String(prefs.digestHour ?? 8).padStart(2, "0")}:00`}
          onChange={(event) => updatePrefs({ digestHour: Number(event.target.value.slice(0, 2)) })}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => void reminder(true)}>Turn reminder on</Button>
          <Button variant="quiet" onClick={() => void reminder(false)}>Turn reminder off</Button>
        </div>
        {note ? <div className="mt-3"><StatusNote>{note}</StatusNote></div> : null}
      </section>
      <section className="mt-8 rounded-3xl border border-line p-5">
        <h2 className="font-serif text-2xl">Delete data on this device</h2>
        <p className="mt-2 text-soft">This clears interests, alerts, the reading list, and cached pages in this app. It does not delete anything at arXiv, OpenAlex, or a model provider. There is no account to delete.</p>
        {!confirm ? (
          <Button variant="quiet" className="mt-4" onClick={() => setConfirm(true)}>Delete everything on this device</Button>
        ) : (
          <Button
            className="mt-4"
            onClick={async () => {
              localStorage.clear();
              sessionStorage.clear();
              await clearPapers().catch(() => undefined);
              savedCache = [];
              notifySaved();
              const keys = await caches.keys();
              await Promise.all(keys.map((key) => caches.delete(key)));
              await cancelDigest();
              setAlerts([]);
              updatePrefs({ onboarded: false, interests: [], notifications: false, digestHour: null });
              toast("Data on this device was deleted");
              setConfirm(false);
            }}
          >
            Yes, delete it
          </Button>
        )}
      </section>
      <p className="mt-6 text-soft">
        <Link href="/about" className="font-bold text-link">About</Link>
        {" · "}
        <Link href="/privacy" className="font-bold text-link">Privacy</Link>
        {" · "}
        <Link href="/terms" className="font-bold text-link">Terms</Link>
        {" · "}
        <Link href="/evidence" className="font-bold text-link">Evidence labels</Link>
      </p>
    </div>
  );
}

export function GlossaryView() {
  const [q, setQ] = useState("");
  const terms = useMemo(
    () => GLOSSARY.filter((entry) => entry.term.toLowerCase().includes(q.toLowerCase()) || entry.plain.toLowerCase().includes(q.toLowerCase())),
    [q],
  );
  return (
    <div>
      <PageHeader kicker="Glossary" title="Plain words for the hard ones" lede="These definitions are Arxion’s. They are orientation, not a textbook and not a claim about any single paper." />
      <label className="font-bold" htmlFor="glossary-q">Find a word</label>
      <input id="glossary-q" value={q} onChange={(event) => setQ(event.target.value)} className="mt-2 min-h-12 w-full rounded-2xl border border-line bg-card px-4" />
      <dl className="mt-6 space-y-5">
        {terms.map((entry) => (
          <div key={entry.id} id={`term-${entry.id}`}>
            <dt className="font-serif text-2xl">{entry.term}</dt>
            <dd className="mt-1 text-soft">{entry.plain}</dd>
          </div>
        ))}
        {terms.length === 0 ? <p>No glossary entry matches that.</p> : null}
      </dl>
    </div>
  );
}

export function CompareView({ ids }: { ids: string[] }) {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all(
      ids.slice(0, 3).map(async (id) => {
        const response = await fetch(`/api/paper/${id}`);
        const data = (await response.json()) as { paper: Paper | null };
        return data.paper;
      }),
    )
      .then((rows) => {
        if (live) setPapers(rows.filter((paper): paper is Paper => Boolean(paper)));
      })
      .catch(() => {
        if (live) setError("One or more papers could not be loaded.");
      });
    return () => {
      live = false;
    };
  }, [ids]);

  return (
    <div>
      <PageHeader kicker="Compare" title="Side by side" lede="Facts from the arXiv records. Arxion does not write a winner." />
      {error ? <StatusNote>{error}</StatusNote> : null}
      {ids.length < 2 ? <StatusNote>Choose two or three papers from the feed, then come back.</StatusNote> : null}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {papers.map((paper) => (
          <article key={paper.id} className="rounded-3xl border border-line bg-card p-4">
            <h2 className="font-serif text-2xl"><Link href={`/paper/${paper.id}`}>{paper.title}</Link></h2>
            <p className="mt-2 text-sm text-muted">{formatWhen(paper.published)} · {paper.primaryCategory}</p>
            <p className="mt-2 text-soft">{paper.authors.join(", ")}</p>
            <p className="mt-3">{paper.abstract.slice(0, 500)}{paper.abstract.length > 500 ? "…" : ""}</p>
            <p className="mt-3"><a className="font-bold text-link" href={paper.absUrl}>Source</a></p>
          </article>
        ))}
      </div>
    </div>
  );
}
