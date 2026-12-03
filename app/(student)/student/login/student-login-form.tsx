import Link from "next/link";
import { Button, Notice } from "@/components/ui";
import { loginGoogle } from "./actions";

/** Students only ever sign in with their school Google account; there is no name list. */
export function StudentLoginForm(props: { googleEnabled: boolean; error?: string; devLink?: boolean }) {
  return (
    <div className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
      {props.error && <Notice tone="red">{props.error}</Notice>}
      {props.googleEnabled ? (
        <form action={loginGoogle}>
          <Button variant="primary" size="lg" className="w-full">
            Sign in with your school Google account
          </Button>
          <p className="mt-2 text-center text-xs text-muted">Use your @pribadidepok.sch.id account. No password or name to choose here: Google tells the app who you are.</p>
        </form>
      ) : (
        <Notice tone="amber">Student sign-in opens once the school Google accounts are connected.</Notice>
      )}
      {props.devLink && (
        <p className="border-t border-dashed border-line pt-3 text-center text-xs text-muted">
          Developer machine only:{" "}
          <Link href="/dev-student" className="font-semibold text-warning hover:underline">
            sign in as a test student
          </Link>
        </p>
      )}
    </div>
  );
}
