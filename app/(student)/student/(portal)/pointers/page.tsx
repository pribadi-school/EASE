import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getStudentHome } from "@/lib/db/repos/student-portal";
import { listSubjectInfo } from "@/lib/db/repos/rules";
import { Card, Chip } from "@/components/ui";

export default async function StudentPointers() {
  const u = await requireStudent();
  const db = getDb();
  const [h, info] = await Promise.all([getStudentHome(db, u.studentId), listSubjectInfo(db)]);
  const mine = [...new Set(h.timetable.map((e) => e.subject))];
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Exam pointers</h1>
        <p className="text-sm text-muted">Study guides (kisi-kisi) for your grade&apos;s subjects.</p>
      </div>
      <Card>
        <ul className="divide-y divide-line">
          {mine.map((subject) => {
            const p = info.find((i) => i.subject === subject);
            return (
              <li key={subject} className="flex items-center justify-between gap-3 py-3">
                <span className="font-semibold">{subject}</span>
                {p?.driveUrl ? (
                  <a href={p.driveUrl} target="_blank" rel="noreferrer" className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white">
                    Open in Drive
                  </a>
                ) : (
                  <Chip>Not uploaded yet</Chip>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
