import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getDashboardStats, getSubmissionGrid, submittedReportIdsForDay } from "@/lib/db/repos/dashboard";
import { listDays } from "@/lib/db/repos/timetable";
import { todayInJakarta } from "@/lib/domain/time";
import { Button, Card, PageHeader } from "@/components/ui";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { DayTabs } from "@/components/admin/day-tabs";
import { SubmissionGridView } from "@/components/admin/submission-grid";
import { dayLabel } from "@/lib/format";

export default async function SubmissionsPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();
  const days = (await listDays(db)).map((d) => d.date);
  const today = todayInJakarta();
  const date = sp.day && days.includes(sp.day) ? sp.day : days.includes(today) ? today : days[0];
  if (!date) return <PageHeader title="Submissions" subtitle="No exam days yet." />;
  const [grid, stats, batch] = await Promise.all([getSubmissionGrid(db, date), getDashboardStats(db, date), submittedReportIdsForDay(db, date)]);

  return (
    <>
      <AutoRefresh />
      <PageHeader
        title="Submissions"
        subtitle={`${dayLabel(date)} · ${stats.submitted} of ${stats.needed} reports submitted · updates every 30 seconds`}
        actions={
          <>
            <a href={`/api/pdf/day/${date}?type=berita`}>
              <Button>Berita acara (day PDF)</Button>
            </a>
            <a href={`/api/pdf/day/${date}?type=hadir`}>
              <Button>Attendance sheets (day PDF)</Button>
            </a>
            <a href={`/api/pdf/day/${date}?type=both`}>
              <Button variant="primary">Both (day PDF)</Button>
            </a>
          </>
        }
      />
      <DayTabs days={days} current={date} base="/admin/submissions" />
      <Card>
        <SubmissionGridView grid={grid} />
        <p className="mt-3 text-xs text-muted">Click a cell to open its report.</p>
        <div className="mt-3 rounded-xl bg-canvas p-3 text-sm">
          {batch.missing.length === 0 ? (
            <p className="font-semibold text-success">All {batch.ids.length} reports for this day are submitted. The day PDFs are complete.</p>
          ) : (
            <>
              <p className="font-semibold">
                Day PDFs will include {batch.ids.length} submitted report{batch.ids.length === 1 ? "" : "s"}. Not in them yet ({batch.missing.length}):
              </p>
              <p className="mt-1 text-muted">{batch.missing.map((m) => m.replace("Ruang", "Room").replace("Sesi", "session")).join(" · ")}</p>
            </>
          )}
        </div>
      </Card>
    </>
  );
}
