import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { rulesVersion } from "@/lib/exam-rules";
import { Card } from "@/components/ui";
import { RulesText } from "@/components/rules-text";
import { RulesReadButton } from "@/components/rules-prompt";

export default async function StudentRules() {
  await requireStudent();
  const s = await getSettings(getDb());
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-ink sm:text-2xl">Exam rules</h1>
        <p className="text-sm text-muted">Read these before your first exam. They apply to every exam this week.</p>
      </div>
      <Card>
        <RulesText text={s.student_rules} />
      </Card>
      <RulesReadButton version={rulesVersion(s.student_rules)} />
    </div>
  );
}
