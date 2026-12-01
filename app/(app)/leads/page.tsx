import type { Metadata } from "next";
import { Suspense } from "react";
import { LeadsSection, LeadsSkeleton } from "@/components/leads/leads-section";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Leads · DopeOrca Daily" };

export default function LeadsPage() {
  return (
    <>
      <PageHeader eyebrow="Dental clinics · India + US" title="Leads" />
      <Suspense fallback={<LeadsSkeleton />}>
        <LeadsSection />
      </Suspense>
    </>
  );
}
