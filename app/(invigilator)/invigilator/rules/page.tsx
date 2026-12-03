import { redirect } from "next/navigation";
import { requireSupervisor } from "@/lib/auth/guards";

/** Old address of the exam information page. */
export default async function OldRulesPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  await requireSupervisor();
  const { day } = await searchParams;
  redirect(day ? `/invigilator/info?day=${encodeURIComponent(day)}` : "/invigilator/info");
}
