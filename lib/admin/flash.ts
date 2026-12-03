import { redirect } from "next/navigation";

/** Redirect back to a page with a short success or error message in the URL (before any #anchor). */
export function backWith(path: string, kind: "msg" | "err", text: string): never {
  const [base, hash] = path.split("#");
  const sep = base.includes("?") ? "&" : "?";
  redirect(`${base}${sep}${kind}=${encodeURIComponent(text)}${hash ? `#${hash}` : ""}`);
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const num = (fd: FormData, k: string) => Number(fd.get(k));
