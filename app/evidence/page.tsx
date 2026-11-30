import type { Metadata } from "next";
import { EVIDENCE_HELP, EVIDENCE_LABEL, type EvidenceStatus } from "@/lib/types";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Evidence labels" };

const order: EvidenceStatus[] = ["established", "promising", "preliminary", "speculative", "unassessed"];

export default function Page() {
  return (
    <div>
      <PageHeader
        kicker="How to read a label"
        title="Proven is a strong word. Arxion uses it rarely."
        lede="A label is a reading aid. It is not peer review, and an AI label is marked as one. When Arxion has not judged a paper, the label is Not assessed."
      />
      <div className="space-y-5">
        {order.map((status) => (
          <section key={status} id={status} className="rounded-3xl border border-line bg-card p-5">
            <h2 className="font-serif text-3xl">{EVIDENCE_LABEL[status]}</h2>
            <p className="mt-2 text-soft">{EVIDENCE_HELP[status]}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
