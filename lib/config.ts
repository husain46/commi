// App-wide constants. Change these here and the whole app follows.

export const APP_NAME = "DopeOrca Daily";

// All "today" dates are calculated in this timezone.
export const TIMEZONE = "Asia/Kolkata";

// Starting prayer times (Mumbai, Hanafi). Shahid edits the real times in
// the app (Today → Deen → Edit times); these are only used until then.
export const DEFAULT_PRAYER_TIMES = {
  fajr: "05:40",
  dhuhr: "12:40",
  asr: "16:10",
  maghrib: "18:05",
  isha: "19:20",
} as const;

// Supabase (values come from .env.local).
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
