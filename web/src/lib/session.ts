import "server-only";

import { cookies } from "next/headers";

import { SESSION_COOKIE } from "./constants";

export { SESSION_COOKIE };

export async function getSessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/**
 * The API is the authority on whether a token is valid. This only decodes the
 * public payload so the shell can greet the single user without an extra call.
 */
export function readEmailFromToken(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { email?: unknown };
    return typeof decoded.email === "string" ? decoded.email : null;
  } catch {
    return null;
  }
}
