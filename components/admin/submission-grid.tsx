import Link from "next/link";
import type { SubmissionGrid } from "@/lib/db/repos/dashboard";
import { Chip, cn } from "@/components/ui";

const LABEL = { not_started: "Not started", draft: "Draft", submitted: "Submitted" } as const;
const TONE = { not_started: "grey", draft: "amber", submitted: "green" } as const;

export function SubmissionGridView({ grid, compact }: { grid: SubmissionGrid; compact?: boolean }) {
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[420px] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="w-24 px-2 py-2 font-semibold">Room</th>
            {grid.sessions.map((s) => (
              <th key={s} className="px-2 py-2 font-semibold">
                Session {s}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rooms.map((r) => (
            <tr key={r} className="border-b border-line/60">
              <td className="px-2 py-2 font-semibold">Room {r}</td>
              {grid.sessions.map((s) => {
                const c = grid.cells[`${r}-${s}`];
                if (!c?.needed) return <td key={s} className="px-2 py-2 text-xs text-muted">No exam</td>;
                const inner = (
                  <div className={cn("flex flex-col gap-1 rounded-lg p-1.5", c.reportId !== null && "hover:bg-canvas")}>
                    <Chip tone={TONE[c.status]}>{LABEL[c.status]}</Chip>
                    {!compact && <span className={cn("truncate text-xs", c.supervisor ? "text-muted" : "font-semibold text-accent")}>{c.supervisor ?? "No invigilator"}</span>}
                  </div>
                );
                return (
                  <td key={s} className="px-1 py-1">
                    {c.reportId ? <Link href={`/admin/reports/${c.reportId}`}>{inner}</Link> : inner}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
