"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const KEY = "ease:rules-read";
const RULES_PATH = "/student/rules";

/** Remembers on this device that the student has read this version of the rules. */
export function markRulesRead(version: string) {
  try {
    localStorage.setItem(KEY, version);
  } catch {
    /* storage blocked: the student is simply asked again next time */
  }
}

function hasRead(version: string) {
  try {
    return localStorage.getItem(KEY) === version;
  } catch {
    return false;
  }
}

/**
 * Asks "Have you read the exam rules?" on the student pages until the student
 * answers Yes (on this device). Changing the rules text asks again.
 */
export function RulesPrompt({ version }: { version: string }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const yes = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpen(path !== RULES_PATH && !hasRead(version));
  }, [path, version]);
  useEffect(() => {
    if (open) yes.current?.focus();
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center" role="dialog" aria-modal aria-labelledby="rules-prompt-title">
      <div className="w-full max-w-sm rounded-2xl border-2 border-navy bg-white p-5 shadow-[6px_6px_0_#1f3a5f]">
        <span className="mb-3 grid size-12 place-items-center rounded-xl bg-accent-tint text-accent">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5" />
          </svg>
        </span>
        <h2 id="rules-prompt-title" className="text-lg font-extrabold text-ink">
          Have you read the exam rules?
        </h2>
        <p className="mt-1 text-sm text-muted">Please read them before your first exam: arriving on time, your exam card, your phone and bag, and leaving the room.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Link
            href={RULES_PATH}
            onClick={() => setOpen(false)}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-canvas"
          >
            Not yet
          </Link>
          <button
            ref={yes}
            type="button"
            onClick={() => {
              markRulesRead(version);
              setOpen(false);
              router.refresh();
            }}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-[#195d96]"
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}

/** At the bottom of the Rules page: "I have read the rules". */
export function RulesReadButton({ version }: { version: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => setDone(hasRead(version)), [version]);
  return done ? (
    <p className="flex items-center justify-center gap-2 rounded-xl bg-success-tint px-4 py-3 text-sm font-semibold text-[#1b5e20]">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m5 12 5 5 9-10" />
      </svg>
      You have read the exam rules. Good luck!
    </p>
  ) : (
    <button
      type="button"
      onClick={() => {
        markRulesRead(version);
        setDone(true);
      }}
      className="h-12 w-full rounded-xl border-2 border-navy bg-primary text-base font-bold text-white shadow-[4px_4px_0_#1f3a5f] hover:bg-[#195d96] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[1px_1px_0_#1f3a5f]"
    >
      I have read the rules
    </button>
  );
}
