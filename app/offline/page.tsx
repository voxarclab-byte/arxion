import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";

export const metadata: Metadata = { title: "Offline" };

export default function Page() {
  return (
    <div className="pt-4">
      <h1 className="sr-only">Offline</h1>
      <EmptyState icon={<WifiOff size={26} />} title="The connection dropped" action={<ButtonLink href="/saved">Open saved papers</ButtonLink>}>
        Arxion can still open papers you saved on this device. Fresh arXiv results need the network back.
      </EmptyState>
    </div>
  );
}
