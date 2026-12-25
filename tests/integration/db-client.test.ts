import { describe, expect, test } from "vitest";
import { sql } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import { insertAudit, auditFor } from "@/lib/db/repos/audit";

describe("database connection", () => {
  test("CURRENT_TIMESTAMP columns are stored in UTC whatever the server's time zone", async () => {
    await resetDb();
    await insertAudit(testDb(), { actorRole: "system", actorId: null, action: "tz.check", entity: "test", entityId: 1 });
    const [row] = await auditFor(testDb(), "test", 1);
    const stored = new Date(`${row.createdAt.replace(" ", "T")}Z`).getTime();
    expect(Math.abs(stored - Date.now())).toBeLessThan(120_000);
  });

  test("the session time zone is UTC", async () => {
    const [rows] = (await testDb().execute(sql`SELECT @@session.time_zone AS tz`)) as unknown as [{ tz: string }[]];
    expect(rows[0].tz).toBe("+00:00");
  });

  test("one slow query doesn't hold up everyone else", async () => {
    const d = testDb();
    const slow = d.execute(sql`SELECT SLEEP(1)`);
    const start = Date.now();
    await d.execute(sql`SELECT 1`);
    expect(Date.now() - start).toBeLessThan(600);
    await slow;
  });

  test("every pooled connection uses UTC", async () => {
    const zones = await Promise.all([1, 2, 3].map(() => testDb().execute(sql`SELECT @@session.time_zone AS tz, SLEEP(0.2)`)));
    for (const z of zones) expect((z as unknown as [{ tz: string }[]])[0][0].tz).toBe("+00:00");
  });
});
