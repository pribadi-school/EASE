import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { loadDomain } from "@/lib/db/repos/domain";
import { loadAssignments } from "@/lib/db/repos/roster";
import { loadCorridor } from "@/lib/db/repos/corridor";
import { listReportStatuses } from "@/lib/db/repos/reports";
import { neededRoomSessions, participantsFor } from "@/lib/domain/participants";
import { genderForRoom, loadByGroup } from "@/lib/domain/roster";
import { Button, Card, Chip, PageHeader, cn } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Flash } from "@/components/admin/flash";
import { DayTabs } from "@/components/admin/day-tabs";
import { dayLabel } from "@/lib/format";
import { autoAssignAction } from "./actions";
import { RosterCell } from "./roster-cell";

export default async function RosterPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();
  const [d, assignments, statuses, corridor] = await Promise.all([loadDomain(db), loadAssignments(db), listReportStatuses(db), loadCorridor(db)]);
  const corridorCount = new Map<number, number>();
  for (const c of corridor) corridorCount.set(c.supervisorId, (corridorCount.get(c.supervisorId) ?? 0) + 1);
  const dates = [...new Set(d.sessions.map((s) => s.date))];
  const date = sp.day && dates.includes(sp.day) ? sp.day : dates[0];
  const sessions = d.sessions.filter((s) => s.date === date);
  const needed = new Set(neededRoomSessions(d.rooms, d.students, d.timetable).map((n) => `${n.date}|${n.session}|${n.roomNumber}`));
  const totalNeeded = needed.size;
  const activeSups = d.supervisors.filter((s) => s.isActive);
  const load = loadByGroup(assignments, activeSups);
  const count = new Map([...load.F, ...load.M].map((x) => [x.name, x.count]));
  const filledTotal = assignments.filter((a) => needed.has(`${a.date}|${a.session}|${a.roomNumber}`)).length;

  const loadList = (g: "F" | "M") => {
    const list = load[g];
    const min = Math.min(...list.map((x) => x.count));
    const max = Math.max(...list.map((x) => x.count));
    return (
      <ul className="space-y-1">
        {list.map((x) => (
          <li key={x.name} className="flex items-center justify-between gap-2 text-[13px]">
            <span className="truncate">{x.name}</span>
            <span
              className={cn(
                "min-w-8 rounded-md px-1.5 py-0.5 text-center text-xs font-bold",
                x.count > min + 1 ? "bg-accent-tint text-[#8e1b1b]" : x.count === max && max > min ? "bg-primary-tint text-primary" : "bg-canvas text-muted",
              )}
            >
              {x.count}
            </span>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <>
      <PageHeader
        title="Duty roster"
        subtitle={`${filledTotal} of ${totalNeeded} room-sessions have an invigilator. Rooms with no exam that session don't need one. The two corridor rows at the top: one female and one male teacher per session keep the corridor clear and quiet.`}
        actions={
          <>
            <a href="/api/roster/pdf" download>
              <Button>Download PDF</Button>
            </a>
            <a href="/api/roster/xlsx" download>
              <Button>Download Excel</Button>
            </a>
            <form action={autoAssignAction}>
              <input type="hidden" name="day" value={date ?? ""} />
              <ConfirmButton variant="primary" message="Fill every empty room-session with the least-loaded free invigilator? Existing choices are kept; teachers on corridor duty that session are skipped. Corridor duties themselves are not filled.">
                Auto-assign empty rooms
              </ConfirmButton>
            </form>
          </>
        }
      />
      <Flash msg={sp.msg} err={sp.err} />
      {date && <DayTabs days={dates} current={date} base="/admin/roster" />}

      <div className="grid gap-5 xl:grid-cols-[1fr_280px]">
        <Card title={date ? dayLabel(date) : "No exam days yet"}>
          <div className="-mx-4 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="w-36 px-2 py-2 font-semibold">Room</th>
                  {sessions.map((s) => (
                    <th key={s.id} className="px-2 py-2 font-semibold">
                      Session {s.number} · {s.defaultStart}–{s.defaultEnd}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(["F", "M"] as const).map((g) => (
                  <tr key={`corridor-${g}`} className={cn("align-top", g === "F" ? "bg-[#fdf3f3]" : "border-b-2 border-line bg-[#f1f6fb]")}>
                    <td className="px-2 py-2">
                      <p className="font-semibold">Corridor</p>
                      <Chip tone={g === "F" ? "red" : "blue"}>{g === "F" ? "Female teacher" : "Male teacher"}</Chip>
                    </td>
                    {sessions.map((s) => {
                      const here = corridor.find((c) => c.sessionId === s.id && c.gender === g);
                      const inRoom = new Set(assignments.filter((a) => a.sessionId === s.id).map((a) => a.supervisorId));
                      return (
                        <td key={s.id} className="px-2 py-2">
                          <RosterCell
                            sessionId={s.id}
                            target={{ corridor: g }}
                            current={here?.supervisorId ?? null}
                            locked={false}
                            options={activeSups.filter((x) => x.gender === g).map((x) => ({ id: x.id, name: x.name, count: corridorCount.get(x.id) ?? 0, busyElsewhere: inRoom.has(x.id) }))}
                          />
                          <p className="mt-1 text-[11px] text-muted">Keeps the corridor clear and quiet</p>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {d.rooms.map((room) => (
                  <tr key={room.id} className="border-b border-line/60 align-top">
                    <td className="px-2 py-2">
                      <p className="font-semibold">Room {room.number}</p>
                      <Chip tone={room.gender === "PUTRI" ? "red" : "blue"}>{room.gender === "PUTRI" ? "Putri" : "Putra"}</Chip>
                    </td>
                    {sessions.map((s) => {
                      const key = `${s.date}|${s.number}|${room.number}`;
                      if (!needed.has(key)) return <td key={s.id} className="px-2 py-2 text-xs text-muted">No exam</td>;
                      const groups = participantsFor({ date: s.date, session: s.number, roomNumber: room.number }, d.students, d.timetable);
                      const here = assignments.find((a) => a.sessionId === s.id && a.roomId === room.id);
                      const busy = new Set([
                        ...assignments.filter((a) => a.sessionId === s.id && a.roomId !== room.id).map((a) => a.supervisorId),
                        ...corridor.filter((c) => c.sessionId === s.id).map((c) => c.supervisorId),
                      ]);
                      const g = genderForRoom(room);
                      const status = statuses.get(`${s.id}|${room.id}`);
                      return (
                        <td key={s.id} className="px-2 py-2">
                          <RosterCell
                            sessionId={s.id}
                            target={{ roomId: room.id }}
                            current={here?.supervisorId ?? null}
                            locked={status === "submitted"}
                            options={activeSups.filter((x) => x.gender === g).map((x) => ({ id: x.id, name: x.name, count: count.get(x.name) ?? 0, busyElsewhere: busy.has(x.id) }))}
                          />
                          <p className="mt-1 text-[11px] text-muted">{groups.map((gr) => `${gr.grades.join(", ")}: ${gr.subject}`).join(" · ")}</p>
                          {status && <p className="text-[11px] font-semibold text-success">{status === "submitted" ? "Report submitted" : "Report in progress"}</p>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-4">
          <Card title="Duties per invigilator">
            <p className="mb-3 text-xs text-muted">
              Room duties for the whole week, balanced separately for each group. Corridor duties are chosen by hand and not counted here (the number beside a name in a corridor list is that teacher&apos;s corridor duties).
            </p>
            <p className="mb-1.5 text-xs font-bold text-[#8e1b1b]">Female · Putri rooms (spread {load.spread.F})</p>
            {loadList("F")}
            <p className="mt-4 mb-1.5 text-xs font-bold text-primary">Male · Putra rooms (spread {load.spread.M})</p>
            {loadList("M")}
          </Card>
        </div>
      </div>
    </>
  );
}
