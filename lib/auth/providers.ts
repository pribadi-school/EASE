import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import type { Provider } from "next-auth/providers";
import { verifyPassword } from "./passwords";
import { synapseOn, synapseProvider } from "./synapse";

/** synapseEmail is set when the person signed in through Synapse (see lib/db/repos/access.ts). */
export type AppUser =
  | { id: string; role: "admin"; name: string; synapseEmail?: string }
  | { id: string; role: "supervisor"; supervisorId: number; name: string; synapseEmail?: string }
  | { id: string; role: "student"; studentId: number; nis: string; name: string };

type Env = Record<string, string | undefined>;

function withId(id: string, p: Provider): Provider & { id: string } {
  return { ...(p as object), id } as Provider & { id: string };
}

async function db() {
  const { getDb } = await import("@/lib/db/client");
  return getDb();
}

export function buildProviders(env: Env): (Provider & { id: string })[] {
  const list: (Provider & { id: string })[] = [
    withId("admin", Credentials({
      id: "admin",
      name: "Admin",
      credentials: { password: { type: "password" } },
      async authorize(c) {
        const { effectiveAdminHash } = await import("./admin-password");
        const hash = await effectiveAdminHash(await db(), env.ADMIN_PASSWORD_HASH);
        const ok = await verifyPassword(String(c?.password ?? ""), hash);
        return ok ? ({ id: "admin", role: "admin", name: "Exam Officer" } satisfies AppUser) : null;
      },
    })),
    // Supervisors only pick their name (no password), to keep exam day quick.
    // Every save and submit is logged with the device that made it.
    withId("supervisor", Credentials({
      id: "supervisor",
      name: "Invigilator",
      credentials: { supervisorId: { type: "text" } },
      async authorize(c) {
        const supervisorId = Number(c?.supervisorId);
        if (!Number.isInteger(supervisorId) || supervisorId <= 0) return null;
        const { findActiveSupervisor } = await import("@/lib/db/repos/supervisors");
        const sup = await findActiveSupervisor(await db(), supervisorId);
        return sup ? ({ id: `sup-${sup.id}`, role: "supervisor", supervisorId: sup.id, name: sup.name } satisfies AppUser) : null;
      },
    })),
  ];

  if (synapseOn(env)) list.push(synapseProvider(env));

  if (env.AUTH_GOOGLE_ENABLED === "true") {
    list.push(
      withId("google", Google({
        clientId: env.AUTH_GOOGLE_ID,
        clientSecret: env.AUTH_GOOGLE_SECRET,
        authorization: { params: { hd: env.STUDENT_EMAIL_DOMAIN ?? "pribadidepok.sch.id", prompt: "select_account" } },
      })),
    );
  }

  if (env.NODE_ENV !== "production" && env.DEV_STUDENT_LOGIN === "true") {
    list.push(
      withId("dev-student", Credentials({
        id: "dev-student",
        name: "Student (development only)",
        credentials: { studentId: { type: "text" } },
        async authorize(c) {
          const studentId = Number(c?.studentId);
          if (!Number.isInteger(studentId) || studentId <= 0) return null;
          const { findStudentById } = await import("@/lib/db/repos/students");
          const s = await findStudentById(await db(), studentId);
          return s ? ({ id: `stu-${s.id}`, role: "student", studentId: s.id, nis: s.nis, name: s.name } satisfies AppUser) : null;
        },
      })),
    );
  }
  return list;
}
