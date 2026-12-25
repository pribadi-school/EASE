import { beforeEach, describe, expect, test } from "vitest";
import { resetDb, testDb } from "../helpers/db";
import { deleteSupervisor, saveSupervisor } from "@/lib/db/repos/supervisors";
import { addAdminEmail, findSynapseUser, listAdmins, removeAdmin, saveSupervisorEmails, stillAllowed } from "@/lib/db/repos/access";

const D = "school.test";
const add = async (name: string) => {
  const r = await saveSupervisor(testDb(), { name, gender: "F", isActive: true });
  if (!r.ok) throw new Error(r.reason);
  return r.id;
};

beforeEach(resetDb);

describe("linking invigilators to school emails", () => {
  test("a linked teacher signs in as their invigilator, ignoring case", async () => {
    const id = await add("Teacher One");
    expect((await saveSupervisorEmails(testDb(), [{ id, email: " One@School.test " }], D)).ok).toBe(true);
    expect(await findSynapseUser(testDb(), "ONE@school.test", "supervisor", "One")).toEqual({
      id: `sup-${id}`, role: "supervisor", supervisorId: id, name: "Teacher One", synapseEmail: "one@school.test",
    });
  });
  test("unregistered people and inactive invigilators are refused", async () => {
    const id = await add("Teacher One");
    await saveSupervisorEmails(testDb(), [{ id, email: "one@school.test" }], D);
    expect(await findSynapseUser(testDb(), "stranger@school.test", "supervisor", "S")).toBeNull();
    expect(await findSynapseUser(testDb(), "", "supervisor", "S")).toBeNull();
    await saveSupervisor(testDb(), { id, name: "Teacher One", gender: "F", isActive: false });
    expect(await findSynapseUser(testDb(), "one@school.test", "supervisor", "S")).toBeNull();
  });
  test("rejects outside addresses and the same email twice, saving nothing", async () => {
    const a = await add("A");
    const b = await add("B");
    expect((await saveSupervisorEmails(testDb(), [{ id: a, email: "x@gmail.com" }], D)).ok).toBe(false);
    expect((await saveSupervisorEmails(testDb(), [{ id: a, email: "x@school.test" }, { id: b, email: "X@school.test" }], D)).ok).toBe(false);
    expect(await findSynapseUser(testDb(), "x@school.test", "supervisor", "X")).toBeNull();
  });
  test("two invigilators can swap emails, and an empty box unlinks", async () => {
    const a = await add("A");
    const b = await add("B");
    await saveSupervisorEmails(testDb(), [{ id: a, email: "a@school.test" }, { id: b, email: "b@school.test" }], D);
    expect((await saveSupervisorEmails(testDb(), [{ id: a, email: "b@school.test" }, { id: b, email: "" }], D)).ok).toBe(true);
    expect(await findSynapseUser(testDb(), "b@school.test", "supervisor", "")).toMatchObject({ supervisorId: a });
    expect(await findSynapseUser(testDb(), "a@school.test", "supervisor", "")).toBeNull();
  });
  test("deleting an invigilator ends their access", async () => {
    const id = await add("A");
    await saveSupervisorEmails(testDb(), [{ id, email: "a@school.test" }], D);
    const user = await findSynapseUser(testDb(), "a@school.test", "supervisor", "");
    await deleteSupervisor(testDb(), id);
    expect(await stillAllowed(testDb(), user!)).toBe(false);
  });
});

describe("old name-picker sessions", () => {
  test("an invigilator session without a Synapse email no longer works; the admin password session does", async () => {
    const id = await add("A");
    expect(await stillAllowed(testDb(), { id: `sup-${id}`, role: "supervisor", supervisorId: id, name: "A" })).toBe(false);
    expect(await stillAllowed(testDb(), { id: "admin", role: "admin", name: "Exam Officer" })).toBe(true);
  });
});

describe("admin list", () => {
  test("nobody is admin until added", async () => {
    expect(await findSynapseUser(testDb(), "boss@school.test", "admin", "Boss")).toBeNull();
  });
  test("a listed email is admin, and removal ends access", async () => {
    expect((await addAdminEmail(testDb(), "Boss@School.test", D)).ok).toBe(true);
    const user = await findSynapseUser(testDb(), "boss@school.test", "admin", "Boss");
    expect(user).toEqual({ id: "admin", role: "admin", name: "Boss", synapseEmail: "boss@school.test" });
    expect(await stillAllowed(testDb(), user!)).toBe(true);
    const [row] = await listAdmins(testDb());
    await removeAdmin(testDb(), row.id);
    expect(await stillAllowed(testDb(), user!)).toBe(false);
  });
  test("rejects outside addresses and duplicates", async () => {
    expect((await addAdminEmail(testDb(), "boss@gmail.com", D)).ok).toBe(false);
    await addAdminEmail(testDb(), "boss@school.test", D);
    expect((await addAdminEmail(testDb(), "BOSS@school.test", D)).ok).toBe(false);
  });
  test("someone who is both gets their duties, or admin when they ask for it", async () => {
    const id = await add("A");
    await saveSupervisorEmails(testDb(), [{ id, email: "a@school.test" }], D);
    await addAdminEmail(testDb(), "a@school.test", D);
    expect((await findSynapseUser(testDb(), "a@school.test", "supervisor", ""))?.role).toBe("supervisor");
    expect((await findSynapseUser(testDb(), "a@school.test", "admin", ""))?.role).toBe("admin");
  });
  test("an admin who is not an invigilator still gets in from the invigilator button; not the reverse", async () => {
    await addAdminEmail(testDb(), "boss@school.test", D);
    expect((await findSynapseUser(testDb(), "boss@school.test", "supervisor", ""))?.role).toBe("admin");
    const id = await add("A");
    await saveSupervisorEmails(testDb(), [{ id, email: "a@school.test" }], D);
    expect(await findSynapseUser(testDb(), "a@school.test", "admin", "")).toBeNull();
  });
});
