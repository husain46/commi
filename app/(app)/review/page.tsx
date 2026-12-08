import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { ReviewSection, ReviewSkeleton } from "@/components/review/review-section";

export const metadata: Metadata = { title: "Weekly review · DopeOrca Daily" };

export default function ReviewPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  return (
    <>
      <PageHeader eyebrow="This week vs last week" title="Weekly review" />
      <Suspense fallback={<ReviewSkeleton />}>
        <ReviewSection searchParams={searchParams} />
      </Suspense>
    </>
  );
}
