import type { Metadata } from "next";
import { Suspense } from "react";
import { CompareView } from "@/components/library-views";

export const metadata: Metadata = { title: "Compare" };

export default function Page({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  return (
    <Suspense fallback={<p>Loading the comparison.</p>}>
      <CompareData searchParams={searchParams} />
    </Suspense>
  );
}

async function CompareData({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const { ids } = await searchParams;
  return <CompareView ids={(ids ?? "").split(",").map((id) => id.trim()).filter(Boolean)} />;
}
