import type { Metadata } from "next";
import { Suspense } from "react";
import { MeetingsSection, MeetingsSkeleton } from "@/components/meetings/meetings-section";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Meetings · DopeOrca Daily" };

export default function MeetingsPage() {
  return (
    <>
      <PageHeader eyebrow="IST + client time · outcome after each call" title="Meetings" />
      <Suspense fallback={<MeetingsSkeleton />}>
        <MeetingsSection />
      </Suspense>
    </>
  );
}
