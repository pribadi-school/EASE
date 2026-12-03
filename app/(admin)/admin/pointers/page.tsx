import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listSubjectInfo } from "@/lib/db/repos/rules";
import { ARABIC, ARABIC_TURKISH } from "@/lib/domain/pointers";
import { Button, Card, Chip, Input, PageHeader } from "@/components/ui";
import { Flash } from "@/components/admin/flash";
import { savePointersAction } from "./actions";

export default async function PointersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await listSubjectInfo(getDb());
  const hasArabic = list.some((s) => s.subject === ARABIC);
  const hasArabicTurkish = list.some((s) => s.subject === ARABIC_TURKISH);
  // Arabic/Turkish (SMA) stores the Turkish link; its Arabic link is the SMP Arabic one.
  const label = (subject: string) => (subject === ARABIC_TURKISH ? "Turkish" : subject);
  const hint = (subject: string) =>
    subject === ARABIC_TURKISH
      ? "SMA Arabic/Turkish: Turkish link. The Arabic link comes from Arabic."
      : subject === ARABIC && hasArabicTurkish
        ? "SMP Arabic, and the Arabic link of SMA Arabic/Turkish"
        : null;
  const done = list.filter((s) => s.driveUrl);
  const missing = list.filter((s) => !s.driveUrl);
  return (
    <>
      <PageHeader title="Exam pointers (kisi-kisi)" subtitle={`${done.length} of ${list.length} links added. Paste each Google Drive link, then press Save all.`} />
      <Flash msg={sp.msg} err={sp.err} />
      {missing.length > 0 && (
        <Card title="Still missing" className="mb-4">
          <div className="flex flex-wrap gap-1.5">
            {missing.map((s) => (
              <Chip key={s.subjectId} tone="amber">
                {s.subject === ARABIC_TURKISH ? "Turkish (Arabic/Turkish)" : s.subject}
              </Chip>
            ))}
          </div>
        </Card>
      )}
      <form action={savePointersAction}>
        <Card>
          <ul className="divide-y divide-line">
            {hasArabicTurkish && !hasArabic && (
              <li className="grid items-center gap-2 py-3 sm:grid-cols-[220px_1fr_auto]">
                <label htmlFor="new_arabic" className="text-sm leading-tight font-semibold">
                  Arabic
                  <span className="block text-xs font-normal text-muted">Arabic link of SMA Arabic/Turkish</span>
                </label>
                <Input id="new_arabic" name="new_arabic" type="url" placeholder="https://drive.google.com/…" />
                <span className="hidden w-8 sm:block" />
              </li>
            )}
            {list.map((s) => (
              <li key={s.subjectId} className="grid items-center gap-2 py-3 sm:grid-cols-[220px_1fr_auto]">
                <label htmlFor={`url_${s.subjectId}`} className="text-sm leading-tight font-semibold">
                  {label(s.subject)}
                  {hint(s.subject) && <span className="block text-xs font-normal text-muted">{hint(s.subject)}</span>}
                </label>
                <Input id={`url_${s.subjectId}`} name={`url_${s.subjectId}`} type="url" defaultValue={s.driveUrl ?? ""} placeholder="https://drive.google.com/…" />
                {s.driveUrl ? (
                  <a href={s.driveUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary">
                    Open
                  </a>
                ) : (
                  <span className="hidden w-8 sm:block" />
                )}
              </li>
            ))}
          </ul>
        </Card>
        <div className="sticky bottom-3 z-10 mt-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur">
          <p className="text-xs text-muted">Empty a box to remove that link. Everything is saved together.</p>
          <Button variant="primary" size="lg">
            Save all
          </Button>
        </div>
      </form>
    </>
  );
}
