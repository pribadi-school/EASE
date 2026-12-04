import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { countNewCheatingReports } from "@/lib/db/repos/cheating";
import { AdminShell } from "@/components/admin/shell";
import { logout } from "@/app/logout/actions";
import { SignOutIcon } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const db = getDb();
  const [s, newCheating] = await Promise.all([getSettings(db), countNewCheatingReports(db)]);
  return (
    <AdminShell
      periodLabel={`${s.exam_period_name} · ${s.academic_year}`}
      badges={{ "/admin/cheating": newCheating }}
      signOut={
        <form action={logout}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-muted hover:bg-canvas hover:text-ink">
            <SignOutIcon className="size-[18px]" />
            Sign out
          </button>
        </form>
      }
    >
      {children}
    </AdminShell>
  );
}
