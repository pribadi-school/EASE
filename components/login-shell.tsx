import Image from "next/image";
import type { ReactNode } from "react";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { listDays } from "@/lib/db/repos/timetable";
import { dateRangeLabel } from "@/lib/format";

/** Sign-in page frame shared by the staff page and the student page. */
export async function LoginShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const db = getDb();
  const [s, days] = await Promise.all([getSettings(db), listDays(db)]);
  const range = days.length ? dateRangeLabel(days[0].date, days[days.length - 1].date) : "";
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-white lg:flex">
        <div className="flex items-center gap-3">
          <Image src="/logo-pribadi.jpg" alt="Pribadi logo" width={52} height={52} className="rounded-xl bg-white p-1" />
          <div>
            <p className="text-sm/5 font-semibold opacity-90">{s.school_name.replace(/\b(\w)(\w*)/g, (_, a: string, b: string) => a + b.toLowerCase())}</p>
            <p className="text-xs opacity-75">SMP – SMA · Depok</p>
          </div>
        </div>
        <div>
          <p className="mb-3 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            {s.exam_period_name} · Semester {s.semester} · {s.academic_year}
          </p>
          <h1 className="text-4xl/tight font-bold">Exam week,<br />all in one place.</h1>
          {range && <p className="mt-3 max-w-md text-[15px] opacity-90">{range}</p>}
        </div>
        <div className="absolute -right-24 -bottom-24 size-80 rounded-full bg-primary-light/40" />
        <div className="absolute right-24 -bottom-10 size-40 rounded-full border-[14px] border-accent/70" />
        <p className="relative text-xs opacity-75">Exam Officer · Head of EASE</p>
      </section>

      <section className="flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <Image src="/logo-pribadi.jpg" alt="Pribadi logo" width={44} height={44} className="rounded-lg" />
            <div>
              <p className="text-sm font-bold text-ink">EASE Exams</p>
              <p className="text-xs text-muted">Pribadi Bilingual Boarding School</p>
            </div>
          </div>
          <h2 className="text-2xl font-bold text-ink">{title}</h2>
          <p className="mb-5 text-sm text-muted">{subtitle}</p>
          {children}
        </div>
      </section>
    </main>
  );
}
