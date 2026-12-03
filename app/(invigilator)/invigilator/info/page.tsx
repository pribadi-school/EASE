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
        <h1 className="text-2xl font-extrabold text-navy">Exam information</h1>
        <p className="text-sm text-muted">{date ? `For your rooms on ${dayLabel(date)}. Please keep the exam password code to yourself.` : "You have no exam rooms, so there is no exam information to show. Corridor duty needs none."}</p>
      </div>
      {dutyDates.length > 1 && (
        <div className="flex gap-1 overflow-x-auto">
          {dutyDates.map((x) => (
            <a key={x} href={`/invigilator/info?day=${x}`} aria-current={x === date ? "page" : undefined}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold ${x === date ? "bg-navy text-white" : "bg-surface text-muted ring-1 ring-line hover:text-ink"}`}>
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
                    <ul className="mt-1 mb-2 space-y-0.5 text-sm">
                      {sub.slots.map((s) => (
                        <li key={`${s.grades.join("-")}-${s.end}`} className="flex flex-wrap items-center gap-x-2">
                          <span className="font-semibold">Grade {s.grades.join(", ")}</span>
                          <span className="text-muted">
                            {s.start}–{s.end}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mb-3 rounded-xl border border-primary/30 bg-primary-tint p-3">
                      <p className="text-xs font-semibold text-[#14527f]">Exam password code</p>
                      {r?.examCode ? (
                        <p className="mt-0.5 font-mono text-2xl font-bold tracking-wider text-ink select-all">{r.examCode}</p>
                      ) : (
                        <p className="mt-0.5 text-sm text-muted">No code has been added for this subject yet. Ask the exam officer.</p>
                      )}
                    </div>

                    {r?.durationMinutes && <p className="mb-2 text-sm text-muted">Exam duration: {r.durationMinutes} minutes</p>}

                    <p className="text-xs font-bold text-muted uppercase">Rules</p>
                    {r?.rules ? <p className="mb-2 text-sm whitespace-pre-line">{r.rules}</p> : <p className="mb-2 text-sm text-muted">No rules added for this subject yet.</p>}

                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg bg-success-tint p-2.5">
                        <p className="text-xs font-bold text-[#1b5e20] uppercase">Allowed</p>
                        <p className="mt-0.5 text-sm whitespace-pre-line">{r?.allowedMaterials || "—"}</p>
                      </div>
                      <div className="rounded-lg bg-accent-tint p-2.5">
                        <p className="text-xs font-bold text-[#8e1b1b] uppercase">Prohibited</p>
                        <p className="mt-0.5 text-sm whitespace-pre-line">{r?.prohibitedMaterials || "—"}</p>
                      </div>
                    </div>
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
