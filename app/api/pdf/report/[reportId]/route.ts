import { userWithRole } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { buildReportPdfData } from "@/lib/pdf/data";
import { renderReportPdf, type PdfType } from "@/lib/pdf/render";

export const runtime = "nodejs";
export const maxDuration = 60;

const NAMES: Record<PdfType, string> = { berita: "BeritaAcara", hadir: "LembarKehadiran", both: "EASE" };

export async function GET(req: Request, { params }: { params: Promise<{ reportId: string }> }) {
  if (!(await userWithRole("admin"))) return new Response("Only the exam officer can download reports.", { status: 403 });
  const id = Number((await params).reportId);
  const t = new URL(req.url).searchParams.get("type");
  const type: PdfType = t === "hadir" || t === "both" ? t : "berita";
  const data = await buildReportPdfData(getDb(), id).catch(() => null);
  if (!data) return new Response("Report not found.", { status: 404 });
  const pdf = await renderReportPdf([data], type);
  const name = `${NAMES[type]}_Ruang${data.roomNumber}_Sesi${data.session}_${data.date}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`, "Cache-Control": "private, no-store" },
  });
}
