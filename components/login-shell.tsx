import Image from "next/image";
import type { ReactNode } from "react";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { listDays } from "@/lib/db/repos/timetable";
import { dateRangeLabel } from "@/lib/format";
import { ExamDoodles, ExamSheetArt, LoginIcon } from "@/components/login/art";

type Audience = "student" | "staff";

/**
 * Sign-in page frame shared by the staff page and the student page: a blue
 * banner with exam doodles (the left half on a wide screen, the top on a
 * phone) and the sign-in card in a sticker style (navy outline, hard shadow).
 */
export async function LoginShell({ title, subtitle, children, audience = "student" }: { title: string; subtitle: string; children: ReactNode; audience?: Audience }) {
  const db = getDb();
  const [s, days] = await Promise.all([getSettings(db), listDays(db)]);
  const range = days.length ? dateRangeLabel(days[0].date, days[days.length - 1].date) : "";

  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[1.08fr_1fr]">
      {/* Banner */}
      <section className="relative isolate overflow-hidden bg-primary px-5 pt-6 pb-10 text-white sm:px-8 lg:flex lg:min-h-dvh lg:flex-col lg:p-10 xl:p-12">
        <ExamDoodles className="absolute inset-0 -z-10 text-white/[0.09]" />
        <div className="absolute -right-24 -bottom-28 -z-10 size-80 rounded-full bg-primary-light/35" aria-hidden />
        <div className="absolute -right-6 -bottom-20 -z-10 hidden size-40 rounded-full border-[14px] border-accent/70 lg:block" aria-hidden />
        {/* Above the text on a laptop screen; level with it, on the right, where the banner is wide enough. */}
        <ExamSheetArt className="pointer-events-none absolute top-12 right-8 hidden w-44 rotate-3 lg:block xl:top-14 xl:right-10 xl:w-48 2xl:top-[calc(50%+1.5rem)] 2xl:right-14 2xl:w-64 2xl:-translate-y-1/2" />

        <div className="flex items-center gap-3">
          <Image src="/logo-pribadi.png" alt="Pribadi logo" width={52} height={52} priority className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]" />
          <div className="leading-none">
            <p className="text-xs font-bold tracking-wide">{s.wordmark_small}</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight">{s.wordmark_big}</p>
          </div>
        </div>

        <div className="mt-6 lg:my-auto lg:max-w-[30rem] lg:pt-6">
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold ring-1 ring-white/25">
            {s.exam_period_name} · Semester {s.semester} · {s.academic_year}
          </p>
          <h1 className="text-[44px] leading-[0.95] font-extrabold tracking-tight [text-shadow:3px_3px_0_#1f3a5f] sm:text-6xl xl:text-7xl xl:[text-shadow:5px_5px_0_#1f3a5f]">
            EASE Exams
          </h1>
          <p className="mt-3 text-lg font-bold [text-shadow:1px_1px_0_#1f3a5f] sm:text-xl">Exam week, all in one place.</p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-white/95">
            {range && (
              <span className="inline-flex items-center gap-1.5">
                <LoginIcon name="calendar" className="size-4" />
                {range}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <LoginIcon name="pin" className="size-4" />
              Pribadi Bilingual Boarding School, Depok
            </span>
          </div>
        </div>
      </section>

      {/* Sign-in */}
      <section className="relative isolate flex items-start justify-center px-4 pt-0 pb-10 sm:px-8 lg:items-center lg:py-10">
        <ExamDoodles className="absolute inset-0 -z-10 text-navy/[0.06]" />
        <div className="-mt-5 w-full max-w-md lg:mt-0">
          <div className="rounded-2xl border-2 border-navy bg-white p-5 shadow-[6px_6px_0_#1f3a5f] sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent-tint text-accent">
                <LoginIcon name={audience === "student" ? "cap" : "badge"} className="size-6" />
              </span>
              <div>
                <h2 className="text-xl leading-tight font-extrabold text-ink">{title}</h2>
                <p className="text-sm text-muted">{subtitle}</p>
              </div>
            </div>
            {children}
          </div>
          <p className="mt-5 text-center text-xs text-muted">Exam Officer · Head of EASE, {s.school_name.replace(/\b(\w)(\w*)/g, (_, a: string, b: string) => a + b.toLowerCase())}</p>
        </div>
      </section>
    </main>
  );
}
