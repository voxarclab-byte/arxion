import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Offline" };

export default function Page() {
  return (
    <div>
      <PageHeader
        kicker="Offline"
        title="The connection dropped"
        lede="Arxion can still open papers you saved on this device. Fresh arXiv results need the network back."
      />
      <Link href="/saved" className="inline-flex min-h-12 items-center rounded-full bg-teal px-5 font-bold text-white">
        Open saved papers
      </Link>
    </div>
  );
}
