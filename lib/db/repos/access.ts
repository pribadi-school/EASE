/**
 * Who may sign in through Synapse. Synapse only says who someone is; what they
 * may do here is decided by these two lists: the email on an invigilator, and
 * the admin list. Nothing is ever added by signing in.
 */
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Db } from "../client";
import { adminUsers, supervisors } from "../schema";
import type { AppUser } from "@/lib/auth/providers";

export type SynapseIntent = "admin" | "supervisor";
type Result = { ok: true } | { ok: false; message: string };

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

function schoolEmailError(email: string, domain: string): string | null {
  const ok = /^[^\s@,;]+@[^\s@]+$/.test(email) && email.endsWith(`@${domain.toLowerCase()}`) && email.length <= 190;
  return ok ? null : `${email} isn't a school email (@${domain}).`;
}

/** Saves the typed email of each invigilator; an empty one unlinks. All or nothing. */
export async function saveSupervisorEmails(db: Db, input: { id: number; email: string }[], domain: string): Promise<Result> {
  const rows = input.map((r) => ({ id: r.id, email: normalizeEmail(r.email) }));
  if (!rows.length) return { ok: true };
  const seen = new Set<string>();
  for (const { email } of rows) {
    if (!email) continue;
    const error = schoolEmailError(email, domain);
    if (error) return { ok: false, message: error };
    if (seen.has(email)) return { ok: false, message: `${email} is typed for two invigilators.` };
    seen.add(email);
  }
  return db.transaction(async (tx) => {
    const ids = rows.map((r) => r.id);
    const others = await tx.select({ id: supervisors.id, name: supervisors.name, email: supervisors.email }).from(supervisors);
    const clash = others.find((o) => o.email && seen.has(o.email) && !ids.includes(o.id));
    if (clash) return { ok: false as const, message: `${clash.email} already belongs to ${clash.name}.` };
    // Cleared first, so two people can swap emails without tripping the unique index.
    await tx.update(supervisors).set({ email: null }).where(inArray(supervisors.id, ids));
    for (const r of rows) {
      if (r.email) await tx.update(supervisors).set({ email: r.email }).where(and(eq(supervisors.id, r.id), isNull(supervisors.deletedAt)));
    }
    return { ok: true as const };
  });
}

export async function listAdmins(db: Db) {
  return db.select({ id: adminUsers.id, email: adminUsers.email }).from(adminUsers).orderBy(asc(adminUsers.email));
}

export async function addAdminEmail(db: Db, input: string, domain: string): Promise<Result> {
  const email = normalizeEmail(input);
  const error = schoolEmailError(email, domain);
  if (error) return { ok: false, message: error };
  if (await isAdminEmail(db, email)) return { ok: false, message: `${email} is already an admin.` };
  await db.insert(adminUsers).values({ email });
  return { ok: true };
}

export async function removeAdmin(db: Db, id: number): Promise<void> {
  await db.delete(adminUsers).where(eq(adminUsers.id, id));
}

async function isAdminEmail(db: Db, email: string): Promise<boolean> {
  const rows = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, email));
  return rows.length > 0;
}

async function supervisorByEmail(db: Db, email: string) {
  const [row] = await db
    .select({ id: supervisors.id, name: supervisors.name })
    .from(supervisors)
    .where(and(eq(supervisors.email, email), eq(supervisors.isActive, true), isNull(supervisors.deletedAt)));
  return row ?? null;
}

/**
 * The EASE user for a verified Synapse email, or null to refuse. Asking for
 * admin gives admin only; otherwise an invigilator sees their duties, and an
 * admin who doesn't invigilate goes to the admin pages.
 */
export async function findSynapseUser(db: Db, rawEmail: string, intent: SynapseIntent, name: string): Promise<AppUser | null> {
  const email = normalizeEmail(rawEmail);
  if (!email) return null;
  if (intent === "supervisor") {
    const sup = await supervisorByEmail(db, email);
    if (sup) return { id: `sup-${sup.id}`, role: "supervisor", supervisorId: sup.id, name: sup.name, synapseEmail: email };
  }
  if (await isAdminEmail(db, email)) return { id: "admin", role: "admin", name: name || email, synapseEmail: email };
  return null;
}

/** Re-checked on every page, so removing someone from a list ends their session. */
export async function stillAllowed(db: Db, user: AppUser): Promise<boolean> {
  if (user.role === "student") return true;
  // The admin password has no email. Invigilators only come in through Synapse.
  if (user.role === "admin") return !user.synapseEmail || isAdminEmail(db, user.synapseEmail);
  if (!user.synapseEmail) return false;
  return (await supervisorByEmail(db, user.synapseEmail))?.id === user.supervisorId;
}
