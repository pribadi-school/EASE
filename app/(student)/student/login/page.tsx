import { redirect } from "next/navigation";

/** Old student sign-in address: students now sign in at the site address itself. */
export default function OldStudentLogin() {
  redirect("/");
}
