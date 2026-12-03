export interface TimedSlot {
  date: string;
  start: string;
  end: string;
}

export type NextState = "now" | "today" | "upcoming";

/**
 * The duty to show first: the one going on right now, else the next one
 * today, else the first one on a later day. Null when everything is over.
 * Times are "HH:MM" in WIB, dates "YYYY-MM-DD".
 */
export function pickNext<T extends TimedSlot>(items: T[], today: string, now: string): { item: T; state: NextState } | null {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  for (const item of sorted) {
    if (item.date < today) continue;
    if (item.date === today) {
      if (item.end <= now) continue;
      return { item, state: item.start <= now ? "now" : "today" };
    }
    return { item, state: "upcoming" };
  }
  return null;
}
