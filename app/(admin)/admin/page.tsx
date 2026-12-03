import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getDashboardStats, getSubmissionGrid } from "@/lib/db/repos/dashboard";
import { listDays } from "@/lib/db/repos/timetable";
import { loadDomain } from "@/lib/db/repos/domain";
import { todayInJakarta } from "@/lib/domain/time";
import { Button, Card, PageHeader, StatCard } from "@/components/ui";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { SubmissionGridView } from "@/components/admin/submission-grid";
import { dayLabel } from "@/lib/format";

export default async function AdminDashboard() {
  await requireAdmin();
  const db = getDb();
  const days = (await listDays(db)).map((d) => d.date);
  const today = todayInJakarta();
  const date = days.includes(today) ? today : (days.find((d) => d > today) ?? days.at(-1));
  if (!date) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Card>
          <p className="text-sm text-muted">No exam days yet. Start by importing the schedule and student list.</p>
          <Link href="/admin/import" className="mt-3 inline-block">
            <Button variant="primary">Import data</Button>
          </Link>
        </Card>
      </>
    );
  }
  const [stats, grid, d] = await Promise.all([getDashboardStats(db, date), getSubmissionGrid(db, date), loadDomain(db)]);
  const isToday = date === today;
  const ttToday = d.timetable.filter((e) => e.date === date);

  return (
    <>
      <AutoRefresh />
      <PageHeader title="Dashboard" subtitle={`${isToday ? "Today" : "Next exam day"} · ${dayLabel(date)}`} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Reports submitted" value={`${stats.submitted} / ${stats.needed}`} hint={`${stats.draft} in progress`} tone="green" />
        <StatCard label="Not started" value={stats.notStarted} hint={stats.unassigned ? `${stats.unassigned} without an invigilator` : "All rooms have an invigilator"} tone={stats.unassigned ? "red" : "amber"} />
        <StatCard label="Attendance" value={stats.attendancePct === null ? "—" : `${stats.attendancePct}%`} hint={stats.present + stats.absent ? `${stats.absent} absent in submitted reports` : "From submitted reports"} tone="blue" />
        <StatCard label="Invigilators on duty" value={stats.supervisorsOnDuty} hint={`${d.supervisors.filter((s) => s.isActive).length} active in total`} tone="blue" />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card title="Submissions" action={<Link href={`/admin/submissions?day=${date}`} className="text-sm font-semibold text-primary">Open full view →</Link>}>
          <SubmissionGridView grid={grid} />
        </Card>
        <Card title="Exams this day">
          {[1, 2, 3].map((n) => {
            const es = ttToday.filter((e) => e.session === n);
            if (!es.length) return null;
            return (
              <div key={n} className="mb-3">
                <p className="mb-1 text-xs font-bold text-muted">SESSION {n}</p>
                <ul className="space-y-1">
                  {es.map((e) => (
                    <li key={e.grade} className="flex justify-between gap-2 rounded-lg bg-canvas px-2.5 py-1.5 text-sm">
                      <span>
                        <span className="font-semibold">Grade {e.grade}</span> · {e.subject}
                      </span>
                      <span className="text-xs text-muted">
                        {e.start}–{e.end}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </Card>
      </div>
    </>
  );
}
