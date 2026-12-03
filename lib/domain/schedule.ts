export interface TimedSlot {
  date: string;
  start: string;
  end: string;
}

export type NextState = "now" | "today" | "upcoming";

export interface NextPick<T> {
  item: T;
  state: NextState;
  /** an earlier session of the same day is already over */
  afterFirstToday: boolean;
}

/**
 * The duty or exam to show first: the one going on right now, else the next
 * one today, else the first one on a later day. Null when everything is over.
 * Times are "HH:MM" in WIB, dates "YYYY-MM-DD".
 */
export function pickNext<T extends TimedSlot>(items: T[], today: string, now: string): NextPick<T> | null {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  const afterFirstToday = sorted.some((x) => x.date === today && x.end <= now);
  for (const item of sorted) {
    if (item.date < today) continue;
    if (item.date === today) {
      if (item.end <= now) continue;
      return { item, state: item.start <= now ? "now" : "today", afterFirstToday };
    }
    return { item, state: "upcoming", afterFirstToday: false };
  }
  return null;
}

export type NextHeading = { title: "Today's exam" | "Next exam" | null; live: boolean };

/**
 * What the panel says: "Today's exam" on an exam day until the first session
 * is over, "Next exam" after that and on days before; "Happening now" (live)
 * while a session runs.
 */
export function nextHeading(p: Pick<NextPick<unknown>, "state" | "afterFirstToday">): NextHeading {
  if (p.state === "upcoming") return { title: "Next exam", live: false };
  if (p.state === "today") return { title: p.afterFirstToday ? "Next exam" : "Today's exam", live: false };
  return { title: p.afterFirstToday ? null : "Today's exam", live: true };
}
