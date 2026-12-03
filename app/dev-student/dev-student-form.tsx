"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Notice, Select } from "@/components/ui";
import { loginDevStudent, type StudentLoginState } from "@/app/(student)/student/login/actions";

export function DevStudentForm({ students }: { students: { id: number; label: string }[] }) {
  const [state, action, pending] = useActionState<StudentLoginState, FormData>(loginDevStudent, {});
  return (
    <form action={action} className="space-y-3 rounded-[var(--radius-card)] border border-dashed border-warning/50 bg-surface p-5 shadow-sm">
      <p className="text-xs font-semibold text-warning">Development only. Turned off in production.</p>
      <Select name="studentId" defaultValue="" required aria-label="Test student">
        <option value="" disabled>
          Choose a student
        </option>
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </Select>
      {state.error && <Notice tone="red">{state.error}</Notice>}
      <Button className="w-full" disabled={pending}>
        Continue as this student
      </Button>
      <p className="text-center text-xs">
        <Link href="/" className="text-muted hover:underline">
          ← Back to the real sign-in page
        </Link>
      </p>
    </form>
  );
}
