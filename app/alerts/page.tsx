import type { Metadata } from "next";
import { AlertsView } from "@/components/library-views";

export const metadata: Metadata = { title: "Alerts" };

export default function Page() {
  return <AlertsView />;
}
