import type { Metadata } from "next";
import { Suspense } from "react";
import { MoneySection, MoneySkeleton } from "@/components/money/money-section";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Money · DopeOrca Daily" };

export default function MoneyPage() {
  return (
    <>
      <PageHeader eyebrow="Income · goal · payments" title="Money" />
      <Suspense fallback={<MoneySkeleton />}>
        <MoneySection />
      </Suspense>
    </>
  );
}
