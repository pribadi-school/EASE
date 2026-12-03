"use server";

import { signOut } from "@/auth";
import { STAFF_LOGIN, STUDENT_LOGIN } from "@/lib/auth/paths";

/** Admin and supervisors return to the staff sign-in page. */
export async function logout(): Promise<void> {
  await signOut({ redirectTo: STAFF_LOGIN });
}

/** Used by the error page, where the role isn't known: back to the site address. */
export async function logoutAll(): Promise<void> {
  await signOut({ redirectTo: STUDENT_LOGIN });
}

/** Students return to the student sign-in page. */
export async function logoutStudent(): Promise<void> {
  await signOut({ redirectTo: STUDENT_LOGIN });
}
