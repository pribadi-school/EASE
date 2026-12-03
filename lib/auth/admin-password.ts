import type { Db } from "@/lib/db/client";
import { getAdminPasswordHash, setAdminPasswordHash } from "@/lib/db/repos/settings";
import { hashPassword, verifyPassword } from "./passwords";

/**
 * The admin password is first set through the ADMIN_PASSWORD_HASH environment
 * variable. Once the admin changes it in Settings, the new hash lives in the
 * database and takes over.
 */
export async function effectiveAdminHash(db: Db, envHash: string | undefined): Promise<string | undefined> {
  return (await getAdminPasswordHash(db)) ?? envHash;
}

export async function changeAdminPassword(
  db: Db,
  envHash: string | undefined,
  input: { current: string; next: string; confirm: string },
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!(await verifyPassword(input.current, await effectiveAdminHash(db, envHash)))) return { ok: false, message: "The current password isn't right." };
  if (input.next.length < 8) return { ok: false, message: "Use at least 8 characters for the new password." };
  if (input.next !== input.confirm) return { ok: false, message: "The two new passwords don't match." };
  await setAdminPasswordHash(db, await hashPassword(input.next));
  return { ok: true };
}
