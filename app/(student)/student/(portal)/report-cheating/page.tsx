import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getStudentHome } from "@/lib/db/repos/student-portal";
import { loadDomain } from "@/lib/db/repos/domain";
import { todayInJakarta } from "@/lib/domain/time";
import { CheatingForm } from "./cheating-form";

export default async function ReportCheatingPage() {
  const u = await requireStudent();
  const db = getDb();
  const [h, d] = await Promise.all([getStudentHome(db, u.studentId), loadDomain(db)]);
  const dates = [...new Set(d.timetable.map((e) => e.date))];
  const today = todayInJakarta();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-ink sm:text-2xl">Report cheating</h1>
        <p className="text-sm text-muted">Your report goes only to the exam officer. Other students and invigilators won&apos;t see that it came from you.</p>
      </div>
      <CheatingForm
        dates={dates}
        defaultDate={dates.includes(today) ? today : dates[0]}
        rooms={d.rooms.map((r) => r.number)}
        defaultRoom={h.room.number}
        subjects={[...new Set(d.timetable.map((e) => e.subject))].sort()}
      />
    </div>
  );
}
