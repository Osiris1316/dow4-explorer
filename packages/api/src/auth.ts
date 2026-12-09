// Cloudflare Access check. Access already stops anyone not signed in at the edge; checking the token
// here as well keeps the API closed if Access is ever switched off or misconfigured.
import { createRemoteJWKSet, jwtVerify } from "jose";

export interface AuthEnv {
  TEAM_DOMAIN?: string; // https://<team>.cloudflareaccess.com
  POLICY_AUD?: string; // the Access application's audience tag
  ALLOW_NO_AUTH?: string; // local development only, from .dev.vars
}

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

export type AuthResult = { ok: true; email: string } | { ok: false; status: number; error: string };

export async function checkAccess(req: Request, env: AuthEnv): Promise<AuthResult> {
  if (env.ALLOW_NO_AUTH === "1") return { ok: true, email: "local" };
  if (!env.TEAM_DOMAIN || !env.POLICY_AUD) {
    return { ok: false, status: 503, error: "Sign-in is not set up yet: TEAM_DOMAIN and POLICY_AUD are missing." };
  }
  const token = req.headers.get("cf-access-jwt-assertion");
  if (!token) return { ok: false, status: 401, error: "Not signed in." };
  const domain = env.TEAM_DOMAIN.replace(/\/+$/, "");
  let jwks = keySets.get(domain);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${domain}/cdn-cgi/access/certs`));
    keySets.set(domain, jwks);
  }
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: domain, audience: env.POLICY_AUD });
    return { ok: true, email: String(payload.email ?? "") };
  } catch {
    return { ok: false, status: 403, error: "The sign-in token was not valid." };
  }
}
