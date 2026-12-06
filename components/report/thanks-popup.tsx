"use client";

import { useEffect, useRef } from "react";
import { Buddy } from "./buddy";

const MS = 5000;

/**
 * Shown when a report is submitted: thanks the invigilator, then calls
 * onDone after 5 seconds (or straight away on the button).
 */
export function ThanksPopup({ onDone }: { onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    button.current?.focus();
    const t = window.setTimeout(() => done.current(), MS);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" role="dialog" aria-modal aria-labelledby="thanks-title" aria-describedby="thanks-text">
      <div className="thanks-card w-full max-w-sm overflow-hidden rounded-3xl border-2 border-navy bg-white text-center shadow-[6px_6px_0_#1f3a5f]">
        <div className="bg-primary-tint px-5 pt-5">
          <div className="mx-auto w-fit">
            <Buddy mood="happy" />
          </div>
        </div>
        <div className="px-5 pb-5 pt-4">
          <h2 id="thanks-title" className="text-xl font-extrabold text-ink">
            Thank you for invigilating!
          </h2>
          <p id="thanks-text" className="mt-1 text-sm text-muted">
            Your report is submitted. Taking you back to My schedule…
          </p>
          <button
            ref={button}
            type="button"
            onClick={() => done.current()}
            className="mt-4 h-11 w-full rounded-xl bg-primary text-sm font-bold text-white hover:bg-[#195d96]"
          >
            Back to My schedule
          </button>
        </div>
        <div className="h-1.5 bg-primary-tint">
          <div className="thanks-countdown h-full bg-primary" style={{ ["--thanks-ms" as string]: `${MS}ms` }} />
        </div>
      </div>
    </div>
  );
}
