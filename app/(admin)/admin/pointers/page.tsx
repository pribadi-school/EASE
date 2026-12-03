import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listSubjectInfo } from "@/lib/db/repos/rules";
import { Button, Card, Chip, Input, PageHeader } from "@/components/ui";
import { Flash } from "@/components/admin/flash";
import { savePointersAction } from "./actions";

export default async function PointersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await listSubjectInfo(getDb());
  const done = list.filter((s) => s.driveUrl);
  const missing = list.filter((s) => !s.driveUrl);
  return (
    <>
      <PageHeader title="Exam pointers (kisi-kisi)" subtitle={`${done.length} of ${list.length} subjects uploaded. Paste each subject's Google Drive link, then press Save all.`} />
      <Flash msg={sp.msg} err={sp.err} />
      {missing.length > 0 && (
        <Card title="Still missing" className="mb-4">
          <div className="flex flex-wrap gap-1.5">
            {missing.map((s) => (
              <Chip key={s.subjectId} tone="amber">
                {s.subject}
              </Chip>
            ))}
          </div>
        </Card>
      )}
      <form action={savePointersAction}>
        <Card>
          <ul className="divide-y divide-line">
            {list.map((s) => (
              <li key={s.subjectId} className="grid items-center gap-2 py-3 sm:grid-cols-[200px_1fr_auto]">
                <label htmlFor={`url_${s.subjectId}`} className="text-sm font-semibold">
                  {s.subject}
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
          <p className="text-xs text-muted">Empty a box to remove that subject&apos;s link. Everything is saved together.</p>
          <Button variant="primary" size="lg">
            Save all
          </Button>
        </div>
      </form>
    </>
  );
}
