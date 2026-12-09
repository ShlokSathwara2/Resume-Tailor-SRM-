import "server-only";

import { cookies } from "next/headers";

import { SESSION_COOKIE } from "./constants";
import type { SessionUser } from "./types";

export { SESSION_COOKIE };

export async function getSessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function setSessionCookie(
  token: string,
  maxAge: number,
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

/**
 * The API is the authority on whether a token is valid. This only decodes the
 * public payload so the shell can greet the signed-in user without an extra
 * call. Never use this for authorization.
 */
export function readUserFromToken(token: string): SessionUser | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as {
      sub?: unknown;
      handle?: unknown;
      name?: unknown;
      owner?: unknown;
      onboarded?: unknown;
      onboarded_at?: unknown;
    };

    if (
      typeof decoded.sub !== "string" ||
      typeof decoded.handle !== "string" ||
      typeof decoded.name !== "string"
    ) {
      return null;
    }

    const onboardedAt =
      typeof decoded.onboarded_at === "string"
        ? decoded.onboarded_at
        : typeof decoded.onboarded === "string"
          ? decoded.onboarded
          : null;

    return {
      id: decoded.sub,
      handle: decoded.handle,
      display_name: decoded.name,
      is_owner: decoded.owner === true,
      onboarded_at: onboardedAt,
      onboarded:
        typeof decoded.onboarded === "boolean" ? decoded.onboarded : null,
    };
  } catch {
    return null;
  }
}
