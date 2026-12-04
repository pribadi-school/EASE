"use client";

import { logoutAll } from "@/app/logout/actions";
import { SignOutIcon } from "@/components/ui";

/** Shown instead of a raw error when something fails (most often: the database can't be reached). */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-md rounded-[var(--radius-card)] border border-line bg-surface p-6 text-center shadow-sm">
        <h1 className="text-xl font-bold text-ink">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted">
          The app couldn&apos;t load this page. This usually means it can&apos;t reach its database for a moment. Your work is not lost. Try again in a few seconds; if it keeps
          happening, tell the exam officer.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button onClick={reset} className="h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-[#195d96]">
            Try again
          </button>
          <form action={logoutAll}>
            <button className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-semibold text-ink hover:bg-canvas">
              <SignOutIcon />
              Sign out
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
