import "server-only";
import { cookies } from "next/headers";
import { signIn } from "@/auth";
import type { SynapseIntent } from "@/lib/db/repos/access";
import { SYNAPSE_AS_COOKIE } from "./synapse";

/** Sends the person to Synapse. Never returns: signIn redirects. */
export async function startSynapse(as: SynapseIntent): Promise<void> {
  (await cookies()).set(SYNAPSE_AS_COOKIE, as, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/" });
  await signIn("synapse", { redirectTo: as === "admin" ? "/admin" : "/invigilator" });
}
