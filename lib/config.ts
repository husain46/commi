// App-wide constants. Change these here and the whole app follows.

export const APP_NAME = "DopeOrca Daily";

// All "today" dates are calculated in this timezone.
export const TIMEZONE = "Asia/Kolkata";

// Prayer times (Aladhan API — free, no key).
// method 1 = University of Islamic Sciences, Karachi. school 1 = Hanafi (Asr).
export const PRAYER_CITY = "Mumbai";
export const PRAYER_COUNTRY = "India";
export const PRAYER_METHOD = 1;
export const PRAYER_SCHOOL = 1;
export const ALADHAN_URL = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(
  PRAYER_CITY,
)}&country=${encodeURIComponent(PRAYER_COUNTRY)}&method=${PRAYER_METHOD}&school=${PRAYER_SCHOOL}`;

// Supabase (values come from .env.local).
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
