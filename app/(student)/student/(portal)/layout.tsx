import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { logoutStudent } from "@/app/logout/actions";

export const dynamic = "force-dynamic";

const NAV = [
  { href: "/student", label: "Timetable", d: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/student/card", label: "Exam card", d: "M3 6h18v12H3zM7 10h4M7 14h6M16 10h2" },
  { href: "/student/pointers", label: "Pointers", d: "M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1" },
  { href: "/student/report-cheating", label: "Report", d: "M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" },
];

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const u = await requireStudent();
  const s = await getSettings(getDb());
  return (
    <div className="min-h-dvh pb-20">
      <header className="no-print sticky top-0 z-30 bg-primary text-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2.5">
          <Image src="/logo-pribadi.jpg" alt="" width={32} height={32} className="rounded-lg bg-white p-0.5" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-bold">{u.name}</p>
            <p className="text-[11px] opacity-85">Student · {s.exam_period_name}</p>
          </div>
          <form action={logoutStudent}>
            <button className="rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-white/15">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-4">{children}</main>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-4">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="flex h-14 flex-col items-center justify-center text-[11px] font-semibold text-ink hover:text-primary">
              <svg viewBox="0 0 24 24" className="mb-0.5 size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={n.d} />
              </svg>
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
