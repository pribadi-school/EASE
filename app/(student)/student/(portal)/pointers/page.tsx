import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getStudentHome } from "@/lib/db/repos/student-portal";
import { listSubjectInfo } from "@/lib/db/repos/rules";
import { pointerLinksFor } from "@/lib/domain/pointers";
import { Card, Chip } from "@/components/ui";

export default async function StudentPointers() {
  const u = await requireStudent();
  const db = getDb();
  const [h, info] = await Promise.all([getStudentHome(db, u.studentId), listSubjectInfo(db)]);
  const urlOf = (subject: string) => info.find((i) => i.subject === subject)?.driveUrl ?? null;
  const mine = [...new Set(h.timetable.map((e) => e.subject))];
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-ink sm:text-2xl">Exam pointers</h1>
        <p className="text-sm text-muted">Study guides (kisi-kisi) for your grade&apos;s subjects.</p>
      </div>
      <Card>
        <ul className="divide-y divide-line">
          {mine.map((subject) => {
            const links = pointerLinksFor(subject, urlOf);
            const several = links.length > 1;
            return (
              <li key={subject} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="font-semibold">{subject}</span>
                <span className="flex flex-wrap justify-end gap-2">
                  {links.map((l) =>
                    l.url ? (
                      <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#195d96]">
                        {several ? l.label : "Open in Drive"}
                      </a>
                    ) : (
                      <Chip key={l.label}>{several ? `${l.label}: not uploaded yet` : "Not uploaded yet"}</Chip>
                    ),
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
