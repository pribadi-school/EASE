import { userWithRole } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listDays } from "@/lib/db/repos/timetable";
import { buildTemplate, TEMPLATE_KINDS, templateFilename } from "@/lib/import/templates";
import type { UploadKind } from "@/lib/import/upload";

/** Downloads the example file for one kind of import (admin only). */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  if (!(await userWithRole("admin"))) return new Response("Only the exam officer can download templates.", { status: 403 });
  const kind = (await params).kind as UploadKind;
  if (!(TEMPLATE_KINDS as readonly string[]).includes(kind)) return new Response("Unknown template.", { status: 404 });
  // The schedule example starts on the current first exam day when there is one.
  const firstDay = kind === "schedule" ? (await listDays(getDb()))[0]?.date : undefined;
  const buf = await buildTemplate(kind, { firstDay });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${templateFilename(kind)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
