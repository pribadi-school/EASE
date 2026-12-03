const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const shortFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "2026-12-07" → "Monday 7 December" (dates are calendar dates, no time zone shift). */
export function dayLabel(date: string): string {
  return dayFmt.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
}

export function shortDayLabel(date: string): string {
  return shortFmt.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
}

const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });

/** "2026-12-07","2026-12-11" → "7–11 December 2026"; across months "30 November – 4 December 2026". */
export function dateRangeLabel(first: string, last: string): string {
  const [y1, m1, d1] = first.split("-").map(Number);
  const [y2, m2, d2] = last.split("-").map(Number);
  const month = (y: number, m: number) => monthFmt.format(new Date(Date.UTC(y, m - 1, 1)));
  if (first === last) return `${d1} ${month(y1, m1)} ${y1}`;
  if (y1 === y2 && m1 === m2) return `${d1}–${d2} ${month(y2, m2)} ${y2}`;
  if (y1 === y2) return `${d1} ${month(y1, m1)} – ${d2} ${month(y2, m2)} ${y2}`;
  return `${d1} ${month(y1, m1)} ${y1} – ${d2} ${month(y2, m2)} ${y2}`;
}

/** Display name of a room with its homeroom, e.g. "Room 1 – 7A". */
export const roomLabel = (number: number, homeroom?: string | null) => (homeroom ? `Room ${number} – ${homeroom}` : `Room ${number}`);

/** "08:00" + "10:00" → "08:00–10:00" */
export const timeRange = (a: string, b: string) => `${a.slice(0, 5)}–${b.slice(0, 5)}`;
