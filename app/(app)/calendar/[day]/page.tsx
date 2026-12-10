import type { Metadata } from "next";
import { Suspense } from "react";
import { DaySection } from "@/components/calendar/day-section";
import { DaySkeleton } from "@/components/calendar/day-view";

export const metadata: Metadata = { title: "Day · DopeOrca Daily" };

// Any past day can be opened → the route waits for its data (the app shell reads the URL).
export const instant = false;

export default function DayPage({ params }: { params: Promise<{ day: string }> }) {
  return (
    <Suspense fallback={<DaySkeleton />}>
      <DaySection params={params} />
    </Suspense>
  );
}
