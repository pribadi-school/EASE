import { userWithRole } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { exportCsv, type ExportTable } from "@/lib/db/repos/export";
import { todayInJakarta } from "@/lib/domain/time";

const TABLES: ExportTable[] = ["participants", "attendance", "reports", "roster", "absences"];

export async function GET(_req: Request, { params }: { params: Promise<{ table: string }> }) {
  if (!(await userWithRole("admin"))) return new Response("Only the exam officer can export data.", { status: 403 });
  const table = (await params).table as ExportTable;
  if (!TABLES.includes(table)) return new Response("Unknown table.", { status: 404 });
  const csv = await exportCsv(getDb(), table);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ease_${table}_${todayInJakarta()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
