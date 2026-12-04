import { notFound, redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/auth/guards";
import { STAFF_LOGIN, isOldStaffLoginSegment, isStaffLoginSegment } from "@/lib/auth/paths";
import { getDb } from "@/lib/db/client";
import { listSupervisors } from "@/lib/db/repos/supervisors";
import { LoginShell } from "@/components/login-shell";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

/**
 * Sign-in for staff at /invigilatorEASE: invigilators choose their name, the admin
 * enters a password. The old /supervisorEASE address forwards here; any other
 * single-word address is a normal "not found".
 */
export default async function StaffLoginPage({ params, searchParams }: { params: Promise<{ staffPath: string }>; searchParams: Promise<{ as?: string }> }) {
  const segment = (await params).staffPath;
  const sp = await searchParams;
  if (isOldStaffLoginSegment(segment)) redirect(sp.as === "admin" ? `${STAFF_LOGIN}?as=admin` : STAFF_LOGIN);
  if (!isStaffLoginSegment(segment)) notFound();
  const u = await currentUser();
  if (u) redirect(homeFor(u.role));
  const supervisors = (await listSupervisors(getDb(), { activeOnly: true })).map((s) => ({ id: s.id, name: s.name }));
  return (
    <LoginShell audience="staff" title="Staff sign-in" subtitle="Invigilators choose their name. The admin enters a password.">
      <LoginForm supervisors={supervisors} initialTab={sp.as === "admin" ? "admin" : "supervisor"} />
    </LoginShell>
  );
}
