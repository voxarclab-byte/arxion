import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { COPYRIGHT_LINE, PUBLISHER, PUBLISHER_CEO, PUBLISHER_COUNTRY } from "@/lib/legal";

export const metadata: Metadata = { title: "About" };

export default function Page() {
  return (
    <div className="space-y-5 text-[1.05rem]">
      <PageHeader
        kicker="About"
        title="Arxion by Polarify"
        lede="Arxion is a product of Polarify Consulting Inc., a company in Canada."
      />
      <p className="text-soft">
        Polarify Consulting Inc. publishes Arxion. {PUBLISHER_CEO} is the chief executive officer. The company is based in {PUBLISHER_COUNTRY}.
      </p>
      <p className="text-soft">
        Arxion reads new papers from arXiv and keeps the authors’ words attached to the source. It does not invent papers, scores, or talent news. When a result has not been judged, the label stays Not assessed.
      </p>
      <p className="text-soft">{COPYRIGHT_LINE}</p>
      <p className="text-soft">
        <Link href="/privacy" className="font-bold text-link">Privacy</Link>
        {" · "}
        <Link href="/terms" className="font-bold text-link">Terms</Link>
      </p>
      <p className="text-sm text-muted">{PUBLISHER}</p>
    </div>
  );
}
