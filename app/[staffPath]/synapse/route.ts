import { redirect } from "next/navigation";
import { STAFF_LOGIN, isStaffLoginSegment } from "@/lib/auth/paths";
import { synapseOn } from "@/lib/auth/synapse";
import { startSynapse } from "@/lib/auth/synapse-start";

export const dynamic = "force-dynamic";

/** /invigilatorEASE/synapse: the address the EASE tile in Synapse opens. */
export async function GET(_: Request, { params }: { params: Promise<{ staffPath: string }> }) {
  if (!isStaffLoginSegment((await params).staffPath)) return new Response("Not found", { status: 404 });
  if (!synapseOn()) redirect(STAFF_LOGIN);
  await startSynapse("supervisor");
}
