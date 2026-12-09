"use server";

import { redirect } from "next/navigation";

import { ApiError, login } from "@/lib/api";
import { setSessionCookie } from "@/lib/session";

export type LoginState = {
  error?: string;
};

const HANDLE_PATTERN = /^[a-z0-9][a-z0-9_-]{2,31}$/;
const CODE_PATTERN = /^\d{6}$/;

function safeNext(value: FormDataEntryValue | null): string {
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

function authFailure(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Invalid handle or code.";
    if (error.status === 429) {
      return "Too many attempts. Wait a few minutes, then try again.";
    }
    return error.message;
  }

  return "Can't reach the API. Make sure the backend is running, then try again.";
}

export async function loginAction(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const handle = String(formData.get("handle") ?? "")
    .trim()
    .toLowerCase();
  const code = String(formData.get("code") ?? "").trim();

  if (!HANDLE_PATTERN.test(handle)) {
    return {
      error:
        "Handle must be 3–32 characters: lowercase letters, numbers, underscores or hyphens, starting with a letter or number.",
    };
  }

  if (!CODE_PATTERN.test(code)) {
    return { error: "Your sign-in code must be exactly six digits." };
  }

  let session: Awaited<ReturnType<typeof login>>;
  try {
    session = await login(handle, code);
  } catch (error) {
    return { error: authFailure(error) };
  }

  await setSessionCookie(session.access_token, session.expires_in);
  redirect(
    session.user.onboarded_at ? safeNext(formData.get("next")) : "/onboarding",
  );
}
