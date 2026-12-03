import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listSubjectInfo } from "@/lib/db/repos/rules";
import { Button, Card, Chip, Input, Label, PageHeader, Textarea } from "@/components/ui";
import { Flash } from "@/components/admin/flash";
import { ScrollTo } from "@/components/admin/scroll-to";
import { saveExamInfoAction } from "./actions";

export default async function ExamInfoPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await listSubjectInfo(getDb());
  const withInfo = list.filter((s) => s.rules || s.allowedMaterials || s.prohibitedMaterials).length;
  const withCode = list.filter((s) => s.examCode).length;
  return (
    <>
      <PageHeader
        title="Exam information"
        subtitle={`${withInfo} of ${list.length} subjects have rules or tools filled in; ${withCode} have an exam code. Invigilators see this for the subjects in their own rooms. The exam code is never shown to students.`}
      />
      {sp.at && <ScrollTo id={sp.at} />}
      <div className="grid gap-4 xl:grid-cols-2">
        {list.map((s) => (
          <Card
            key={s.subjectId}
            title={<span id={`s${s.subjectId}`}>{s.subject}</span>}
            action={
              <span className="flex gap-1.5">
                {s.rules || s.allowedMaterials || s.prohibitedMaterials ? <Chip tone="green">Information added</Chip> : <Chip tone="amber">No information yet</Chip>}
                {s.examCode ? <Chip tone="blue">Code set</Chip> : <Chip>No code</Chip>}
              </span>
            }
          >
            {sp.at === `s${s.subjectId}` && <div className="mb-3"><Flash msg={sp.msg} err={sp.err} /></div>}
            <form action={saveExamInfoAction} className="space-y-3">
              <input type="hidden" name="subjectId" value={s.subjectId} />
              <div>
                <Label htmlFor={`rules-${s.subjectId}`}>Rules</Label>
                <Textarea id={`rules-${s.subjectId}`} name="rules" defaultValue={s.rules ?? ""} placeholder="One rule per line" className="min-h-24" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor={`allowed-${s.subjectId}`}>Allowed tools and materials</Label>
                  <Textarea id={`allowed-${s.subjectId}`} name="allowedMaterials" defaultValue={s.allowedMaterials ?? ""} placeholder="School Chromebook, pen, ruler…" />
                </div>
                <div>
                  <Label htmlFor={`prohibited-${s.subjectId}`}>Prohibited tools and materials</Label>
                  <Textarea id={`prohibited-${s.subjectId}`} name="prohibitedMaterials" defaultValue={s.prohibitedMaterials ?? ""} placeholder="Phones, smart watches, notes…" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
                <div>
                  <Label htmlFor={`code-${s.subjectId}`}>Exam password code</Label>
                  <Input id={`code-${s.subjectId}`} name="examCode" defaultValue={s.examCode ?? ""} autoComplete="off" spellCheck={false} className="font-mono" />
                  <p className="mt-1 text-xs text-muted">Shown only to the invigilators of rooms sitting this subject.</p>
                </div>
                <div>
                  <Label htmlFor={`dur-${s.subjectId}`}>Duration (minutes)</Label>
                  <Input id={`dur-${s.subjectId}`} name="durationMinutes" type="number" min={1} defaultValue={s.durationMinutes ?? ""} />
                </div>
              </div>
              <Button variant="primary">Save</Button>
            </form>
          </Card>
        ))}
      </div>
    </>
  );
}
