const DAY_MS = 86_400_000;

const toMs = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

/** True only for a real calendar date written YYYY-MM-DD. */
export function isoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(toMs(s));
  return d.toISOString().slice(0, 10) === s;
}

export function addDays(iso: string, n: number): string {
  return new Date(toMs(iso) + n * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

/** Moves every exam day by the same number of days so the first one lands on `newFirst`. */
export function shiftAll(days: { id: number; date: string }[], newFirst: string): { dayId: number; date: string }[] {
  if (!days.length) return [];
  const first = [...days].sort((a, b) => a.date.localeCompare(b.date))[0].date;
  const delta = daysBetween(first, newFirst);
  return days.map((d) => ({ dayId: d.id, date: addDays(d.date, delta) }));
}
