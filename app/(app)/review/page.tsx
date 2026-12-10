import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { ReviewSection, ReviewSkeleton, type ReviewQuery } from "@/components/review/review-section";

export const metadata: Metadata = { title: "Review · DopeOrca Daily" };

export default function ReviewPage({ searchParams }: { searchParams: Promise<ReviewQuery> }) {
  return (
    <>
      <div className="print:hidden">
        <PageHeader eyebrow="Day · Week · Month · any range" title="Review" />
      </div>
      <Suspense fallback={<ReviewSkeleton />}>
        <ReviewSection searchParams={searchParams} />
      </Suspense>
    </>
  );
}
