import { NextResponse } from "next/server";

import { ApiError, login } from "@/lib/api";
import { setSessionCookie } from "@/lib/session";

const HANDLE_PATTERN = /^[a-z0-9][a-z0-9_-]{2,31}$/;
const CODE_PATTERN = /^\d{6}$/;

function safeNext(value: unknown): string {
  if (typeof value !== "string") return "/resume";
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    [...value].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
  ) {
    return "/resume";
  }
  return value;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }

  const record =
    body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : {};
  const handle = String(record.handle ?? "")
    .trim()
    .toLowerCase();
  const code = String(record.code ?? "").trim();
  const next = safeNext(record.next);

  if (!HANDLE_PATTERN.test(handle)) {
    return NextResponse.json(
      {
        error:
          "Handle must be 3–32 characters: lowercase letters, numbers, underscores or hyphens, starting with a letter or number.",
      },
      { status: 400 },
    );
  }

  if (!CODE_PATTERN.test(code)) {
    return NextResponse.json(
      { error: "Your sign-in code must be exactly six digits." },
      { status: 400 },
    );
  }

  let session: Awaited<ReturnType<typeof login>>;
  try {
    session = await login(handle, code);
  } catch (error) {
    if (error instanceof ApiError) {
      const message =
        error.status === 401
          ? "Invalid handle or code."
          : error.status === 429
            ? "Too many attempts. Wait a few minutes, then try again."
            : error.message;
      return NextResponse.json({ error: message }, { status: error.status });
    }
    return NextResponse.json(
      {
        error:
          "Can't reach the API. Make sure the backend is running, then try again.",
      },
      { status: 503 },
    );
  }

  await setSessionCookie(session.access_token, session.expires_in);
  const userName =
    session.user.display_name?.trim() || session.user.handle || "traveler";
  const redirectTo = session.user.onboarded_at ? next : "/onboarding";

  return NextResponse.json({
    ok: true,
    userName,
    redirectTo,
  });
}
