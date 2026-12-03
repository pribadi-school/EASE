import NextAuth from "next-auth";
import { buildProviders, type AppUser } from "@/lib/auth/providers";
import { isAllowedStudentEmail } from "@/lib/auth/student-email";
import { STAFF_LOGIN, STUDENT_LOGIN } from "@/lib/auth/paths";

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

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: buildProviders(process.env),
  session: { strategy: "jwt", maxAge: 60 * 60 * 14 },
  // Only Google (students) can fail on the provider side; staff errors are handled in the login actions.
  pages: { signIn: STAFF_LOGIN, error: STUDENT_LOGIN },
  trustHost: true,
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      const email = profile?.email ?? "";
      if (!profile?.email_verified) return `${STUDENT_LOGIN}?error=StudentNotAllowed`;
      const { db, studentEmailExists } = await repos();
      const ok = await isAllowedStudentEmail(email, domain, (e) => studentEmailExists(db, e));
      return ok ? true : `${STUDENT_LOGIN}?error=StudentNotAllowed`;
    },
    async jwt({ token, user, account, profile }) {
      if (account?.provider === "google" && profile?.email) {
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
