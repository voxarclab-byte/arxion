import type { Metadata } from "next";
import { ClaimsView } from "@/components/intel-views";

export const metadata: Metadata = { title: "Claim tracker" };

export default function Page() {
  return <ClaimsView />;
}
