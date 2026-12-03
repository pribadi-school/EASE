"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export type StudentLoginState = { error?: string };

/** Development only: pick a student from the list (the provider doesn't exist in production). */
export async function loginDevStudent(_: StudentLoginState, fd: FormData): Promise<StudentLoginState> {
  const studentId = String(fd.get("studentId") ?? "");
  if (!studentId) return { error: "Choose a student first." };
  try {
    await signIn("dev-student", { studentId, redirectTo: "/student" });
    return {};
  } catch (e) {
    if (e instanceof AuthError) return { error: "Couldn't sign in as that student." };
    throw e; // NEXT_REDIRECT on success
  }
}

export async function loginGoogle(): Promise<void> {
  await signIn("google", { redirectTo: "/student" });
}
