import { connection } from "next/server";
import { Suspense } from "react";
import { DeenSection, DeenSkeleton } from "@/components/deen/deen-section";
import { WorkSection, WorkSkeleton } from "@/components/work/work-section";
import { Stagger, StaggerItem } from "@/components/motion";
import { PageHeader } from "@/components/page-header";
import { todayLabel } from "@/lib/date";

// Rendered per request so the date is always today's (Asia/Kolkata).
async function TodayDate() {
  await connection();
  return <>{todayLabel()}</>;
}

export default function TodayPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <Suspense fallback={<span className="inline-block h-4 w-40 rounded-full bg-line/70" />}>
            <TodayDate />
          </Suspense>
        }
        title="Today"
      />
      <Stagger className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
        <StaggerItem>
          <Suspense fallback={<DeenSkeleton />}>
            <DeenSection />
          </Suspense>
        </StaggerItem>
        <StaggerItem>
          <Suspense fallback={<WorkSkeleton />}>
            <WorkSection />
          </Suspense>
        </StaggerItem>
      </Stagger>
    </>
  );
}
