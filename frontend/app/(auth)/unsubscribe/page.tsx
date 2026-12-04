import type { Metadata } from "next";
import { Suspense } from "react";
import { UnsubscribeCard } from "@/components/auth/unsubscribe-card";

export const metadata: Metadata = { title: "Unsubscribe" };

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<p className="text-ink">Loading…</p>}>
      <UnsubscribeCard />
    </Suspense>
  );
}
