import type { TimetableRow } from "@/lib/domain/types";
import { dayLabel } from "@/lib/format";
import { cn } from "@/components/ui";

const GRADES = [7, 8, 9, 10, 11, 12];

/**
 * The exam timetable as a table: one block per day, one row per session,
 * one column per grade. `duties` maps "date|session" to the room label the
 * viewer supervises, so their own sessions stand out.
 */
export function TimetableTable({ entries, duties }: { entries: TimetableRow[]; duties?: Map<string, string> }) {
  const dates = [...new Set(entries.map((e) => e.date))].sort();
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <thead>
          <tr className="bg-primary text-left text-xs text-white">
            <th className="sticky left-0 z-10 w-24 bg-primary px-3 py-2 font-bold">Session</th>
            {GRADES.map((g) => (
              <th key={g} className="px-3 py-2 font-bold">
                Grade {g}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dates.map((date) => {
            const sessions = [...new Set(entries.filter((e) => e.date === date).map((e) => e.session))].sort();
            return [
              <tr key={`${date}-h`} className="bg-primary-tint">
                <td colSpan={GRADES.length + 1} className="px-3 py-1.5 text-[13px] font-bold text-[#14527f]">
                  {dayLabel(date)}
                </td>
              </tr>,
              ...sessions.map((n) => {
                const mine = duties?.get(`${date}|${n}`);
                return (
                  <tr key={`${date}-${n}`} className={cn("border-t border-line align-top", mine && "bg-warning-tint/60")}>
                    <th scope="row" className={cn("sticky left-0 z-10 px-3 py-2 text-left", mine ? "bg-[#fff4e0]" : "bg-white")}>
                      <span className="block font-bold">Session {n}</span>
                      {mine && <span className="mt-0.5 block text-[11px] font-semibold text-warning">Your duty · {mine}</span>}
                    </th>
                    {GRADES.map((g) => {
                      const e = entries.find((x) => x.date === date && x.session === n && x.grade === g);
                      return (
                        <td key={g} className="border-l border-line/70 px-3 py-2">
                          {e ? (
                            <>
                              <span className="block leading-tight font-semibold">{e.subject}</span>
                              <span className="mt-0.5 block text-xs text-muted">
                                {e.start}–{e.end}
                              </span>
                            </>
                          ) : (
                            <span className="text-muted/50">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              }),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
