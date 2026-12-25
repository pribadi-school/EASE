"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { startSynapse } from "@/lib/auth/synapse-start";

export type LoginState = { error?: string };

async function attempt(provider: string, data: Record<string, string>, redirectTo: string, message: string): Promise<LoginState> {
  try {
    await signIn(provider, { ...data, redirectTo });
    return {};
  } catch (e) {
    if (e instanceof AuthError) return { error: message };
    throw e; // NEXT_REDIRECT on success
  }
}

export async function loginAdmin(_: LoginState, fd: FormData): Promise<LoginState> {
  return attempt("admin", { password: String(fd.get("password") ?? "") }, "/admin", "That password isn't right. Try again.");
}

/** Supervisors sign in with their name only. */
export async function loginSupervisor(_: LoginState, fd: FormData): Promise<LoginState> {
  const supervisorId = String(fd.get("supervisorId") ?? "");
  if (!supervisorId) return { error: "Choose your name first." };
  return attempt("supervisor", { supervisorId }, "/invigilator", "Couldn't sign you in. Choose your name again.");
}

export async function loginSynapse(fd: FormData): Promise<void> {
  await startSynapse(fd.get("as") === "admin" ? "admin" : "supervisor");
}
