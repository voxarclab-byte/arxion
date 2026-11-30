import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { COPYRIGHT_LINE, PUBLISHER, PUBLISHER_COUNTRY } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms" };

export default function Page() {
  return (
    <div className="space-y-5 text-[1.05rem]">
      <PageHeader
        kicker="Terms"
        title="How to use Arxion"
        lede={`These terms are between you and ${PUBLISHER}, a company in ${PUBLISHER_COUNTRY}. Arxion is a reading tool for public research papers. It is not a journal, a lab, or a source of record.`}
      />
      <p className="text-soft">Papers belong to their authors and to arXiv. Arxion shows titles, abstracts, and links that those sources already publish. Open the PDF before you rely on a result.</p>
      <p className="text-soft">Labels such as Proven, Promising, Early, and Speculative are reading aids. An AI reading is labeled as one. “Not assessed” means Arxion has not made a judgment. None of these are peer review.</p>
      <p className="text-soft">Do not use Arxion as the only basis for a medical, legal, financial, or safety decision. Counts of papers are counts of attention, not proof.</p>
      <p className="text-soft">The service is provided as available by {PUBLISHER}. arXiv, OpenAlex, Semantic Scholar, or a model provider can be slow or wrong, and Arxion will show an error rather than fill the gap.</p>
      <p className="text-sm text-muted">{COPYRIGHT_LINE}</p>
    </div>
  );
}
