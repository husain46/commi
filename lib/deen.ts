// Shared Deen types + helpers (safe to import from server and client).

export const PRAYERS = [
  { key: "fajr", name: "Fajr" },
  { key: "dhuhr", name: "Dhuhr" },
  { key: "asr", name: "Asr" },
  { key: "maghrib", name: "Maghrib" },
  { key: "isha", name: "Isha" },
] as const;

export type PrayerKey = (typeof PRAYERS)[number]["key"];

// "HH:MM" (24h, Mumbai local time) for each prayer.
export type PrayerTimes = Record<PrayerKey, string>;

export type DeenLog = Record<PrayerKey, boolean> & {
  quran: boolean;
  quran_note: string;
};

export const EMPTY_LOG: DeenLog = {
  fajr: false,
  dhuhr: false,
  asr: false,
  maghrib: false,
  isha: false,
  quran: false,
  quran_note: "",
};

export function prayersDone(log: Partial<Record<PrayerKey, boolean>>) {
  return PRAYERS.filter((p) => log[p.key]).length;
}

// "05:38" on 2026-12-01 → exact moment (India has no daylight saving, so +05:30 is safe).
export function prayerInstant(dateISO: string, hhmm: string) {
  return new Date(`${dateISO}T${hhmm}:00+05:30`).getTime();
}

// "17:45" → "5:45 PM"
export function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suffix}`;
}
