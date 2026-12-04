import Image from "next/image";
import type { ReactNode } from "react";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { listDays } from "@/lib/db/repos/timetable";
import { dateRangeLabel } from "@/lib/format";
import { ExamDoodles, ExamSheetArt, LoginIcon } from "@/components/login/art";

type Audience = "student" | "staff";

const FEATURES: Record<Audience, { label: string; text: string; icon: "calendar" | "card" | "book" | "clipboard" | "list"; bar: string }[]> = {
  student: [
    { label: "Timetable", text: "Your exams and your room", icon: "calendar", bar: "bg-primary-light" },
    { label: "Exam card", text: "Show it at the door", icon: "card", bar: "bg-accent" },
    { label: "Pointers", text: "Study guides per subject", icon: "book", bar: "bg-[#f6c443]" },
  ],
  staff: [
    { label: "My schedule", text: "Rooms and corridor duty", icon: "calendar", bar: "bg-primary-light" },
    { label: "Exam report", text: "Attendance and signature", icon: "clipboard", bar: "bg-accent" },
    { label: "Exam info", text: "Codes and rules per subject", icon: "list", bar: "bg-[#f6c443]" },
  ],
};

/**
 * Sign-in page frame shared by the staff page and the student page: a blue
 * banner with exam doodles (the left half on a wide screen, the top on a
 * phone) and the sign-in card in the sticker style of the banner's cards.
 */
export async function LoginShell({ title, subtitle, children, audience = "student" }: { title: string; subtitle: string; children: ReactNode; audience?: Audience }) {
  const db = getDb();
  const [s, days] = await Promise.all([getSettings(db), listDays(db)]);
  const range = days.length ? dateRangeLabel(days[0].date, days[days.length - 1].date) : "";

  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[1.08fr_1fr]">
      {/* Banner */}
      <section className="relative isolate overflow-hidden bg-primary px-5 pt-6 pb-10 text-white sm:px-8 lg:flex lg:min-h-dvh lg:flex-col lg:justify-between lg:p-10 xl:p-12">
        <ExamDoodles className="absolute inset-0 -z-10 text-white/[0.09]" />
        <div className="absolute -right-24 -bottom-28 -z-10 size-80 rounded-full bg-primary-light/35" aria-hidden />
        <div className="absolute right-20 -bottom-12 -z-10 hidden size-40 rounded-full border-[14px] border-accent/70 lg:block" aria-hidden />
        <ExamSheetArt className="pointer-events-none absolute top-8 right-8 hidden w-56 rotate-3 lg:block xl:top-10 xl:right-12 xl:w-72" />

        <div className="flex items-center gap-3">
          <Image src="/logo-pribadi.png" alt="Pribadi logo" width={52} height={52} priority className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]" />
          <div className="leading-none">
            <p className="text-xs font-bold tracking-wide">{s.wordmark_small}</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight">{s.wordmark_big}</p>
          </div>
        </div>

        <div className="mt-6 lg:mt-0">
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

        <div className="relative mt-7 lg:mt-0">

          <ul className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:max-w-xl">
            {FEATURES[audience].map((f) => (
              <li key={f.label} className="relative rounded-xl border-2 border-navy bg-white text-ink shadow-[4px_4px_0_#1f3a5f]">
                <span className={`block h-2 rounded-t-[10px] ${f.bar}`} aria-hidden />
                <span className="absolute -top-3.5 right-2 grid size-8 place-items-center rounded-lg border-2 border-navy bg-white text-primary shadow-[2px_2px_0_#1f3a5f]">
                  <LoginIcon name={f.icon} className="size-4" />
                </span>
                <div className="px-2.5 pt-2 pb-2.5 sm:px-3">
                  <p className="text-[13px] leading-tight font-extrabold text-navy sm:text-[15px]">{f.label}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted sm:text-xs">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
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
