import { userWithRole } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { clockInJakarta, todayInJakarta } from "@/lib/domain/time";
import { dayLabel } from "@/lib/format";
import { fileSafe } from "@/lib/roster-export/build";
import { loadRosterExport } from "@/lib/roster-export/load";
import { renderRosterPdf } from "@/lib/roster-export/pdf";
import { buildRosterXlsx } from "@/lib/roster-export/xlsx";

export const runtime = "nodejs";
export const maxDuration = 60;

/** The whole duty roster (rooms and corridor, every day) as a PDF or an Excel file. */
export async function GET(_req: Request, { params }: { params: Promise<{ format: string }> }) {
  if (!(await userWithRole("admin")))
    return new Response("Only the exam officer can download the duty roster.", {
      status: 403,
    });
  const format = (await params).format;
  if (format !== "pdf" && format !== "xlsx") return new Response("Unknown format.", { status: 404 });

  const { roster, meta } = await loadRosterExport(getDb());
  const name = `Duty_roster_${fileSafe(meta.periodName)}`;
  if (format === "pdf") {
    const now = new Date();
    const pdf = await renderRosterPdf(roster, {
      ...meta,
      printed: `${dayLabel(todayInJakarta(now))}, ${clockInJakarta(now)}`,
    });
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  const xlsx = await buildRosterXlsx(roster, meta);
  return new Response(new Uint8Array(xlsx), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
