import Link from "next/link";
import { requireSupervisor } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { dutiesOf } from "@/lib/db/repos/reports";
import { corridorDutiesOf } from "@/lib/db/repos/corridor";
import { loadDomain } from "@/lib/db/repos/domain";
import { participantsFor } from "@/lib/domain/participants";
import { nextHeading, pickNext } from "@/lib/domain/schedule";
import { clockInJakarta, todayInJakarta } from "@/lib/domain/time";
import { Card, Chip, cn } from "@/components/ui";
import { DayGroup, DoorSign, TimeColumn } from "@/components/schedule";
import { TimetableTable } from "@/components/timetable-table";
import { dayLabel, roomLabel } from "@/lib/format";

const STATUS = {
  not_started: { label: "Not started", tone: "grey" as const, cta: "Open exam report" },
  draft: { label: "Draft", tone: "amber" as const, cta: "Continue exam report" },
  submitted: { label: "Submitted", tone: "green" as const, cta: "View report" },
};

export default async function InvigilatorSchedule({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const u = await requireSupervisor();
  const view = (await searchParams).view === "corridor" ? "corridor" : "rooms";
  const db = getDb();
  const [duties, corridor, d] = await Promise.all([dutiesOf(db, u.supervisorId), corridorDutiesOf(db, u.supervisorId), loadDomain(db)]);
  const today = todayInJakarta();
  const now = clockInJakarta(new Date());

  const rooms = duties.map((x) => {
    const groups = participantsFor({ date: x.date, session: x.session, roomNumber: x.roomNumber }, d.students, d.timetable);
    const start = groups.map((g) => g.start).sort()[0] ?? "";
    const end = groups.map((g) => g.end).sort().at(-1) ?? "";
    return { ...x, kind: "room" as const, groups, start, end, count: groups.reduce((n, g) => n + g.students.length, 0) };
  });
  const hall = corridor.map((c) => ({ ...c, kind: "corridor" as const }));
  const next = pickNext<(typeof rooms)[number] | (typeof hall)[number]>([...rooms, ...hall], today, now);

  const mine = new Map<string, string>([
    ...hall.map((c) => [`${c.date}|${c.session}`, "Corridor"] as [string, string]),
    ...duties.map((x) => [`${x.date}|${x.session}`, roomLabel(x.roomNumber, x.roomHomeroom)] as [string, string]),
  ]);
  const byDate = <T extends { date: string }>(list: T[]) => [...new Set(list.map((x) => x.date))].map((date) => ({ date, items: list.filter((x) => x.date === date) }));
  const side = (g: "F" | "M") => (g === "F" ? "female side" : "male side");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-ink sm:text-2xl">My schedule</h1>
        <p className="text-sm text-muted">
          {rooms.length} room {rooms.length === 1 ? "duty" : "duties"} and {hall.length} corridor {hall.length === 1 ? "duty" : "duties"} this week.
        </p>
      </div>

      {next ? (
        next.item.kind === "room" ? (
          <DoorSign
            heading={nextHeading(next)}
            number={next.item.roomNumber}
            caption={next.item.roomHomeroom}
            time={`${next.item.start}–${next.item.end}`}
            when={`${dayLabel(next.item.date)}, session ${next.item.session}`}
            details={
              <>
                {next.item.count} students. {next.item.groups.map((g) => `Grade ${g.grades.join(", ")}: ${g.subject}`).join("; ")}
              </>
            }
            href={`/invigilator/report/${next.item.sessionId}/${next.item.roomId}`}
            cta={STATUS[next.item.status].cta}
          />
        ) : (
          <DoorSign
            heading={nextHeading(next)}
            number={null}
            caption={side(next.item.gender)}
            time={`${next.item.start}–${next.item.end}`}
            when={`${dayLabel(next.item.date)}, session ${next.item.session}`}
            details={
              <>
                Stay in the corridor for the whole session so the area is clear and quiet.
                {next.item.partner ? ` ${next.item.partner} covers the ${side(next.item.gender === "F" ? "M" : "F")}.` : ""}
              </>
            }
          />
        )
      ) : (
        <Card>
          <p className="text-sm text-muted">{rooms.length + hall.length ? "All your duties for this exam week are done. Thank you!" : "You have no duties yet. The exam officer will add them to the roster."}</p>
        </Card>
      )}

      {/* On a phone the two lists are tabs; on a wide screen they sit side by side. */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface p-1 ring-1 ring-line lg:hidden" role="tablist" aria-label="Duty type">
        {(
          [
            ["rooms", "Invigilating", rooms.length],
            ["corridor", "Corridor", hall.length],
          ] as const
        ).map(([id, label, n]) => (
          <Link
            key={id}
            href={id === "rooms" ? "/invigilator" : "/invigilator?view=corridor"}
            role="tab"
            aria-selected={view === id}
            scroll={false}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold transition-colors",
              view === id ? (id === "rooms" ? "bg-primary text-white" : "bg-corridor text-white") : "text-muted hover:bg-canvas",
            )}
          >
            {label}
            <span className={cn("rounded-full px-1.5 text-xs tabular-nums", view === id ? "bg-white/20" : "bg-canvas")}>{n}</span>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
        <section className={cn("min-w-0 space-y-4", view !== "rooms" && "hidden lg:block")} aria-labelledby="rooms-h">
          <div className="hidden border-b-2 border-primary pb-2 lg:block">
            <h2 id="rooms-h" className="text-lg font-bold text-ink">
              Invigilating <span className="text-muted tabular-nums">({rooms.length})</span>
            </h2>
            <p className="text-xs text-muted">Inside the exam room. Open the exam report from here.</p>
          </div>
          {byDate(rooms).map(({ date, items }) => (
            <DayGroup key={date} date={date} today={date === today}>
              {items.map((x) => (
                <Link
                  key={`${x.sessionId}-${x.roomId}`}
                  href={`/invigilator/report/${x.sessionId}/${x.roomId}`}
                  className={cn(
                    "flex items-stretch gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line transition hover:ring-2 hover:ring-primary focus-visible:outline-2 focus-visible:outline-primary",
                    x.date < today && "opacity-70",
                  )}
                >
                  <TimeColumn start={x.start} end={x.end} />
                  <span className="w-0.5 shrink-0 rounded-full bg-primary/70" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="leading-tight font-bold">
                        Room {x.roomNumber} <span className="font-semibold text-muted">{x.roomHomeroom}</span>
                      </p>
                      <Chip tone={STATUS[x.status].tone}>{STATUS[x.status].label}</Chip>
                    </div>
                    <p className="mt-0.5 text-sm text-muted">
                      Session {x.session}, {x.count} students
                    </p>
                    <p className="truncate text-xs text-muted">{x.groups.map((g) => `Grade ${g.grades.join(", ")}: ${g.subject}`).join("; ")}</p>
                  </div>
                </Link>
              ))}
            </DayGroup>
          ))}
          {rooms.length === 0 && <p className="rounded-2xl bg-surface p-4 text-sm text-muted ring-1 ring-line">No exam rooms assigned to you yet.</p>}
        </section>

        <section className={cn("min-w-0 space-y-4", view !== "corridor" && "hidden lg:block")} aria-labelledby="corridor-h">
          <div className="border-b-2 border-corridor pb-2">
            <h2 id="corridor-h" className="text-lg font-extrabold text-corridor">
              Corridor duty <span className="tabular-nums opacity-70">({hall.length})</span>
            </h2>
            <p className="text-xs text-muted">Stay in the corridor for the whole session so the area is clear and quiet. No report to fill in.</p>
          </div>
          {byDate(hall).map(({ date, items }) => (
            <DayGroup key={date} date={date} today={date === today}>
              {items.map((c) => (
                <div
                  key={c.sessionId}
                  className={cn("flex items-stretch gap-3 rounded-2xl border border-dashed border-corridor/45 bg-corridor-tint/70 p-3", c.date < today && "opacity-70")}
                >
                  <TimeColumn start={c.start} end={c.end} />
                  <span className="w-0.5 shrink-0 rounded-full bg-corridor/70" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="leading-tight font-bold text-corridor">Corridor, {side(c.gender)}</p>
                    <p className="mt-0.5 text-sm text-muted">Session {c.session}</p>
                    <p className="text-xs text-muted">{c.partner ? `With ${c.partner} on the ${side(c.gender === "F" ? "M" : "F")}` : "Second corridor teacher not chosen yet"}</p>
                  </div>
                </div>
              ))}
            </DayGroup>
          ))}
          {hall.length === 0 && <p className="rounded-2xl bg-surface p-4 text-sm text-muted ring-1 ring-line">No corridor duty for you this week.</p>}
        </section>
      </div>

      <Card title="Exam timetable" action={<span className="text-xs text-muted lg:hidden">Scroll sideways</span>}>
        <TimetableTable entries={d.timetable} duties={mine} />
      </Card>

      <Card title="Rooms">
        <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:grid-cols-4">
          {d.rooms.map((r) => (
            <li key={r.id} className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2">
              <span className="text-2xl font-extrabold text-primary tabular-nums">{r.number}</span>
              <span className="leading-tight">
                <span className="block font-semibold">{r.homeroomClass}</span>
                <span className="text-xs text-muted">
                  {r.gender === "PUTRI" ? "Putri" : "Putra"}, {d.students.filter((s) => s.roomNumber === r.number).length} students
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
