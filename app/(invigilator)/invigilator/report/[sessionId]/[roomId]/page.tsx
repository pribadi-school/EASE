import { redirect } from "next/navigation";
import { requireSupervisor } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getOrCreateDraft } from "@/lib/db/repos/reports";
import { ForbiddenError } from "@/lib/errors";
import { ReportForm } from "@/components/report/report-form";

export default async function ReportPage({ params }: { params: Promise<{ sessionId: string; roomId: string }> }) {
  const u = await requireSupervisor();
  const p = await params;
  let report;
  try {
    report = await getOrCreateDraft(getDb(), Number(p.sessionId), Number(p.roomId), u.supervisorId);
  } catch (e) {
    if (e instanceof ForbiddenError) redirect("/invigilator");
    throw e;
  }
  return <ReportForm initial={report} supervisorName={u.name} />;
}
