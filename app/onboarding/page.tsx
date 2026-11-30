import type { Metadata } from "next";
import Link from "next/link";
import { WatchHow } from "@/components/cards";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Start here" };

export default function Page() {
  return (
    <div>
      <PageHeader
        kicker="Start here"
        title="A calm way to see new AI research"
        lede="Arxion reads the public arXiv feed and keeps the authors’ words attached. It will not fill the gaps with invented papers."
      />
      <WatchHow />
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-12 items-center rounded-full bg-teal px-5 font-bold text-white">See today</Link>
        <Link href="/settings" className="inline-flex min-h-12 items-center rounded-full border border-line px-5 font-bold">Choose interests</Link>
      </div>
    </div>
  );
}
