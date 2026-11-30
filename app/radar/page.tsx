import type { Metadata } from "next";
import { RadarView } from "@/components/intel-views";

export const metadata: Metadata = { title: "Trend radar" };

export default function Page() {
  return <RadarView />;
}
