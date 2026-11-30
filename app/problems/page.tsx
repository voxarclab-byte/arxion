import type { Metadata } from "next";
import { ProblemsView } from "@/components/intel-views";

export const metadata: Metadata = { title: "Open problems" };

export default function Page() {
  return <ProblemsView />;
}
