import { cacheLife } from "next/cache";
import { aladhanUrl } from "./config";
import { PRAYERS, type PrayerTimes } from "./deen";

type AladhanResponse = { data?: { timings?: Record<string, string> } };

// One API call per date, then served from cache for the rest of the day.
// A failed call throws, so the failure itself is never cached.
async function fetchPrayerTimes(dateISO: string): Promise<PrayerTimes> {
  "use cache";
  cacheLife("days");

  const [y, m, d] = dateISO.split("-");
  const res = await fetch(aladhanUrl(`${d}-${m}-${y}`));
  if (!res.ok) throw new Error(`Aladhan responded ${res.status}`);

  const json = (await res.json()) as AladhanResponse;
  const timings = json.data?.timings;
  if (!timings) throw new Error("Aladhan: no timings in response");

  const times = {} as PrayerTimes;
  for (const { key, name } of PRAYERS) {
    // Values look like "05:38" or sometimes "05:38 (IST)".
    const match = timings[name]?.match(/(\d{1,2}):(\d{2})/);
    if (!match) throw new Error(`Aladhan: missing ${name}`);
    times[key] = `${match[1].padStart(2, "0")}:${match[2]}`;
  }
  return times;
}

// Returns null instead of crashing the page if the API is down.
export async function getPrayerTimes(dateISO: string): Promise<PrayerTimes | null> {
  try {
    return await fetchPrayerTimes(dateISO);
  } catch (error) {
    console.error("Prayer times unavailable:", error);
    return null;
  }
}
