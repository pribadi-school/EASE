"use client";

import { useEffect } from "react";

/** Scrolls to the element with this id once, after the page loads (used after a form on a long page is submitted). */
export function ScrollTo({ id }: { id: string }) {
  useEffect(() => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [id]);
  return null;
}
