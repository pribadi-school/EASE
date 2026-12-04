import Image from "next/image";
import QRCode from "qrcode";
import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getStudentHome } from "@/lib/db/repos/student-portal";
import { getSettings } from "@/lib/db/repos/settings";
import { PrintButton } from "./print-button";

export default async function ExamCard() {
  const u = await requireStudent();
  const db = getDb();
  const [h, s] = await Promise.all([getStudentHome(db, u.studentId), getSettings(db)]);
  const qr = await QRCode.toString(`EASE|${h.student.nis}|${s.exam_period_name}`, { type: "svg", margin: 0, color: { dark: "#1f3a5f", light: "#ffffff" } });

  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-sm overflow-hidden rounded-[22px] bg-white shadow-[0_8px_30px_rgba(31,58,95,0.15)] ring-1 ring-line print:shadow-none">
        <div className="relative overflow-hidden bg-primary px-5 pt-5 pb-14 text-white">
          <div className="absolute -top-10 -right-10 size-36 rounded-full bg-primary-light/50" />
          <div className="absolute right-16 -bottom-8 size-20 rounded-full border-[10px] border-accent/80" />
          <div className="relative flex items-center gap-3">
            <Image src="/logo-pribadi.png" alt="School logo" width={46} height={46} className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]" />
            <div className="leading-tight">
              <p className="text-[11px] font-semibold tracking-wide uppercase opacity-90">Digital exam card</p>
              <p className="text-sm font-bold">Pribadi Bilingual Boarding School</p>
            </div>
          </div>
        </div>
        <div className="-mt-10 px-5 pb-5">
          <div className="relative rounded-2xl bg-white p-4 shadow-sm ring-1 ring-line">
            <p className="text-xs font-semibold text-muted">
              {s.exam_period_name} · Semester {s.semester} · {s.academic_year}
            </p>
            <p className="mt-1 text-xl/tight font-bold text-ink">{h.student.name}</p>
            <p className="font-mono text-sm text-muted">NIS {h.student.nis}</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-canvas p-2">
                <p className="text-[10px] font-semibold text-muted uppercase">Level</p>
                <p className="font-bold">{h.student.level}</p>
              </div>
              <div className="rounded-xl bg-canvas p-2">
                <p className="text-[10px] font-semibold text-muted uppercase">Grade</p>
                <p className="font-bold">{h.student.grade}</p>
              </div>
              <div className="rounded-xl bg-canvas p-2">
                <p className="text-[10px] font-semibold text-muted uppercase">Class</p>
                <p className="font-bold">{h.student.className}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-primary-tint p-3">
              <div>
                <p className="text-[10px] font-semibold text-[#14527f] uppercase">Exam room</p>
                <p className="text-3xl font-bold text-primary">{h.room.number}</p>
                <p className="text-xs font-semibold text-accent">{h.room.gender === "PUTRI" ? "Putri" : "Putra"}</p>
              </div>
              <div className="size-24 rounded-lg bg-white p-1.5" dangerouslySetInnerHTML={{ __html: qr }} aria-label={`QR code for NIS ${h.student.nis}`} />
            </div>
          </div>
          <p className="mt-3 text-center text-[11px] text-muted">Show this card to your invigilator at the start of every exam.</p>
        </div>
      </div>
      <div className="no-print flex justify-center">
        <PrintButton />
      </div>
    </div>
  );
}
