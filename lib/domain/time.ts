import type { SessionNo } from "./types";

export const TIMEZONE = "Asia/Jakarta";

const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const hm = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false });

/** Calendar date (YYYY-MM-DD) in WIB for an instant. */
export function todayInJakarta(now: Date = new Date()): string {
  return ymd.format(now);
}

/** Clock time (HH:MM) in WIB for an instant. */
export function clockInJakarta(now: Date): string {
  return hm.format(now);
}

/** "08:00" or "08:00:00" → "08.00" (Indonesian style). */
export function formatTimeWib(hhmm: string): string {
  return hhmm.slice(0, 5).replace(":", ".");
}

/** "08:00:00" → "08:00". */
export function hhmm(t: string): string {
  return t.slice(0, 5);
}

export function sessionNumberFor(start: string): SessionNo {
  const t = hhmm(start);
  if (t < "10:00") return 1;
  if (t < "13:00") return 2;
  return 3;
}
