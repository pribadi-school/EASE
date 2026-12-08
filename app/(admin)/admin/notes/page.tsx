import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listReportNotes, type ReportNote } from "@/lib/db/repos/notes";
import { loadDomain } from "@/lib/db/repos/domain";
import { Card, Chip, PageHeader, StatCard } from "@/components/ui";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { DayTabs } from "@/components/admin/day-tabs";
import { dayLabel, roomLabel } from "@/lib/format";

const wib = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const fromUtc = (s: string) => wib.format(new Date(`${s.replace(" ", "T")}Z`));

function NoteItem({ n }: { n: ReportNote }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-bold">{roomLabel(n.roomNumber, n.homeroom)}</span>
        <Chip>{n.roomGender === "PUTRI" ? "Putri" : "Putra"}</Chip>
        <span>
          <span className="text-muted">Invigilator </span>
          <Link href={`/admin/reports/${n.reportId}`} className="font-semibold text-primary hover:underline">
            {n.invigilator}
          </Link>
        </span>
        {n.status === "submitted" ? <Chip tone="green">Submitted{n.submittedAt ? ` ${fromUtc(n.submittedAt)}` : ""}</Chip> : <Chip tone="amber">Draft</Chip>}
      </div>
      {n.subjects && <p className="mb-1.5 text-xs text-muted">{n.subjects}</p>}
      <p className="rounded-lg bg-canvas px-3 py-2 text-sm whitespace-pre-line text-ink">{n.notes}</p>
    </li>
  );
}

export default async function NotesPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();
  const [notes, domain] = await Promise.all([listReportNotes(db), loadDomain(db)]);
  const days = [...new Set(domain.sessions.map((s) => s.date))].sort();
  const day = sp.day && days.includes(sp.day) ? sp.day : "all";
  const shown = day === "all" ? notes : notes.filter((n) => n.date === day);

  // Group by day, then by session, keeping the date / session / room order of the list.
  const byDay = new Map<string, Map<number, ReportNote[]>>();
  for (const n of shown) {
    const sessions = byDay.get(n.date) ?? new Map<number, ReportNote[]>();
    sessions.set(n.session, [...(sessions.get(n.session) ?? []), n]);
    byDay.set(n.date, sessions);
  }
  const rooms = new Set(notes.map((n) => n.roomNumber)).size;
  const invigilators = new Set(notes.map((n) => n.invigilator)).size;

  return (
    <>
      <AutoRefresh />
      <PageHeader
        title="Report notes"
        subtitle="Everything invigilators wrote in “Notes during the exam”, in one place. Drafts are included, so notes show up while the exam is still on. The notes stay in each report too: click the invigilator's name to open it."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Reports with a note" value={notes.length} hint={`${notes.filter((n) => n.status === "draft").length} still a draft`} tone={notes.length ? "amber" : "green"} />
        <StatCard label="Rooms" value={rooms} hint="With at least one note" tone="blue" />
        <StatCard label="Invigilators" value={invigilators} hint="Who wrote a note" tone="blue" />
      </div>

      {days.length > 0 && <DayTabs days={days} current={day} base="/admin/notes" extra={[{ value: "all", label: "All days" }]} extraFirst />}

      {shown.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">{day === "all" ? "No invigilator has written a note yet." : `No notes for ${dayLabel(day)}.`}</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {[...byDay].map(([date, sessions]) => (
            <section key={date} className="space-y-3">
              <h2 className="text-lg font-bold">{dayLabel(date)}</h2>
              {[...sessions].map(([session, items]) => (
                <Card key={session} title={`Session ${session} · ${items[0].start}–${items[0].end}`} action={<Chip>{items.length === 1 ? "1 note" : `${items.length} notes`}</Chip>}>
                  <ul className="divide-y divide-line/60">
                    {items.map((n) => (
                      <NoteItem key={n.reportId} n={n} />
                    ))}
                  </ul>
                </Card>
              ))}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
