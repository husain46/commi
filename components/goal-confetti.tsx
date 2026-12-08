"use client";

import { useEffect } from "react";
import { goalConfettiOnce } from "@/lib/confetti";

// Drop next to a goal card: confetti the first time this month's goal is reached (once per month).
export function GoalConfetti({ month, reached }: { month: string; reached: boolean }) {
  useEffect(() => {
    if (!reached) return;
    const t = setTimeout(() => goalConfettiOnce(month), 600); // after the bar has filled
    return () => clearTimeout(t);
  }, [month, reached]);
  return null;
}
