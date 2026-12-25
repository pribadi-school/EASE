import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { AppUser } from "./providers";
import { STAFF_LOGIN, STUDENT_LOGIN } from "./paths";

export function homeFor(role: AppUser["role"]): string {
  return role === "admin" ? "/admin" : role === "supervisor" ? "/invigilator" : "/student";
}

export async function currentUser(): Promise<AppUser | null> {
  const s = await auth();
  const u = s?.app ?? null;
  if (u && u.role !== "student" && u.synapseEmail) {
    const [{ getDb }, { stillAllowed }] = await Promise.all([import("@/lib/db/client"), import("@/lib/db/repos/access")]);
    if (!(await stillAllowed(getDb(), u))) return null;
  }
  return u;
}

async function requireRole<R extends AppUser["role"]>(role: R, loginPath: string): Promise<Extract<AppUser, { role: R }>> {
  const u = await currentUser();
  if (!u) redirect(loginPath);
  if (u.role !== role) redirect(homeFor(u.role));
  return u as Extract<AppUser, { role: R }>;
}

/** Every admin page, server action and route handler calls this first. */
export const requireAdmin = () => requireRole("admin", STAFF_LOGIN);
export const requireSupervisor = () => requireRole("supervisor", STAFF_LOGIN);
export const requireStudent = () => requireRole("student", STUDENT_LOGIN);

/** For route handlers: returns the user or null instead of redirecting. */
export async function userWithRole<R extends AppUser["role"]>(...roles: R[]): Promise<Extract<AppUser, { role: R }> | null> {
  const u = await currentUser();
  return u && (roles as string[]).includes(u.role) ? (u as Extract<AppUser, { role: R }>) : null;
}
