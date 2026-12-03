import { notFound, redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/auth/guards";
import { isStaffLoginSegment } from "@/lib/auth/paths";
import { getDb } from "@/lib/db/client";
import { listSupervisors } from "@/lib/db/repos/supervisors";
import { LoginShell } from "@/components/login-shell";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

/**
 * Sign-in for staff at /supervisorEASE: supervisors choose their name, the admin
 * enters a password. Any other single-word address is a normal "not found".
 */
export default async function StaffLoginPage({ params, searchParams }: { params: Promise<{ staffPath: string }>; searchParams: Promise<{ as?: string }> }) {
  if (!isStaffLoginSegment((await params).staffPath)) notFound();
  const u = await currentUser();
  if (u) redirect(homeFor(u.role));
  const sp = await searchParams;
  const supervisors = (await listSupervisors(getDb(), { activeOnly: true })).map((s) => ({ id: s.id, name: s.name }));
  return (
    <LoginShell title="Staff sign-in" subtitle="Supervisors choose their name. The admin enters a password.">
      <LoginForm supervisors={supervisors} initialTab={sp.as === "admin" ? "admin" : "supervisor"} />
    </LoginShell>
  );
}
