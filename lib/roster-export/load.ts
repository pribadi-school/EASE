import type { Db } from "@/lib/db/client";
import { loadDomain } from "@/lib/db/repos/domain";
import { loadAssignments } from "@/lib/db/repos/roster";
import { loadCorridor } from "@/lib/db/repos/corridor";
import { getSettings } from "@/lib/db/repos/settings";
import { getFile } from "@/lib/db/repos/files";
import { DEFAULT_LOGO } from "@/lib/pdf/logo";
import type { PdfImage } from "@/lib/pdf/data";
import { buildRoster } from "./build";

/** The roster as it is now, plus the names and logo the downloads print. */
export async function loadRosterExport(db: Db) {
  const [d, assignments, corridor, settings] = await Promise.all([loadDomain(db), loadAssignments(db), loadCorridor(db), getSettings(db)]);
  const roster = buildRoster({
    rooms: d.rooms,
    students: d.students,
    timetable: d.timetable,
    sessions: d.sessions,
    supervisors: d.supervisors,
    assignments,
    corridor,
  });
  const logoFile = settings.logo_file_id ? await getFile(db, Number(settings.logo_file_id)) : null;
  const logo: PdfImage = logoFile
    ? {
        data: Buffer.from(logoFile.data),
        format: logoFile.mime === "image/png" ? "png" : "jpg",
      }
    : DEFAULT_LOGO;
  return {
    roster,
    meta: {
      periodName: settings.exam_period_name,
      schoolName: settings.school_name,
      academicYear: settings.academic_year,
      logo,
    },
  };
}
