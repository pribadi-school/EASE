import { beforeEach, describe, expect, test } from "vitest";
import bcrypt from "bcryptjs";
import { resetDb, testDb } from "../helpers/db";
import { encodeHash, verifyPassword } from "@/lib/auth/passwords";
import { changeAdminPassword, effectiveAdminHash } from "@/lib/auth/admin-password";
import { getSettings } from "@/lib/db/repos/settings";

const envHash = encodeHash(bcrypt.hashSync("env-password-1", 4));

describe("admin password stored in the database", () => {
  beforeEach(resetDb);

  test("without a stored password the environment hash is used", async () => {
    expect(await effectiveAdminHash(testDb(), envHash)).toBe(envHash);
  });

  test("changing the password needs the current one", async () => {
    const res = await changeAdminPassword(testDb(), envHash, { current: "wrong", next: "brand-new-pass", confirm: "brand-new-pass" });
    expect(res).toEqual({ ok: false, message: "The current password isn't right." });
    expect(await effectiveAdminHash(testDb(), envHash)).toBe(envHash);
  });

  test("a short or mismatched new password is refused", async () => {
    expect(await changeAdminPassword(testDb(), envHash, { current: "env-password-1", next: "short", confirm: "short" })).toMatchObject({ ok: false });
    expect(await changeAdminPassword(testDb(), envHash, { current: "env-password-1", next: "long-enough-1", confirm: "different-one" })).toEqual({ ok: false, message: "The two new passwords don't match." });
  });

  test("after a change only the new password works, and it survives (stored in the database)", async () => {
    expect(await changeAdminPassword(testDb(), envHash, { current: "env-password-1", next: "long-enough-1", confirm: "long-enough-1" })).toEqual({ ok: true });
    const hash = await effectiveAdminHash(testDb(), envHash);
    expect(await verifyPassword("long-enough-1", hash)).toBe(true);
    expect(await verifyPassword("env-password-1", hash)).toBe(false);
  });

  test("the stored hash never appears in the settings the admin sees", async () => {
    await changeAdminPassword(testDb(), envHash, { current: "env-password-1", next: "long-enough-1", confirm: "long-enough-1" });
    expect(JSON.stringify(await getSettings(testDb()))).not.toContain("admin_password");
  });
});
