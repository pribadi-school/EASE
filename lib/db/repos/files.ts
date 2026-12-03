import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "../client";
import { files } from "../schema";

export interface NewFile {
  kind: "signature" | "evidence" | "logo";
  mime: string;
  data: Buffer;
  createdByRole: "admin" | "supervisor" | "student";
  createdById: number | null;
}

export async function storeFile(db: Db | Parameters<Parameters<Db["transaction"]>[0]>[0], f: NewFile): Promise<number> {
  const [row] = await db
    .insert(files)
    .values({ ...f, size: f.data.length, sha256: createHash("sha256").update(f.data).digest("hex") })
    .$returningId();
  return row.id;
}

export async function getFile(db: Db, id: number) {
  const [row] = await db.select().from(files).where(eq(files.id, id));
  return row ?? null;
}

export async function deleteFile(db: Db | Parameters<Parameters<Db["transaction"]>[0]>[0], id: number): Promise<void> {
  await db.delete(files).where(eq(files.id, id));
}
