import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarSection, CalendarSkeleton } from "@/components/calendar/calendar-section";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Calendar · DopeOrca Daily" };

export default function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  return (
    <>
      <PageHeader eyebrow="Every day you've had" title="Calendar" />
      <Suspense fallback={<CalendarSkeleton />}>
        <CalendarSection searchParams={searchParams} />
      </Suspense>
    </>
  );
}
