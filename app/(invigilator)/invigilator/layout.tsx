import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireSupervisor } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { logout } from "@/app/logout/actions";

export const dynamic = "force-dynamic";

export default async function SupervisorLayout({ children }: { children: ReactNode }) {
  const u = await requireSupervisor();
  const s = await getSettings(getDb());
  return (
    <div className="min-h-dvh pb-20">
      <header className="no-print sticky top-0 z-30 bg-primary text-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-2.5">
          <Image src="/logo-pribadi.jpg" alt="" width={32} height={32} className="rounded-lg bg-white p-0.5" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-bold">{u.name}</p>
            <p className="text-[11px] opacity-85">Invigilator · {s.exam_period_name}</p>
          </div>
          <form action={logout}>
            <button className="rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-white/15">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-4">{children}</main>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto grid max-w-4xl grid-cols-2">
          <Link href="/invigilator" className="flex h-14 flex-col items-center justify-center text-xs font-semibold text-ink hover:text-primary">
            <svg viewBox="0 0 24 24" className="mb-0.5 size-5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
              <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />
            </svg>
            My schedule
          </Link>
          <Link href="/invigilator/info" className="flex h-14 flex-col items-center justify-center text-xs font-semibold text-ink hover:text-primary">
            <svg viewBox="0 0 24 24" className="mb-0.5 size-5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
              <path d="M9 5h10M9 12h10M9 19h10M5 5h.01M5 12h.01M5 19h.01" />
            </svg>
            Exam information
          </Link>
        </div>
      </nav>
    </div>
  );
}
