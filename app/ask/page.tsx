import type { Metadata } from "next";
import { Suspense } from "react";
import { AskView } from "@/components/ask-view";

export const metadata: Metadata = { title: "Ask" };

export default function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<p>Opening Ask.</p>}>
      <AskData searchParams={searchParams} />
    </Suspense>
  );
}

async function AskData({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <AskView initialQuestion={q ?? ""} />;
}
