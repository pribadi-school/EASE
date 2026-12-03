import { requireAdmin } from "@/lib/auth/guards";
import { Card, PageHeader } from "@/components/ui";
import { ImportForm } from "./import-form";

const TEMPLATES = [
  { kind: "students-workbook", title: "Students by room", text: "One tab per room, the original layout. Replaces the participant list and rooms." },
  { kind: "students-csv", title: "Students list", text: "One sheet: room, nis, name, class, email. Good for adding students." },
  { kind: "student-emails", title: "Student emails", text: "One tab per class with name and email. Or skip the template and upload the Google Admin Console export." },
  { kind: "rooms-csv", title: "Rooms", text: "Number, capacity, homeroom and gender (PUTRI or PUTRA)." },
  { kind: "supervisors", title: "Invigilators", text: "Name and gender (F or M) of every teacher who can invigilate." },
  { kind: "schedule", title: "Exam schedule", text: "The timetable grid with one column per grade. Its dates start on the current first exam day." },
];

export default async function ImportPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Import data" subtitle="Upload an .xlsx or .csv file, or paste a Google Sheets link. You will see a preview before anything is saved." />
      <Card title="Templates for the next exam" className="mb-5">
        <p className="mb-3 text-sm text-muted">
          Share these example files with whoever prepares the data. Each one has the exact columns the importer expects, a few made-up example rows, and a “Read me” tab with instructions.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {TEMPLATES.map((t) => (
            <li key={t.kind} className="flex items-start justify-between gap-3 rounded-xl bg-canvas p-3">
              <div>
                <p className="text-sm font-bold">{t.title}</p>
                <p className="text-xs text-muted">{t.text}</p>
              </div>
              <a href={`/api/templates/${t.kind}`} className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-[13px] font-semibold text-primary ring-1 ring-line hover:bg-primary-tint">
                Download
              </a>
            </li>
          ))}
        </ul>
      </Card>
      <ImportForm />
    </>
  );
}
