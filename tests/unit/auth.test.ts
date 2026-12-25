import { describe, expect, test } from "vitest";
import bcrypt from "bcryptjs";
import { encodeHash, verifyPassword } from "@/lib/auth/passwords";
import { isAllowedStudentEmail } from "@/lib/auth/student-email";
import { buildProviders } from "@/lib/auth/providers";

describe("isAllowedStudentEmail", () => {
  const domain = "pribadidepok.sch.id";
  test("rejects accounts outside the school domain even if listed", async () => {
    expect(await isAllowedStudentEmail("a@gmail.com", domain, async () => true)).toBe(false);
  });
  test("rejects look-alike domains", async () => {
    expect(await isAllowedStudentEmail("a@evilpribadidepok.sch.id", domain, async () => true)).toBe(false);
    expect(await isAllowedStudentEmail("a@pribadidepok.sch.id.evil.com", domain, async () => true)).toBe(false);
  });
  test("rejects school accounts that are not on the participant list", async () => {
    expect(await isAllowedStudentEmail("a@pribadidepok.sch.id", domain, async () => false)).toBe(false);
  });
  test("accepts listed school accounts, ignoring case", async () => {
    let looked = "";
    const ok = await isAllowedStudentEmail("A.Student@Pribadidepok.sch.id", domain, async (e) => {
      looked = e;
      return true;
    });
    expect(ok).toBe(true);
    expect(looked).toBe("a.student@pribadidepok.sch.id");
  });
});

describe("verifyPassword", () => {
  const hash = bcrypt.hashSync("correct horse", 4);
  test("accepts the right password for a raw bcrypt hash", async () => {
    expect(await verifyPassword("correct horse", hash)).toBe(true);
  });
  test("accepts the right password for a base64-encoded hash (safe in .env files)", async () => {
    expect(await verifyPassword("correct horse", encodeHash(hash))).toBe(true);
  });
  test("rejects a wrong password", async () => {
    expect(await verifyPassword("wrong", encodeHash(hash))).toBe(false);
  });
  test("rejects when no hash is configured", async () => {
    expect(await verifyPassword("anything", "")).toBe(false);
  });
});

describe("buildProviders", () => {
  const ids = (env: Record<string, string | undefined>) => buildProviders(env).map((p) => p.id);
  test("production never offers the dev student login", () => {
    expect(ids({ NODE_ENV: "production", DEV_STUDENT_LOGIN: "true" })).not.toContain("dev-student");
  });
  test("development offers it only when switched on", () => {
    expect(ids({ NODE_ENV: "development", DEV_STUDENT_LOGIN: "true" })).toContain("dev-student");
    expect(ids({ NODE_ENV: "development", DEV_STUDENT_LOGIN: "false" })).not.toContain("dev-student");
  });
  test("Google is offered only when enabled", () => {
    expect(ids({ AUTH_GOOGLE_ENABLED: "true", AUTH_GOOGLE_ID: "x", AUTH_GOOGLE_SECRET: "y" })).toContain("google");
    expect(ids({ AUTH_GOOGLE_ENABLED: "false" })).not.toContain("google");
  });
  test("the admin password is always there", () => {
    expect(ids({})).toContain("admin");
  });
  test("nobody can sign in as an invigilator by picking a name", () => {
    expect(ids({})).not.toContain("supervisor");
  });
});
