import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getStudentHome } from "@/lib/db/repos/student-portal";
import { todayInJakarta } from "@/lib/domain/time";
import { Card, Chip } from "@/components/ui";
import { dayLabel } from "@/lib/format";

export default async function StudentTimetable() {
  const u = await requireStudent();
  const h = await getStudentHome(getDb(), u.studentId);
  const today = todayInJakarta();
  const dates = [...new Set(h.timetable.map((e) => e.date))];
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Your exam timetable</h1>
        <p className="text-sm text-muted">
          Grade {h.student.grade} · Class {h.student.className} · Room {h.room.number} ({h.room.gender === "PUTRI" ? "Putri" : "Putra"}) all week
        </p>
      </div>
      {dates.map((date) => (
        <Card key={date} title={dayLabel(date)} action={date === today ? <Chip tone="blue">Today</Chip> : undefined}>
          <ul className="space-y-2">
            {h.timetable
              .filter((e) => e.date === date)
              .map((e) => (
                <li key={e.session} className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-muted">Session {e.session}</p>
                    <p className="font-bold">{e.subject}</p>
                  </div>
                  <p className="text-sm font-semibold text-primary">
                    {e.start}–{e.end}
                  </p>
                </li>
              ))}
          </ul>
        </Card>
      ))}
      {dates.length === 0 && (
        <Card>
          <p className="text-sm text-muted">No exams are scheduled for your grade yet.</p>
        </Card>
      )}
    </div>
  );
}
