import { currentUser } from "@/lib/auth/guards";
import { canAccessFile } from "@/lib/auth/file-access";
import { getDb } from "@/lib/db/client";
import { getFile } from "@/lib/db/repos/files";

/** Streams a stored file to someone allowed to see it. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u) return new Response("Sign in first.", { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("Not found", { status: 404 });
  const db = getDb();
  const f = await getFile(db, id);
  if (!f) return new Response("Not found", { status: 404 });
  if (!(await canAccessFile(db, u, f))) return new Response("You don't have access to this file.", { status: 403 });

  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.mime,
      "Content-Length": String(f.size),
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
