import type { Metadata } from "next";
import Link from "next/link";
import { BookmarkCheck, Newspaper, ShieldCheck, Sparkles } from "lucide-react";
import { WatchHow } from "@/components/cards";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Start here" };

const steps = [
  {
    icon: Newspaper,
    title: "See what is new",
    body: "Today shows the newest AI papers from arXiv, the free public library researchers post to first.",
  },
  {
    icon: Sparkles,
    title: "Read it in plain words",
    body: "Hard words are dotted. Tap one for a short definition. Technical detail is one tap away for experts.",
  },
  {
    icon: ShieldCheck,
    title: "Know how sure it is",
    body: "Every paper keeps a label and a link to the source. If something has not been checked, Arxion says “Not assessed”.",
  },
  {
    icon: BookmarkCheck,
    title: "Keep what matters",
    body: "Save papers to this device. They open later, even offline. No account needed.",
  },
];

export default function Page() {
  return (
    <div>
      <PageHeader
        kicker="Start here"
        title="A calm way to see new AI research"
        lede="Arxion reads the public arXiv feed and keeps the authors’ words attached. It will not fill the gaps with invented papers."
      />
      <ol className="grid gap-3 sm:grid-cols-2">
        {steps.map((step, index) => (
          <li key={step.title} className="surface flex gap-4 p-4 md:p-5">
            <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-teal-soft text-link" aria-hidden>
              <step.icon size={22} />
            </span>
            <div>
              <p className="text-sm font-bold text-muted">Step {index + 1}</p>
              <h2 className="card-title text-[1.25rem]">{step.title}</h2>
              <p className="mt-1 text-soft">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/" className="btn btn-primary btn-lg">See today</Link>
        <Link href="/settings" className="btn btn-secondary btn-lg">Choose interests</Link>
      </div>
      <WatchHow />
    </div>
  );
}
