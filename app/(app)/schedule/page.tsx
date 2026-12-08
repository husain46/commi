import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { ScheduleSection, ScheduleSkeleton } from "@/components/schedule/schedule-section";

export const metadata: Metadata = { title: "Schedule · DopeOrca Daily" };

export default function SchedulePage() {
  return (
    <>
      <PageHeader eyebrow="Time blocks · tasks · Day Score" title="Schedule" />
      <Suspense fallback={<ScheduleSkeleton />}>
        <ScheduleSection />
      </Suspense>
    </>
  );
}
