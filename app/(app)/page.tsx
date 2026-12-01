import { connection } from "next/server";
import { Suspense } from "react";
import { DeenSection, DeenSkeleton } from "@/components/deen/deen-section";
import { Stagger, StaggerItem } from "@/components/motion";
import { EmptyCard, PageHeader } from "@/components/page-header";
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
      <Stagger className="grid gap-5 items-start md:grid-cols-2">
        <StaggerItem>
          <Suspense fallback={<DeenSkeleton />}>
            <DeenSection />
          </Suspense>
        </StaggerItem>
        <StaggerItem>
          <EmptyCard title="Work" note="Targets, follow-ups and tasks — coming in step 3." />
        </StaggerItem>
      </Stagger>
    </>
  );
}
