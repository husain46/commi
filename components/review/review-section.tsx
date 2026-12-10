import { connection } from "next/server";
import { todayISO } from "@/lib/date";
import { loadRates } from "@/lib/fx";
import { periodStats, periodView } from "@/lib/review";
import { loadReviewRows } from "@/lib/review-data";
import { createClient } from "@/lib/supabase/server";
import { ReviewBoard } from "./review-board";

export type ReviewQuery = { period?: string; date?: string; from?: string; to?: string; week?: string };

// Server part of /review: any period (Day / Week / Month / Custom) vs the one before it.
export async function ReviewSection({ searchParams }: { searchParams: Promise<ReviewQuery> }) {
  await connection();
  const q = await searchParams;
  const today = todayISO();
  const view = periodView(q, today);

  const supabase = await createClient();
  const claims = await supabase.auth.getClaims();
  const userId = claims.data?.claims.sub ?? "";

  const [{ rows, winsReady, error }, fx] = await Promise.all([
    loadReviewRows(supabase, view.previous.from, view.current.to),
    loadRates(supabase, userId),
  ]);

  return (
    <ReviewBoard
      view={view}
      today={today}
      current={periodStats(rows, view.current, fx.rates)}
      previous={periodStats(rows, view.previous, fx.rates)}
      winsReady={winsReady}
      loadError={error}
    />
  );
}

export function ReviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="h-11 w-full max-w-sm rounded-xl bg-line/50" />
        <div className="hidden h-11 w-36 rounded-xl bg-line/50 sm:block" />
      </div>
      <div className="rounded-2xl border border-line bg-card p-5 md:p-7">
        <div className="flex items-center justify-between">
          <div className="h-5 w-40 rounded-full bg-line/80" />
          <div className="h-10 w-24 rounded-xl bg-line/50" />
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-[104px] rounded-xl bg-line/40" />
          ))}
        </div>
      </div>
    </div>
  );
}
