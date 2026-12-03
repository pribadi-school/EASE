import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listSubjectInfo } from "@/lib/db/repos/rules";
import { Button, Card, Chip, PageHeader, Textarea } from "@/components/ui";
import { Flash } from "@/components/admin/flash";
import { ScrollTo } from "@/components/admin/scroll-to";
import { saveExamInfoAction } from "./actions";

export default async function ExamInfoPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await listSubjectInfo(getDb());
  const filled = list.filter((s) => s.info).length;
  return (
    <>
      <PageHeader
        title="Exam information"
        subtitle={`${filled} of ${list.length} subjects have information. Paste the message for each subject (rules, exam password code, reminders). Invigilators see it only for the subjects in their own rooms; students never see it.`}
      />
      {sp.at && <ScrollTo id={sp.at} />}
      <div className="grid gap-4 xl:grid-cols-2">
        {list.map((s) => (
          <Card
            key={s.subjectId}
            title={<span id={`s${s.subjectId}`}>{s.subject}</span>}
            action={s.info ? <Chip tone="green">Information added</Chip> : <Chip tone="amber">No information yet</Chip>}
          >
            {sp.at === `s${s.subjectId}` && (
              <div className="mb-3">
                <Flash msg={sp.msg} err={sp.err} />
              </div>
            )}
            <form action={saveExamInfoAction} className="space-y-3">
              <input type="hidden" name="subjectId" value={s.subjectId} />
              <Textarea
                name="info"
                aria-label={`Information for ${s.subject}`}
                defaultValue={s.info}
                placeholder={"Paste the information for the invigilators here, for example:\nExam password code: …\nRules: …\nAllowed: …"}
                className="min-h-40"
                spellCheck={false}
              />
              <Button variant="primary">Save</Button>
            </form>
          </Card>
        ))}
      </div>
    </>
  );
}
