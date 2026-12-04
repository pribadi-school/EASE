import { requireSupervisor } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { dutiesOf } from "@/lib/db/repos/reports";
import { loadDomain } from "@/lib/db/repos/domain";
import { examInfoForSubjects } from "@/lib/db/repos/rules";
import { participantsFor } from "@/lib/domain/participants";
import { groupBySubject } from "@/lib/domain/rules";
import { todayInJakarta } from "@/lib/domain/time";
import { Card, Chip } from "@/components/ui";
import { dayLabel, roomLabel } from "@/lib/format";

export default async function SupervisorExamInfo({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const u = await requireSupervisor();
  const sp = await searchParams;
  const db = getDb();
  const [duties, d] = await Promise.all([dutiesOf(db, u.supervisorId), loadDomain(db)]);
  const today = todayInJakarta();
  const dutyDates = [...new Set(duties.map((x) => x.date))];
  const date = sp.day && dutyDates.includes(sp.day) ? sp.day : dutyDates.includes(today) ? today : (dutyDates.find((x) => x >= today) ?? dutyDates[0]);
  const todays = duties.filter((x) => x.date === date);

  // Only the subjects in this supervisor's own rooms that day are looked up, so no other exam code is loaded.
  const perDuty = todays.map((duty) => ({
    duty,
    subjects: groupBySubject(participantsFor({ date: duty.date, session: duty.session, roomNumber: duty.roomNumber }, d.students, d.timetable)),
  }));
  const info = await examInfoForSubjects(db, [...new Set(perDuty.flatMap((p) => p.subjects.map((s) => s.subject)))]);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-bold text-ink sm:text-2xl">Exam information</h1>
        <p className="text-sm text-muted">{date ? `For your rooms on ${dayLabel(date)}. Please keep exam password codes to yourself.` : "You have no exam rooms, so there is no exam information to show. Corridor duty needs none."}</p>
      </div>
      {dutyDates.length > 1 && (
        <div className="flex gap-1 overflow-x-auto">
          {dutyDates.map((x) => (
            <a key={x} href={`/invigilator/info?day=${x}`} aria-current={x === date ? "page" : undefined}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold ${x === date ? "bg-primary text-white" : "bg-surface text-muted ring-1 ring-line hover:text-ink"}`}>
              {dayLabel(x).split(" ").slice(0, 2).join(" ")}
            </a>
          ))}
        </div>
      )}
      {perDuty.map(({ duty, subjects }) => {
        const single = subjects.length === 1;
        return (
          <Card
            key={`${duty.sessionId}-${duty.roomId}`}
            title={`${roomLabel(duty.roomNumber, duty.roomHomeroom)} · Session ${duty.session}`}
            action={single ? <Chip tone="green">Same subject for all grades</Chip> : <Chip tone="amber">{subjects.length} different subjects</Chip>}
          >
            <div className="space-y-3">
              {subjects.map((sub) => {
                const r = info.find((i) => i.subject === sub.subject);
                return (
                  <div key={sub.subject} className="rounded-xl bg-canvas p-3">
                    <p className="text-base font-bold">{sub.subject}</p>
                    <ul className="mt-1 mb-3 space-y-0.5 text-sm">
                      {sub.slots.map((s) => (
                        <li key={`${s.grades.join("-")}-${s.end}`} className="flex flex-wrap items-center gap-x-2">
                          <span className="font-semibold">Grade {s.grades.join(", ")}</span>
                          <span className="text-muted">
                            {s.start}–{s.end}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {r?.info ? (
                      <div className="rounded-xl border border-primary/25 bg-surface p-3 text-sm leading-relaxed break-words whitespace-pre-line text-ink">{r.info}</div>
                    ) : (
                      <p className="text-sm text-muted">No information has been added for this subject yet. Ask the exam officer.</p>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
