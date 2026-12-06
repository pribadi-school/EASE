"use client";

import { useEffect, useRef } from "react";

const MS = 5000;

/** A little blue buddy waving thank you. */
function Buddy() {
  return (
    <svg viewBox="0 0 120 120" className="size-32" aria-hidden>
      {/* floating hearts */}
      <path className="thanks-heart" style={{ animationDelay: "0s" }} d="M96 30c-2-4-8-3-8 1 0 3 4 6 8 9 4-3 8-6 8-9 0-4-6-5-8-1z" fill="#ef6b8a" />
      <path className="thanks-heart" style={{ animationDelay: "0.9s" }} d="M20 40c-1.5-3-6-2.2-6 .8 0 2.2 3 4.5 6 6.7 3-2.2 6-4.5 6-6.7 0-3-4.5-3.8-6-.8z" fill="#4fa3e0" />
      <g className="thanks-buddy">
        {/* shadow */}
        <ellipse cx="60" cy="110" rx="26" ry="4" fill="#1f3a5f" opacity="0.15" />
        {/* body */}
        <path d="M60 24c22 0 34 16 34 38 0 24-14 42-34 42S26 86 26 62c0-22 12-38 34-38z" fill="#4fa3e0" stroke="#1f3a5f" strokeWidth="3" />
        {/* belly shine */}
        <ellipse cx="48" cy="44" rx="7" ry="4" fill="#fff" opacity="0.55" transform="rotate(-25 48 44)" />
        {/* other arm */}
        <path d="M30 72c-5 2-7 7-6 11" stroke="#1f3a5f" strokeWidth="3" strokeLinecap="round" fill="none" />
        {/* happy closed eyes */}
        <path d="M44 60q5-6 10 0M66 60q5-6 10 0" stroke="#1f3a5f" strokeWidth="3" strokeLinecap="round" fill="none" />
        {/* cheeks */}
        <ellipse cx="42" cy="70" rx="5" ry="3" fill="#ef6b8a" opacity="0.6" />
        <ellipse cx="78" cy="70" rx="5" ry="3" fill="#ef6b8a" opacity="0.6" />
        {/* smile */}
        <path d="M52 72q8 9 16 0" stroke="#1f3a5f" strokeWidth="3" strokeLinecap="round" fill="#fff" />
        {/* waving arm */}
        <path className="thanks-arm" d="M88 66c6-4 10-12 9-19" stroke="#1f3a5f" strokeWidth="9" strokeLinecap="round" fill="none" />
        <path className="thanks-arm" d="M88 66c6-4 10-12 9-19" stroke="#4fa3e0" strokeWidth="5" strokeLinecap="round" fill="none" />
        {/* antenna */}
        <path d="M60 24c0-6 3-10 7-11" stroke="#1f3a5f" strokeWidth="3" strokeLinecap="round" fill="none" />
        <circle cx="68" cy="12" r="4" fill="#f5b400" stroke="#1f3a5f" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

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
            <Buddy />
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
