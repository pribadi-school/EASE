import { userWithRole } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { submittedReportIdsForDay } from "@/lib/db/repos/dashboard";
import { buildReportPdfData } from "@/lib/pdf/data";
import { renderReportPdf, type PdfType } from "@/lib/pdf/render";

export const runtime = "nodejs";
export const maxDuration = 60;

const NAMES: Record<PdfType, string> = { berita: "BeritaAcara", hadir: "LembarKehadiran", both: "EASE" };

/** All submitted reports of a day in one PDF, session by session, room by room. */
export async function GET(req: Request, { params }: { params: Promise<{ date: string }> }) {
  if (!(await userWithRole("admin"))) return new Response("Only the exam officer can download reports.", { status: 403 });
  const date = (await params).date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return new Response("Invalid date.", { status: 400 });
  const t = new URL(req.url).searchParams.get("type");
  const type: PdfType = t === "hadir" || t === "both" ? t : "berita";
  const db = getDb();
  const { ids, missing } = await submittedReportIdsForDay(db, date);
  if (!ids.length) {
    return new Response(`No submitted reports for ${date} yet. Missing: ${missing.join(", ") || "none"}.`, { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const items = [];
  for (const id of ids) items.push(await buildReportPdfData(db, id));
  const pdf = await renderReportPdf(items, type);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${NAMES[type]}_${date}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Missing-Reports": missing.join("; ").slice(0, 1500),
    },
  });
}
