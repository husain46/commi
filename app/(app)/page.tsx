import { connection } from "next/server";
import { Suspense } from "react";
import { DeenSection, DeenSkeleton } from "@/components/deen/deen-section";
import {
  ActionSection,
  ActionSkeleton,
  DayScoreSection,
  MeetingsSection,
  NowSection,
} from "@/components/home/action-side";
import {
  CardSkeleton,
  GoalSection,
  GoneColdSection,
  MoneyWaitingSection,
  PipelineSection,
} from "@/components/home/money-side";
import { Stagger, StaggerItem } from "@/components/motion";
import { PageHeader } from "@/components/page-header";
import { todayLabel } from "@/lib/date";
import { greeting } from "@/lib/home";

// Rendered per request so the date + greeting are always right for now (Asia/Kolkata).
async function TodayDate() {
  await connection();
  return <>{todayLabel()}</>;
}

async function Greeting() {
  await connection();
  return <>{greeting()}, Shahid</>;
}

// Command Center: everything in front of your eyes, in the order you act on it.
// Phone: one column, 1 → 8 (+ meetings today right under Now). Laptop: actions on the left, money on the right.
export default function CommandCenterPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <Suspense fallback={<span className="skeleton inline-block h-4 w-40 rounded-full bg-line/70" />}>
            <TodayDate />
          </Suspense>
        }
        title={
          <Suspense fallback={<>Command Center</>}>
            <Greeting />
          </Suspense>
        }
      />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Stagger className="space-y-5">
          <StaggerItem>
            <Suspense fallback={<CardSkeleton rows={2} />}>
              <NowSection />
            </Suspense>
          </StaggerItem>
          {/* Hidden (empty) on days without meetings. */}
          <StaggerItem className="empty:hidden">
            <Suspense fallback={null}>
              <MeetingsSection />
            </Suspense>
          </StaggerItem>
          <StaggerItem>
            <Suspense fallback={<DeenSkeleton />}>
              <DeenSection />
            </Suspense>
          </StaggerItem>
          <StaggerItem>
            <Suspense fallback={<ActionSkeleton />}>
              <ActionSection />
            </Suspense>
          </StaggerItem>
          <StaggerItem>
            <Suspense fallback={<CardSkeleton rows={3} />}>
              <DayScoreSection />
            </Suspense>
          </StaggerItem>
        </Stagger>
        <Stagger className="space-y-5">
          <StaggerItem>
            <Suspense fallback={<CardSkeleton rows={1} />}>
              <GoalSection />
            </Suspense>
          </StaggerItem>
          <StaggerItem>
            <Suspense fallback={<CardSkeleton rows={3} />}>
              <MoneyWaitingSection />
            </Suspense>
          </StaggerItem>
          <StaggerItem>
            <Suspense fallback={<CardSkeleton rows={5} />}>
              <PipelineSection />
            </Suspense>
          </StaggerItem>
          <StaggerItem>
            <Suspense fallback={<CardSkeleton rows={3} />}>
              <GoneColdSection />
            </Suspense>
          </StaggerItem>
        </Stagger>
      </div>
    </>
  );
}
