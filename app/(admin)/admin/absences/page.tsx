import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { absenceOverview, listAbsences } from "@/lib/db/repos/absences";
import { groupAbsencesByStudent } from "@/lib/domain/absences";
import { todayInJakarta } from "@/lib/domain/time";
import type { AbsenceReason } from "@/lib/domain/types";
import { Button, Card, Chip, PageHeader, StatCard } from "@/components/ui";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { DayTabs } from "@/components/admin/day-tabs";
import { dayLabel, roomLabel, shortDayLabel } from "@/lib/format";

// A file download (not a page), so a plain link is right.
const CSV_URL = "/api/export/absences";

const REASON: Record<AbsenceReason, string> = { sick: "Sick", permission: "Permission", no_info: "No information", other: "Other" };

function ReasonChip({ reason }: { reason: AbsenceReason | null }) {
  return reason ? <Chip>{REASON[reason]}</Chip> : <Chip tone="amber">No reason yet</Chip>;
}

export default async function AbsencesPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();
  const [overview, absences] = await Promise.all([absenceOverview(db), listAbsences(db)]);
  const days = [...new Set(overview.map((o) => o.date))];
  if (!days.length) return <PageHeader title="Absences" subtitle="No exam days yet." />;

  const today = todayInJakarta();
  const week = sp.day === "week";
  const date = sp.day && days.includes(sp.day) ? sp.day : days.includes(today) ? today : (days.find((d) => d > today) ?? days[days.length - 1]);

  const byStudent = groupAbsencesByStudent(absences);
  const total = absences.length;
  const dayTotal = absences.filter((a) => a.date === date).length;
  const repeat = byStudent.filter((s) => s.count > 1).length;
  const pendingReports = overview.reduce((n, o) => n + Math.max(0, o.neededRooms - o.submitted), 0);

  return (
    <>
      <AutoRefresh />
      <PageHeader
        title="Absences"
        subtitle="Students who did not join, for each session and each day. It updates as invigilators mark attendance, including reports still in progress."
        actions={
          <a href={CSV_URL} download>
            <Button>Download CSV</Button>
          </a>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Absent this week" value={total} hint={`${byStudent.length} different student${byStudent.length === 1 ? "" : "s"}`} tone={total ? "red" : "green"} />
        <StatCard label={week ? "Absent on the selected day" : `Absent on ${shortDayLabel(date)}`} value={week ? "—" : dayTotal} hint={week ? "Choose a day" : "Across all its sessions"} tone="red" />
        <StatCard label="Absent more than once" value={repeat} hint="Students to follow up" tone={repeat ? "amber" : "green"} />
        <StatCard label="Reports still to come" value={pendingReports} hint="Absences from them aren't counted yet" tone="blue" />
      </div>

      <Card title="Overview by day and session" className="mb-5">
        <div className="-mx-4 overflow-x-auto sm:mx-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="px-3 py-2 font-semibold">Day</th>
                <th className="px-3 py-2 font-semibold">Session</th>
                <th className="px-3 py-2 text-center font-semibold">Reports in</th>
                <th className="px-3 py-2 text-center font-semibold">Students</th>
                <th className="px-3 py-2 text-center font-semibold">Present</th>
                <th className="px-3 py-2 text-center font-semibold">Absent</th>
                <th className="px-3 py-2 text-center font-semibold">Not marked</th>
              </tr>
            </thead>
            <tbody>
              {overview.map((o, i) => (
                <tr key={o.sessionId} className={`border-b border-line/60 ${o.date === date && !week ? "bg-primary-tint/50" : ""}`}>
                  <td className="px-3 py-2 font-semibold">
                    {i === 0 || overview[i - 1].date !== o.date ? (
                      <Link href={`/admin/absences?day=${o.date}`} className="text-primary hover:underline">
                        {dayLabel(o.date)}
                      </Link>
                    ) : null}
                  </td>
                  <td className="px-3 py-2">
                    Session {o.session} <span className="text-xs text-muted">{o.start}–{o.end}</span>
                  </td>
                  <td className="px-3 py-2 text-center">
                    {o.submitted + o.drafts === 0 ? <span className="text-muted">0 / {o.neededRooms}</span> : <span className={o.submitted === o.neededRooms ? "font-semibold text-success" : ""}>{o.submitted} / {o.neededRooms}</span>}
                  </td>
                  <td className="px-3 py-2 text-center">{o.registered}</td>
                  <td className="px-3 py-2 text-center">{o.present}</td>
                  <td className="px-3 py-2 text-center">{o.absent > 0 ? <Chip tone="red">{o.absent}</Chip> : <span className="text-muted">0</span>}</td>
                  <td className="px-3 py-2 text-center text-muted">{o.notMarked}</td>
                </tr>
              ))}
              <tr className="bg-canvas font-bold">
                <td className="px-3 py-2" colSpan={3}>
                  Whole week
                </td>
                <td className="px-3 py-2 text-center">{overview.reduce((n, o) => n + o.registered, 0)}</td>
                <td className="px-3 py-2 text-center">{overview.reduce((n, o) => n + o.present, 0)}</td>
                <td className="px-3 py-2 text-center text-[#8e1b1b]">{total}</td>
                <td className="px-3 py-2 text-center">{overview.reduce((n, o) => n + o.notMarked, 0)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">“Reports in” counts submitted reports out of the rooms that have an exam. “Not marked” are students nobody has marked present or absent yet.</p>
      </Card>

      <DayTabs days={days} current={week ? "week" : date} base="/admin/absences" extra={[{ value: "week", label: "Whole week by student" }]} />

      {week ? (
        <Card title={`Students by number of absences (${byStudent.length})`}>
          {byStudent.length === 0 ? (
            <p className="text-sm text-muted">No student has been marked absent yet.</p>
          ) : (
            <div className="-mx-4 overflow-x-auto sm:mx-0">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    <th className="px-3 py-2 font-semibold">Student</th>
                    <th className="px-3 py-2 font-semibold">Class</th>
                    <th className="px-3 py-2 text-center font-semibold">Absences</th>
                    <th className="px-3 py-2 font-semibold">Sessions missed</th>
                  </tr>
                </thead>
                <tbody>
                  {byStudent.map((s) => (
                    <tr key={s.studentId} className="border-b border-line/60 align-top">
                      <td className="px-3 py-2">
                        <p className="font-semibold">{s.name}</p>
                        <p className="font-mono text-xs text-muted">{s.nis}</p>
                      </td>
                      <td className="px-3 py-2">{s.className}</td>
                      <td className="px-3 py-2 text-center">
                        <Chip tone={s.count > 1 ? "red" : "grey"}>{s.count}</Chip>
                      </td>
                      <td className="px-3 py-2">
                        <ul className="space-y-0.5 text-[13px]">
                          {s.occasions.map((o) => (
                            <li key={`${o.date}-${o.session}`}>
                              <span className="font-semibold">
                                {shortDayLabel(o.date)} · S{o.session}
                              </span>{" "}
                              {o.subject ? `${o.subject} · ` : ""}
                              <span className="text-muted">{o.reason ? REASON[o.reason] : "no reason yet"}</span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          <h2 className="text-lg font-bold">{dayLabel(date)}</h2>
          {overview
            .filter((o) => o.date === date)
            .map((o) => {
              const rows = absences.filter((a) => a.date === date && a.session === o.session);
              const waiting = Math.max(0, o.neededRooms - o.submitted);
              return (
                <Card
                  key={o.sessionId}
                  title={`Session ${o.session} · ${o.start}–${o.end}`}
                  action={rows.length ? <Chip tone="red">{rows.length} absent</Chip> : <Chip tone="green">No absences</Chip>}
                >
                  {rows.length === 0 ? (
                    <p className="text-sm text-muted">
                      {o.present + o.absent === 0 ? "No attendance has been marked for this session yet." : "Everyone marked so far was present."}
                      {waiting > 0 && ` ${waiting} of ${o.neededRooms} reports are not submitted yet.`}
                    </p>
                  ) : (
                    <div className="-mx-4 overflow-x-auto sm:mx-0">
                      <table className="w-full min-w-[820px] text-sm">
                        <thead>
                          <tr className="border-b border-line text-left text-xs text-muted">
                            <th className="px-3 py-2 font-semibold">Room</th>
                            <th className="px-3 py-2 font-semibold">Student</th>
                            <th className="px-3 py-2 font-semibold">Class</th>
                            <th className="px-3 py-2 font-semibold">Subject</th>
                            <th className="px-3 py-2 font-semibold">Reason</th>
                            <th className="px-3 py-2 font-semibold">Note</th>
                            <th className="px-3 py-2 font-semibold">Reported by</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((r) => (
                            <tr key={`${r.reportId}-${r.studentId}`} className="border-b border-line/60 align-top">
                              <td className="px-3 py-2 whitespace-nowrap">{roomLabel(r.roomNumber, r.homeroom)}</td>
                              <td className="px-3 py-2">
                                <p className="font-semibold">{r.name}</p>
                                <p className="font-mono text-xs text-muted">{r.nis}</p>
                              </td>
                              <td className="px-3 py-2">{r.className}</td>
                              <td className="px-3 py-2">{r.subject ?? "—"}</td>
                              <td className="px-3 py-2">
                                <ReasonChip reason={r.reason} />
                              </td>
                              <td className="px-3 py-2 text-muted">{r.note ?? "—"}</td>
                              <td className="px-3 py-2">
                                <Link href={`/admin/reports/${r.reportId}`} className="font-medium text-primary hover:underline">
                                  {r.supervisor}
                                </Link>
                                {r.reportStatus === "draft" && <Chip tone="amber" className="ml-1.5">Draft</Chip>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {waiting > 0 && <p className="mt-2 px-3 text-xs text-muted sm:px-0">{waiting} of {o.neededRooms} reports are not submitted yet, so this list may grow.</p>}
                    </div>
                  )}
                </Card>
              );
            })}
        </div>
      )}
    </>
  );
}
