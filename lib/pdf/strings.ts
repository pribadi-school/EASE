import type { AbsenceReason, AttendanceStatus, ChecklistAnswer } from "@/lib/domain/types";

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function parts(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, dow };
}

/** "2026-12-09" → "Rabu, 9 Desember 2026" */
export function formatTanggalID(date: string): string {
  const p = parts(date);
  return `${HARI[p.dow]}, ${p.d} ${BULAN[p.m - 1]} ${p.y}`;
}

/** "2026-12-09" → "9 Desember 2026" */
export function formatTanggalPendek(date: string): string {
  const p = parts(date);
  return `${p.d} ${BULAN[p.m - 1]} ${p.y}`;
}

export function reasonID(r: AbsenceReason): string {
  return { sick: "Sakit", permission: "Izin", no_info: "Tanpa Keterangan", other: "Lainnya" }[r];
}

export function answerID(a: ChecklistAnswer): string {
  return { yes: "Ya", no: "Tidak", na: "Tidak berlaku" }[a];
}

export function statusID(s: AttendanceStatus): string {
  return s === "present" ? "Hadir" : "Tidak Hadir";
}

export const timeID = (t: string) => t.slice(0, 5).replace(":", ".");

/** "08:00","10:00" → "08.00 – 10.00 WIB" */
export function timeRangeID(a: string, b: string): string {
  return `${timeID(a)} – ${timeID(b)} WIB`;
}
