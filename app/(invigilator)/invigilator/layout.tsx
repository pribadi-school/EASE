import type { ReactNode } from "react";
import { requireSupervisor } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { logout } from "@/app/logout/actions";
import { AppFrame, type NavItem } from "@/components/app-frame";
import { SignOutIcon } from "@/components/ui";

export const dynamic = "force-dynamic";

const NAV: NavItem[] = [
  { href: "/invigilator", label: "My schedule", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/invigilator/info", label: "Exam information", icon: "M9 5h10M9 12h10M9 19h10M5 5h.01M5 12h.01M5 19h.01" },
];

export default async function InvigilatorLayout({ children }: { children: ReactNode }) {
  const u = await requireSupervisor();
  const s = await getSettings(getDb());
  return (
    <AppFrame
      name={u.name}
      role={`Invigilator, ${s.exam_period_name}`}
      nav={NAV}
      width="lg"
      signOut={
        <form action={logout}>
          <button className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-white/15">
            <SignOutIcon />
            Sign out
          </button>
        </form>
      }
    >
      {children}
    </AppFrame>
  );
}
