import Image from "next/image";
import Link from "next/link";
import { Notice } from "@/components/ui";
import { loginGoogle } from "./actions";

/** Students only ever sign in with their school Google account; there is no name list. */
export function StudentLoginForm(props: { googleEnabled: boolean; error?: string; devLink?: boolean }) {
  return (
    <div className="space-y-4">
      {props.error && <Notice tone="red">{props.error}</Notice>}
      {props.googleEnabled ? (
        <form action={loginGoogle}>
          <button className="flex h-14 w-full items-center justify-center gap-3 rounded-xl border-2 border-navy bg-primary px-4 text-base font-bold text-white shadow-[4px_4px_0_#1f3a5f] transition-[transform,box-shadow,background-color] hover:bg-[#195d96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-x-[3px] active:translate-y-[3px] active:shadow-[1px_1px_0_#1f3a5f]">
            <span className="grid size-8 place-items-center rounded-full bg-white">
              <Image src="/google-g.png" alt="" width={20} height={20} />
            </span>
            Continue with Google
          </button>
          <p className="mt-3 text-center text-xs text-muted">Use your @pribadidepok.sch.id account. No password or name to choose here: Google tells the app who you are.</p>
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
