import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { Button, Card, PageHeader, Textarea } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Flash } from "@/components/admin/flash";
import { RulesText } from "@/components/rules-text";
import { saveRulesAction } from "./actions";

const PARTS = [
  {
    which: "invigilator",
    title: "General rules for invigilators",
    hint: "Shown to invigilators under Exam information → General rules.",
  },
  {
    which: "student",
    title: "Exam rules for students",
    hint: "Shown to students on the Rules page. Students are asked whether they have read them; after you change the text they are asked again.",
  },
] as const;

export default async function ExamRulesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const s = await getSettings(getDb());
  return (
    <>
      <PageHeader
        title="Exam rules"
        subtitle="One rules text for invigilators and one for students. A line ending in “:” is a heading, “1.” starts a numbered rule, and a line starting with “a)” is a point under the rule above it."
      />
      <Flash msg={sp.msg} err={sp.err} />
      <div className="grid gap-5 xl:grid-cols-2">
        {PARTS.map((p) => {
          const text = p.which === "student" ? s.student_rules : s.invigilator_rules;
          return (
            <Card key={p.which} title={<span id={p.which}>{p.title}</span>}>
              <p className="mb-3 text-xs text-muted">{p.hint}</p>
              <form action={saveRulesAction} className="space-y-3">
                <input type="hidden" name="which" value={p.which} />
                <Textarea name="text" defaultValue={text} aria-label={p.title} className="min-h-96 font-mono text-[13px] leading-relaxed" spellCheck={false} />
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="primary">Save</Button>
                  <ConfirmButton name="reset" value="1" variant="ghost" message="Replace this text with the starting text? Your changes to it are lost." formNoValidate>
                    Restore the starting text
                  </ConfirmButton>
                </div>
              </form>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-primary">Preview</summary>
                <div className="mt-3 rounded-xl border border-line bg-canvas p-4">
                  <RulesText text={text} />
                </div>
              </details>
            </Card>
          );
        })}
      </div>
    </>
  );
}
