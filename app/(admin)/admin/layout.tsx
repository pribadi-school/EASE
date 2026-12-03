import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { AdminShell } from "@/components/admin/shell";
import { logout } from "@/app/logout/actions";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const s = await getSettings(getDb());
  return (
    <AdminShell
      periodLabel={`${s.exam_period_name} · ${s.academic_year}`}
      signOut={
        <form action={logout}>
          <button className="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-muted hover:bg-canvas hover:text-ink">Sign out</button>
        </form>
      }
    >
      {children}
    </AdminShell>
  );
}
