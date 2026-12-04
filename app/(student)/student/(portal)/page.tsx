import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getStudentHome } from "@/lib/db/repos/student-portal";
import { nextHeading, pickNext } from "@/lib/domain/schedule";
import { clockInJakarta, todayInJakarta } from "@/lib/domain/time";
import { Card, cn } from "@/components/ui";
import { DayGroup, DoorSign, TimeColumn } from "@/components/schedule";
import { dayLabel } from "@/lib/format";

export default async function StudentTimetable() {
  const u = await requireStudent();
  const h = await getStudentHome(getDb(), u.studentId);
  const today = todayInJakarta();
  const now = clockInJakarta(new Date());
  const dates = [...new Set(h.timetable.map((e) => e.date))];
  const next = pickNext(h.timetable, today, now);
  const side = h.room.gender === "PUTRI" ? "Putri" : "Putra";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-ink sm:text-2xl">Your exam timetable</h1>
        <p className="text-sm text-muted">
          Grade {h.student.grade}, class {h.student.className}. Your exams are all in room {h.room.number} ({side}) the whole week.
        </p>
      </div>

      {next ? (
        <DoorSign
          heading={nextHeading(next)}
          number={h.room.number}
          caption={side}
          time={`${next.item.start}–${next.item.end}`}
          when={`${dayLabel(next.item.date)}, session ${next.item.session}`}
          details={<span className="text-lg font-bold text-white">{next.item.subject}</span>}
        />
      ) : (
        dates.length > 0 && (
          <Card>
            <p className="text-sm text-muted">Your exams for this week are finished. Well done!</p>
          </Card>
        )
      )}

      <div className="space-y-4">
        {dates.map((date) => (
          <DayGroup key={date} date={date} today={date === today}>
            {h.timetable
              .filter((e) => e.date === date)
              .map((e) => {
                const isNext = next?.item === e;
                return (
                  <div
                    key={e.session}
                    className={cn(
                      "flex items-stretch gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line",
                      isNext && "ring-2 ring-accent",
                      (date < today || (date === today && e.end <= now)) && "opacity-60",
                    )}
                  >
                    <TimeColumn start={e.start} end={e.end} />
                    <span className={cn("w-0.5 shrink-0 rounded-full", isNext ? "bg-accent" : "bg-primary/70")} aria-hidden />
                    <div className="min-w-0 flex-1 self-center">
                      <p className="text-base leading-tight font-bold">{e.subject}</p>
                      <p className="text-xs text-muted">Session {e.session}</p>
                    </div>
                  </div>
                );
              })}
          </DayGroup>
        ))}
      </div>

      {dates.length === 0 && (
        <Card>
          <p className="text-sm text-muted">No exams are scheduled for your grade yet. Check again later.</p>
        </Card>
      )}
    </div>
  );
}
