/** "Sign in with Synapse", the school's single sign-on (OpenID Connect). */
import type { Provider } from "next-auth/providers";

type Env = Record<string, string | undefined>;

/** Remembers for the trip to Synapse and back which button was pressed. */
export const SYNAPSE_AS_COOKIE = "ease-synapse-as";

/** The button appears only once the server has all three settings. */
export const synapseOn = (env: Env = process.env) => Boolean(env.SYNAPSE_ISSUER && env.SYNAPSE_CLIENT_ID && env.SYNAPSE_CLIENT_SECRET);

export function synapseProvider(env: Env): Provider & { id: string } {
  return {
    id: "synapse",
    name: "Synapse",
    type: "oidc",
    issuer: env.SYNAPSE_ISSUER,
    clientId: env.SYNAPSE_CLIENT_ID,
    clientSecret: env.SYNAPSE_CLIENT_SECRET,
    authorization: { params: { scope: "openid email profile" } },
    checks: ["pkce", "state", "nonce"],
  };
}
