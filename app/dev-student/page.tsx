import { notFound, redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/auth/guards";
import { devStudentLoginOn } from "@/lib/auth/dev-student";
import { getDb } from "@/lib/db/client";
import { listStudents } from "@/lib/db/repos/students";
import { LoginShell } from "@/components/login-shell";
import { DevStudentForm } from "./dev-student-form";

export const dynamic = "force-dynamic";

/** Developer machine only: sign in as any student to test the student pages without Google. */
export default async function DevStudentPage() {
  if (!devStudentLoginOn()) notFound();
  const u = await currentUser();
  if (u) redirect(homeFor(u.role));
  const students = (await listStudents(getDb())).map((s) => ({ id: s.id, label: `${s.name} · ${s.className}` }));
  return (
    <LoginShell title="Test student sign-in" subtitle="Development only. Students on the real site sign in with Google and never see this page.">
      <DevStudentForm students={students} />
    </LoginShell>
  );
}
