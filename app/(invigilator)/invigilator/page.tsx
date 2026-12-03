import Link from "next/link";
import { requireSupervisor } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { dutiesOf } from "@/lib/db/repos/reports";
import { loadDomain } from "@/lib/db/repos/domain";
import { participantsFor } from "@/lib/domain/participants";
import { todayInJakarta } from "@/lib/domain/time";
import { Card, Chip } from "@/components/ui";
import { TimetableTable } from "@/components/timetable-table";
import { dayLabel, roomLabel } from "@/lib/format";

const STATUS = {
  not_started: { label: "Not started", tone: "grey" as const },
  draft: { label: "Draft", tone: "amber" as const },
  submitted: { label: "Submitted", tone: "green" as const },
};

export default async function SupervisorSchedule() {
  const u = await requireSupervisor();
  const db = getDb();
  const [duties, d] = await Promise.all([dutiesOf(db, u.supervisorId), loadDomain(db)]);
  const today = todayInJakarta();
  const withTimes = duties.map((x) => {
    const groups = participantsFor({ date: x.date, session: x.session, roomNumber: x.roomNumber }, d.students, d.timetable);
    const start = groups.map((g) => g.start).sort()[0] ?? "";
    const end = groups.map((g) => g.end).sort().at(-1) ?? "";
    return { ...x, groups, start, end, count: groups.reduce((n, g) => n + g.students.length, 0) };
  });
  const todays = withTimes.filter((x) => x.date === today);
  const later = withTimes.filter((x) => x.date !== today);
  const mine = new Map(duties.map((x) => [`${x.date}|${x.session}`, roomLabel(x.roomNumber, x.roomHomeroom)]));

  const DutyCard = ({ x }: { x: (typeof withTimes)[number] }) => (
    <Link href={`/invigilator/report/${x.sessionId}/${x.roomId}`} className="block rounded-[var(--radius-card)] border border-line bg-surface p-4 transition hover:border-primary">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-muted">
            {dayLabel(x.date)} · Session {x.session}
          </p>
          <p className="text-lg font-bold">
            {roomLabel(x.roomNumber, x.roomHomeroom)} <span className="text-sm font-semibold text-muted">· {x.start}–{x.end}</span>
          </p>
        </div>
        <Chip tone={STATUS[x.status].tone}>{STATUS[x.status].label}</Chip>
      </div>
      <p className="mt-1 text-sm text-muted">
        {x.count} students · {x.groups.map((g) => `Grade ${g.grades.join(", ")} ${g.subject}`).join(" · ")}
      </p>
      <p className="mt-2 text-sm font-semibold text-primary">{x.status === "submitted" ? "View report" : x.status === "draft" ? "Continue exam report" : "Open exam report"} →</p>
    </Link>
  );

  return (
    <div className="space-y-5">
      <section>
        <h1 className="mb-2 text-xl font-bold">Today</h1>
        {todays.length ? (
          <div className="space-y-3">
            {todays.map((x) => (
              <DutyCard key={`${x.sessionId}-${x.roomId}`} x={x} />
            ))}
          </div>
        ) : (
          <Card>
            <p className="text-sm text-muted">You have no duty today.</p>
          </Card>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-base font-bold">All your duties ({duties.length})</h2>
        <div className="space-y-3">
          {later.map((x) => (
            <DutyCard key={`${x.sessionId}-${x.roomId}`} x={x} />
          ))}
          {duties.length === 0 && <p className="text-sm text-muted">No duties assigned yet.</p>}
        </div>
      </section>

      <Card title="Exam timetable" action={<span className="text-xs text-muted">Scroll sideways on a phone</span>}>
        <TimetableTable entries={d.timetable} duties={mine} />
      </Card>

      <Card title="Rooms">
        <ul className="grid grid-cols-1 gap-2 text-sm min-[420px]:grid-cols-2 sm:grid-cols-3">
          {d.rooms.map((r) => (
            <li key={r.id} className="rounded-lg bg-canvas px-3 py-2">
              <span className="font-bold">{roomLabel(r.number, r.homeroomClass)}</span>
              <br />
              <span className="text-xs text-muted">
                {r.gender === "PUTRI" ? "Putri" : "Putra"} · {d.students.filter((s) => s.roomNumber === r.number).length} students
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
