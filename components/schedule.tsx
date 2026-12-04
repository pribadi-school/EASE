import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/components/ui";
import { dayParts } from "@/lib/format";
import type { NextHeading } from "@/lib/domain/schedule";

/** Calendar-style date block; today's is red, like a circled date on a wall calendar. */
export function DayStamp({ date, today }: { date: string; today?: boolean }) {
  const p = dayParts(date);
  return (
    <div
      className={cn(
        "flex w-14 shrink-0 flex-col items-center self-start rounded-2xl py-2 leading-none",
        today ? "bg-accent text-white shadow-[0_6px_16px_-6px_rgba(198,40,40,0.6)]" : "bg-surface text-ink ring-1 ring-line",
      )}
    >
      <span className="text-[11px] font-semibold">{p.weekday}</span>
      <span className="mt-1 text-2xl font-extrabold tabular-nums">{p.day}</span>
      <span className={cn("mt-1 text-[11px] font-medium", today ? "text-white/85" : "text-muted")}>{p.month}</span>
      {today && <span className="sr-only">Today</span>}
    </div>
  );
}

/** Start time over end time, right-aligned so the times of a day line up. */
export function TimeColumn({ start, end }: { start: string; end: string }) {
  return (
    <div className="w-12 shrink-0 text-right leading-tight tabular-nums">
      <p className="text-sm font-bold text-ink">{start}</p>
      <p className="mt-0.5 text-xs text-muted">{end}</p>
    </div>
  );
}

/** One day of a schedule: the date stamp beside that day's rows. */
export function DayGroup({ date, today, children }: { date: string; today: boolean; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <DayStamp date={date} today={today} />
      <div className="min-w-0 flex-1 space-y-2">{children}</div>
    </div>
  );
}


/**
 * The first thing on the page: where to be next, with the room number printed
 * big like the sign on the classroom door.
 */
export function DoorSign(props: {
  heading: NextHeading;
  /** big text on the sign: the room number, or null for the corridor */
  number: number | null;
  caption: string;
  when: string;
  time: string;
  details?: ReactNode;
  href?: string;
  cta?: string;
}) {
  const corridor = props.number === null;
  const { title, live } = props.heading;
  const label = [title, live && "happening now"].filter(Boolean).join(", ") || "Next exam";
  return (
    <section aria-label={label} className="relative overflow-hidden rounded-[22px] bg-primary text-white shadow-[0_16px_36px_-18px_rgba(31,111,178,0.75)]">
      {/* The same circles as on the sign-in page. */}
      <div className="pointer-events-none absolute -right-16 -bottom-20 size-56 rounded-full bg-primary-light/40" aria-hidden />
      <div className="pointer-events-none absolute right-16 -bottom-10 hidden size-28 rounded-full border-[10px] border-accent/70 sm:block" aria-hidden />
      <div className="relative flex gap-4 p-4 sm:gap-6 sm:p-6">
        <div
          className={cn(
            "flex w-24 shrink-0 flex-col items-center justify-center rounded-2xl py-3 text-center sm:w-32",
            corridor ? "bg-corridor-tint text-corridor" : "bg-white text-primary",
          )}
        >
          {corridor ? (
            <>
              <svg viewBox="0 0 48 48" className="size-12 sm:size-14" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M6 42 18 8h12l12 34M24 12v6M24 24v6M24 36v6" />
              </svg>
              <span className="mt-1 text-sm font-extrabold">Corridor</span>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-muted">Room</span>
              <span className="text-6xl leading-none font-extrabold tracking-tight tabular-nums sm:text-7xl">{props.number}</span>
            </>
          )}
          <span className={cn("mt-1 text-xs font-bold", corridor ? "text-corridor" : "text-accent")}>{props.caption}</span>
        </div>
        <div className="min-w-0 flex-1 self-center">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {title && (
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-sm font-extrabold",
                  title === "Today's exam" ? "bg-accent text-white shadow-[0_4px_14px_-4px_rgba(198,40,40,0.9)]" : "bg-white/15 text-white",
                )}
              >
                {title}
              </span>
            )}
            {live && (
              <span className="flex items-center gap-2 text-sm font-semibold text-white">
                <span className="live-dot size-2.5 rounded-full bg-accent" aria-hidden />
                Happening now
              </span>
            )}
          </div>
          <p className="mt-2 text-[28px] leading-tight font-extrabold tabular-nums sm:text-4xl">{props.time}</p>
          <p className="text-sm text-white/90">{props.when}</p>
          {props.details && <div className="mt-2 text-sm text-white">{props.details}</div>}
          {props.href && (
            <Link
              href={props.href}
              className="mt-4 inline-flex h-11 items-center rounded-xl bg-white px-4 text-sm font-bold text-primary transition-colors hover:bg-primary-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {props.cta}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
