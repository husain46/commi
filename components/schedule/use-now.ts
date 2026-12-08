"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { todayISO } from "@/lib/date";

// Current time, ticking every `everyMs`. null on the server / first paint so
// server and browser render the same HTML.
export function useNow(everyMs = 10_000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [everyMs]);
  return now;
}

// 12:00 AM IST reset: when the day changes while the page is open, reload fresh data.
export function useMidnightRefresh(now: number | null, today: string) {
  const router = useRouter();
  useEffect(() => {
    if (now !== null && todayISO(new Date(now)) !== today) router.refresh();
  }, [now, today, router]);
}
