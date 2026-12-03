import { redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/auth/guards";
import { devStudentLoginOn } from "@/lib/auth/dev-student";
import { LoginShell } from "@/components/login-shell";
import { StudentLoginForm } from "@/app/(student)/student/login/student-login-form";

export const dynamic = "force-dynamic";

/** The site address is the students' sign-in: they just sign in with their school email. */
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const u = await currentUser();
  if (u) redirect(homeFor(u.role));
  const sp = await searchParams;
  const error = sp.error
    ? "Use your school Google account (@pribadidepok.sch.id). If it still doesn't work, ask the exam officer to check your email on the participant list."
    : undefined;
  return (
    <LoginShell title="Student sign-in" subtitle="Sign in with your school email to see your timetable and exam card.">
      <StudentLoginForm googleEnabled={process.env.AUTH_GOOGLE_ENABLED === "true"} error={error} devLink={devStudentLoginOn()} />
    </LoginShell>
  );
}
