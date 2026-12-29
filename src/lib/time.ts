/**
 * Times are stored in UTC and shown in India time (IST, UTC+05:30, no
 * daylight saving). Visitors elsewhere also see their own local time.
 */
import { dateLocale, t as tr } from "./i18n";

export const CLINIC_TZ = "Asia/Kolkata";
const IST_OFFSET = "+05:30";
const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const viewerIsInIndia = localTz === CLINIC_TZ || localTz === "Asia/Calcutta";

const cache = new Map<string, Intl.DateTimeFormat>();
/** Formatter in the language on screen (Tamil month and day names when Tamil is chosen). */
const fmt = (opts: Intl.DateTimeFormatOptions, tz = CLINIC_TZ) => {
  const loc = dateLocale();
  const key = loc + tz + JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) { f = new Intl.DateTimeFormat(loc, { timeZone: tz, ...opts }); cache.set(key, f); }
  return f;
};

const isoDayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: CLINIC_TZ, year: "numeric", month: "2-digit", day: "2-digit" }); // dd/mm/yyyy

export const istDay = (t: string | Date) => fmt({ weekday: "short", day: "numeric", month: "short" }).format(new Date(t));
export const istLongDay = (t: string | Date) => fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(t));
export const istTime = (t: string | Date) => fmt({ hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(t));
const localTime = (t: string | Date) => fmt({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZoneName: "short" }, localTz).format(new Date(t));
/** "Wed, 13 Jan, 10:00 IST" plus the viewer's own time when they are outside India. */
export function when(t: string | Date, withLocal = true): string {
  const base = `${istDay(t)}, ${istTime(t)} IST`;
  return withLocal && !viewerIsInIndia ? `${base} (${tr("{time} your time", { time: localTime(t) })})` : base;
}

/** The IST calendar date of a moment, as "yyyy-mm-dd". */
export function istDate(t: string | Date): string {
  const [d, m, y] = isoDayFmt.format(new Date(t)).split("/");
  return `${y}-${m}-${d}`;
}

/** The moment for an IST date ("yyyy-mm-dd") and time ("HH:MM"). */
export const istMoment = (date: string, time: string) => new Date(`${date}T${time}:00${IST_OFFSET}`);

/** Add days to a "yyyy-mm-dd" date. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday of the IST week containing `date`. */
export function mondayOf(date: string): string {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 Sun
  return addDays(date, -((dow + 6) % 7));
}

/** "HH:MM" steps from start to end (exclusive), every `step` minutes. */
export function timeRange(start: string, end: string, step = 30): string[] {
  const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const out: string[] = [];
  for (let m = toMin(start); m < toMin(end); m += step) out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  return out;
}

export const isPast = (t: string | Date) => new Date(t).getTime() < Date.now();
