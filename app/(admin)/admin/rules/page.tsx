import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/guards";

/** Old address of the exam information page. */
export default async function OldRulesPage() {
  await requireAdmin();
  redirect("/admin/info");
}
