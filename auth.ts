import NextAuth, { type Profile } from "next-auth";
import { buildProviders, type AppUser } from "@/lib/auth/providers";
import { isAllowedStudentEmail } from "@/lib/auth/student-email";
import { STAFF_LOGIN, STUDENT_LOGIN } from "@/lib/auth/paths";
import { SYNAPSE_AS_COOKIE } from "@/lib/auth/synapse";

declare module "next-auth" {
  interface Session {
    app?: AppUser;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    app?: AppUser;
  }
}

const domain = process.env.STUDENT_EMAIL_DOMAIN ?? "pribadidepok.sch.id";

async function repos() {
  const [{ getDb }, students] = await Promise.all([import("@/lib/db/client"), import("@/lib/db/repos/students")]);
  return { db: getDb(), ...students };
}

/** The EASE user behind a Synapse profile, with the button they pressed; null to refuse. */
async function synapseUser(profile: Profile | undefined) {
  const [{ getDb }, { findSynapseUser }, { cookies }] = await Promise.all([import("@/lib/db/client"), import("@/lib/db/repos/access"), import("next/headers")]);
  const intent = (await cookies()).get(SYNAPSE_AS_COOKIE)?.value === "admin" ? "admin" : "supervisor";
  // An address Synapse hasn't verified could be anybody's.
  const email = profile?.email_verified === true ? (profile.email ?? "") : "";
  return { intent, user: await findSynapseUser(getDb(), email, intent, profile?.name ?? "") };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: buildProviders(process.env),
  session: { strategy: "jwt", maxAge: 60 * 60 * 14 },
  // Only Google (students) can fail on the provider side; staff errors are handled in the login actions.
  pages: { signIn: STAFF_LOGIN, error: STUDENT_LOGIN },
  trustHost: true,
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "synapse") {
        const { intent, user } = await synapseUser(profile);
        if (user) return true;
        return `${STAFF_LOGIN}?error=${intent === "admin" ? "NotAdmin&as=admin" : "NotRegistered"}`;
      }
      if (account?.provider !== "google") return true;
      const email = profile?.email ?? "";
      if (!profile?.email_verified) return `${STUDENT_LOGIN}?error=StudentNotAllowed`;
      const { db, studentEmailExists } = await repos();
      const ok = await isAllowedStudentEmail(email, domain, (e) => studentEmailExists(db, e));
      return ok ? true : `${STUDENT_LOGIN}?error=StudentNotAllowed`;
    },
    async jwt({ token, user, account, profile }) {
      if (account?.provider === "synapse") {
        const { user } = await synapseUser(profile);
        token.app = user ?? undefined;
      } else if (account?.provider === "google" && profile?.email) {
        const { db, findStudentByEmail } = await repos();
        const s = await findStudentByEmail(db, profile.email);
        if (s) token.app = { id: `stu-${s.id}`, role: "student", studentId: s.id, nis: s.nis, name: s.name };
      } else if (user && "role" in user) {
        token.app = user as unknown as AppUser;
      }
      return token;
    },
    async session({ session, token }) {
      session.app = token.app;
      return session;
    },
  },
});
