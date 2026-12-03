import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { loadDomain } from "@/lib/db/repos/domain";
import { listDays } from "@/lib/db/repos/timetable";
import { listSubjects } from "@/lib/db/repos/subjects";
import { Button, Card, Chip, Input, Label, PageHeader, Select } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Flash } from "@/components/admin/flash";
import { DayTabs } from "@/components/admin/day-tabs";
import { dayLabel } from "@/lib/format";
import { addDayAction, deleteEntryAction, deleteSessionAction, saveEntryAction, saveSessionAction } from "./actions";

const GRADES = [7, 8, 9, 10, 11, 12];

export default async function TimetablePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();
  const [days, d, subjects] = await Promise.all([listDays(db), loadDomain(db), listSubjects(db)]);
  const dates = days.map((x) => x.date);
  const date = sp.day && dates.includes(sp.day) ? sp.day : dates[0];
  const day = days.find((x) => x.date === date);
  const sessions = d.sessions.filter((s) => s.date === date);
  const nextNumber = [1, 2, 3].find((n) => !sessions.some((s) => s.number === n));

  return (
    <>
      <PageHeader title="Exam timetable" subtitle="Each grade sits at most one exam per session. Times are set per grade, because SMP and SMA finish at different times." />
      <Flash msg={sp.msg} err={sp.err} />
      {dates.length > 0 && date && <DayTabs days={dates} current={date} base="/admin/timetable" />}

      {day && date && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold">{dayLabel(date)}</h2>
          {sessions.map((s) => {
            const entries = d.timetable.filter((e) => e.date === date && e.session === s.number);
            const free = GRADES.filter((g) => !entries.some((e) => e.grade === g));
            return (
              <Card
                key={s.id}
                title={`Session ${s.number}`}
                action={
                  <form action={saveSessionAction} className="flex items-center gap-1.5">
                    <input type="hidden" name="date" value={date} />
                    <input type="hidden" name="dayId" value={day.id} />
                    <input type="hidden" name="number" value={s.number} />
                    <Input name="start" type="time" defaultValue={s.defaultStart} className="h-8 w-[104px]" aria-label="Session start" />
                    <span className="text-muted">–</span>
                    <Input name="end" type="time" defaultValue={s.defaultEnd} className="h-8 w-[104px]" aria-label="Session end" />
                    <Button size="sm">Save</Button>
                  </form>
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-muted">
                        <th className="px-2 py-1.5 font-semibold">Grade</th>
                        <th className="px-2 py-1.5 font-semibold">Subject</th>
                        <th className="px-2 py-1.5 font-semibold">Time</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((e) => (
                        <tr key={e.grade} className="border-b border-line/60">
                          <td className="px-2 py-1.5">
                            <Chip tone={e.grade >= 10 ? "blue" : "grey"}>Grade {e.grade}</Chip>
                          </td>
                          <td className="px-2 py-1.5 font-medium">{e.subject}</td>
                          <td className="px-2 py-1.5">
                            {e.start}–{e.end}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <form action={deleteEntryAction}>
                              <input type="hidden" name="date" value={date} />
                              <input type="hidden" name="sessionId" value={s.id} />
                              <input type="hidden" name="grade" value={e.grade} />
                              <ConfirmButton size="sm" variant="ghost" className="text-accent" message={`Remove grade ${e.grade} ${e.subject}?`}>
                                Remove
                              </ConfirmButton>
                            </form>
                          </td>
                        </tr>
                      ))}
                      {entries.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-2 py-3 text-muted">
                            No exams in this session yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <form action={saveEntryAction} className="mt-3 grid items-end gap-2 rounded-xl bg-canvas p-3 sm:grid-cols-[110px_1fr_110px_110px_auto]">
                  <input type="hidden" name="date" value={date} />
                  <input type="hidden" name="sessionId" value={s.id} />
                  <div>
                    <Label>Grade</Label>
                    <Select name="grade" defaultValue={free[0] ?? 7}>
                      {GRADES.map((g) => (
                        <option key={g} value={g}>
                          Grade {g}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label>Subject</Label>
                    <Select name="subjectId" defaultValue="" required>
                      <option value="" disabled>
                        Choose subject
                      </option>
                      {subjects.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                          {x.level ? ` (${x.level})` : ""}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label>Start</Label>
                    <Input name="start" type="time" defaultValue={s.defaultStart} required />
                  </div>
                  <div>
                    <Label>End</Label>
                    <Input name="end" type="time" defaultValue={s.defaultEnd} required />
                  </div>
                  <Button variant="primary">Add or update</Button>
                </form>
                {entries.length === 0 && (
                  <form action={deleteSessionAction} className="mt-2">
                    <input type="hidden" name="date" value={date} />
                    <input type="hidden" name="sessionId" value={s.id} />
                    <ConfirmButton size="sm" variant="ghost" className="text-accent" message={`Remove session ${s.number}?`}>
                      Remove this session
                    </ConfirmButton>
                  </form>
                )}
              </Card>
            );
          })}
          {nextNumber && (
            <Card title={`Add session ${nextNumber}`}>
              <form action={saveSessionAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="date" value={date} />
                <input type="hidden" name="dayId" value={day.id} />
                <input type="hidden" name="number" value={nextNumber} />
                <div>
                  <Label>Start</Label>
                  <Input name="start" type="time" required className="w-32" />
                </div>
                <div>
                  <Label>End</Label>
                  <Input name="end" type="time" required className="w-32" />
                </div>
                <Button>Add session</Button>
              </form>
            </Card>
          )}
        </div>
      )}

      <Card title="Add an exam day" className="mt-5">
        <form action={addDayAction} className="flex flex-wrap items-end gap-2">
          <div>
            <Label>Date</Label>
            <Input name="date" type="date" required className="w-44" />
          </div>
          <Button>Add day</Button>
        </form>
      </Card>
    </>
  );
}
