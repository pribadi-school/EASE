import Link from "next/link";
import { cn } from "@/components/ui";
import { shortDayLabel } from "@/lib/format";

/** Day tabs; `extra` adds tabs that are not a date, like "Whole week" (after the days, or before them with extraFirst). */
export function DayTabs({ days, current, base, extra = [], extraFirst = false }: { days: string[]; current: string; base: string; extra?: { value: string; label: string }[]; extraFirst?: boolean }) {
  const dayTabs = days.map((d) => ({ value: d, label: shortDayLabel(d) }));
  const tabs = extraFirst ? [...extra, ...dayTabs] : [...dayTabs, ...extra];
  return (
    <div className="no-print mb-4 flex gap-1 overflow-x-auto rounded-xl bg-surface p-1 ring-1 ring-line">
      {tabs.map((t) => (
        <Link
          key={t.value}
          href={`${base}${base.includes("?") ? "&" : "?"}day=${t.value}`}
          className={cn("shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold", t.value === current ? "bg-primary text-white" : "text-muted hover:bg-canvas hover:text-ink")}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
