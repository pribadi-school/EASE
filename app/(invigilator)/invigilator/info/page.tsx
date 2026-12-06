import Link from "next/link";
import { requireSupervisor } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { dutiesOf } from "@/lib/db/repos/reports";
import { loadDomain } from "@/lib/db/repos/domain";
import { examInfoForSubjects } from "@/lib/db/repos/rules";
import { participantsFor } from "@/lib/domain/participants";
import { groupBySubject } from "@/lib/domain/rules";
import { todayInJakarta } from "@/lib/domain/time";
import { Card, Chip, cn } from "@/components/ui";
import { getSettings } from "@/lib/db/repos/settings";
import { RulesText } from "@/components/rules-text";
import { dayLabel, roomLabel } from "@/lib/format";

export default async function SupervisorExamInfo({ searchParams }: { searchParams: Promise<{ day?: string; view?: string }> }) {
  const u = await requireSupervisor();
  const sp = await searchParams;
  const db = getDb();
  const [duties, d] = await Promise.all([dutiesOf(db, u.supervisorId), loadDomain(db)]);
  const today = todayInJakarta();
  const dutyDates = [...new Set(duties.map((x) => x.date))];
  const date = sp.day && dutyDates.includes(sp.day) ? sp.day : dutyDates.includes(today) ? today : (dutyDates.find((x) => x >= today) ?? dutyDates[0]);
  const todays = duties.filter((x) => x.date === date);
  const showRules = sp.view === "rules";
  const tab = (on: boolean) => cn("shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold", on ? "bg-primary text-white" : "bg-surface text-muted ring-1 ring-line hover:text-ink");

  // Only the subjects in this supervisor's own rooms that day are looked up, so no other exam code is loaded.
  const perDuty = todays.map((duty) => ({
    duty,
    subjects: groupBySubject(participantsFor({ date: duty.date, session: duty.session, roomNumber: duty.roomNumber }, d.students, d.timetable)),
  }));
  const rulesText = showRules ? (await getSettings(db)).invigilator_rules : "";
  const info = await examInfoForSubjects(db, [...new Set(perDuty.flatMap((p) => p.subjects.map((s) => s.subject)))]);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-bold text-ink sm:text-2xl">Exam information</h1>
        <p className="text-sm text-muted">
          {showRules
            ? "The general rules for every exam room."
            : date
              ? `For your rooms on ${dayLabel(date)}. Please keep exam password codes to yourself.`
              : "You have no exam rooms, so there is no exam information to show. Corridor duty needs none."}
        </p>
      </div>
      <nav className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Rules and days">
        <Link href="/invigilator/info?view=rules" aria-current={showRules ? "page" : undefined} className={cn(tab(showRules), "inline-flex items-center gap-1.5")}>
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5" />
          </svg>
          General rules
        </Link>
        {dutyDates.map((x) => (
          <Link key={x} href={`/invigilator/info?day=${x}`} aria-current={!showRules && x === date ? "page" : undefined} className={tab(!showRules && x === date)}>
            {dayLabel(x).split(" ").slice(0, 2).join(" ")}
          </Link>
        ))}
      </nav>
      {showRules && (
        <Card>
          <RulesText text={rulesText} />
        </Card>
      )}
      {!showRules && perDuty.map(({ duty, subjects }) => {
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
