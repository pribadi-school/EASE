"use client";

import { useEffect, useRef, useState } from "react";
import { Buddy } from "./buddy";

/**
 * Shown when the report can't be submitted because the device can't reach
 * the server. The report stays saved on this device, so nothing is lost.
 */
export function NetworkErrorPopup({ onRetry, onClose, retrying }: { onRetry: () => void; onClose: () => void; retrying: boolean }) {
  const retry = useRef<HTMLButtonElement>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    retry.current?.focus();
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" role="alertdialog" aria-modal aria-labelledby="net-title" aria-describedby="net-text">
      <div className="thanks-card w-full max-w-sm overflow-hidden rounded-3xl border-2 border-navy bg-white text-center shadow-[6px_6px_0_#1f3a5f]">
        <div className="bg-accent-tint px-5 pt-5">
          <div className="mx-auto w-fit">
            <Buddy mood="worried" />
          </div>
        </div>
        <div className="px-5 pb-5 pt-4">
          <h2 id="net-title" className="text-xl font-extrabold text-ink">
            Network error
          </h2>
          <p id="net-text" className="mt-1 text-sm text-muted">
            Can&apos;t submit the report. Please check your internet connection.
          </p>
          <p className="mt-3 rounded-xl bg-canvas px-3 py-2 text-xs font-semibold text-[#14527f]">
            {online ? "Your report is saved on this device, so nothing is lost." : "You're offline. Your report is saved on this device, so nothing is lost."}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={retrying}
              className="h-11 rounded-xl border border-line bg-white text-sm font-semibold text-ink hover:bg-canvas disabled:opacity-60"
            >
              Close
            </button>
            <button
              ref={retry}
              type="button"
              onClick={onRetry}
              disabled={retrying}
              className="h-11 rounded-xl bg-primary text-sm font-bold text-white hover:bg-[#195d96] disabled:opacity-60"
            >
              {retrying ? "Trying…" : "Try again"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
