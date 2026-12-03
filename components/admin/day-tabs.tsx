import Link from "next/link";
import { cn } from "@/components/ui";
import { shortDayLabel } from "@/lib/format";

/** Day tabs; `extra` adds tabs that are not a date, like "Whole week". */
export function DayTabs({ days, current, base, extra = [] }: { days: string[]; current: string; base: string; extra?: { value: string; label: string }[] }) {
  return (
    <div className="no-print mb-4 flex gap-1 overflow-x-auto rounded-xl bg-surface p-1 ring-1 ring-line">
      {days.map((d) => (
        <Link
          key={d}
          href={`${base}${base.includes("?") ? "&" : "?"}day=${d}`}
          className={cn("shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold", d === current ? "bg-primary text-white" : "text-muted hover:bg-canvas hover:text-ink")}
        >
          {shortDayLabel(d)}
        </Link>
      ))}
      {extra.map((e) => (
        <Link
          key={e.value}
          href={`${base}${base.includes("?") ? "&" : "?"}day=${e.value}`}
          className={cn("shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold", e.value === current ? "bg-primary text-white" : "text-muted hover:bg-canvas hover:text-ink")}
        >
          {e.label}
        </Link>
      ))}
    </div>
  );
}
