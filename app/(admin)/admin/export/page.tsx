import { requireAdmin } from "@/lib/auth/guards";
import { Button, Card, PageHeader } from "@/components/ui";

const ITEMS = [
  { table: "participants", title: "Participants", text: "NIS, name, class, level, room and email of every student." },
  { table: "attendance", title: "Attendance", text: "One row per student per exam report: subject, present/absent, reason and note." },
  { table: "absences", title: "Absences", text: "One row per student who was absent: day, session, room, subject, reason, note and who reported it." },
  { table: "reports", title: "Exam reports", text: "One row per report: invigilator, status, times, counts and notes." },
  { table: "roster", title: "Duty roster", text: "Which invigilator is in which room for each session." },
];

export default async function ExportPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Export" subtitle="Download CSV files for backups. They open in Excel and Google Sheets." />
      <div className="grid gap-4 sm:grid-cols-2">
        {ITEMS.map((i) => (
          <Card key={i.table} title={i.title}>
            <p className="mb-3 text-sm text-muted">{i.text}</p>
            <a href={`/api/export/${i.table}`}>
              <Button>Download CSV</Button>
            </a>
          </Card>
        ))}
      </div>
    </>
  );
}
