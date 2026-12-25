import type { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { STAFF_LOGIN } from "@/lib/auth/paths";

export const { POST } = handlers;

/** Auth.js sends failures to the student page; a failed Synapse sign-in belongs on the staff page. */
export async function GET(req: NextRequest) {
  const res = await handlers.GET(req);
  const to = res.headers.get("location");
  if (req.nextUrl.pathname.endsWith("/callback/synapse") && to) {
    const target = new URL(to, req.url);
    if (target.pathname === "/" && target.searchParams.has("error")) {
      const headers = new Headers(res.headers);
      headers.set("location", new URL(`${STAFF_LOGIN}?error=SynapseFailed`, target).toString());
      return new Response(null, { status: res.status, headers });
    }
  }
  return res;
}
