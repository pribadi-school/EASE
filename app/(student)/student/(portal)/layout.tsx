import type { ReactNode } from "react";
import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { logoutStudent } from "@/app/logout/actions";
import { AppFrame, type NavItem } from "@/components/app-frame";
import { SignOutIcon } from "@/components/ui";
import { RulesPrompt } from "@/components/rules-prompt";
import { rulesVersion } from "@/lib/exam-rules";

export const dynamic = "force-dynamic";

const NAV: NavItem[] = [
  { href: "/student", label: "Timetable", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/student/card", label: "Exam card", icon: "M3 6h18v12H3zM7 10h4M7 14h6M16 10h2" },
  { href: "/student/pointers", label: "Pointers", icon: "M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1" },
  { href: "/student/rules", label: "Rules", icon: "M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5" },
  { href: "/student/report-cheating", label: "Report", icon: "M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" },
];

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const u = await requireStudent();
  const s = await getSettings(getDb());
  return (
    <AppFrame
      name={u.name}
      role={`Student, ${s.exam_period_name}`}
      nav={NAV}
      signOut={
        <form action={logoutStudent}>
          <button className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-white/15">
            <SignOutIcon />
            Sign out
          </button>
        </form>
      }
    >
      {children}
      <RulesPrompt version={rulesVersion(s.student_rules)} />
    </AppFrame>
  );
}
