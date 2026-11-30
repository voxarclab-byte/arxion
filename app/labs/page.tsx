import type { Metadata } from "next";
import { LabsView } from "@/components/intel-views";

export const metadata: Metadata = { title: "Labs and people" };

export default function Page() {
  return <LabsView />;
}
