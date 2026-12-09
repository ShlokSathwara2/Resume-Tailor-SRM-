"use server";

import { ApiError, recover } from "@/lib/api";
import { setSessionCookie } from "@/lib/session";

export type RecoverState = {
  error?: string;
  recoveryCode?: string;
  handle?: string;
  next?: string;
};

const HANDLE_PATTERN = /^[a-z0-9][a-z0-9_-]{2,31}$/;
const CODE_PATTERN = /^\d{6}$/;

function normalizeRecoveryCode(value: string): string | null {
  const cleaned = value
    .toUpperCase()
    .replace(/[^A-Z2-9]/g, "")
    .slice(0, 12);
  if (cleaned.length !== 12) return null;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}-${cleaned.slice(8, 12)}`;
}

function authFailure(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Invalid handle or recovery code.";
    if (error.status === 429) {
      return "Too many attempts. Wait a few minutes, then try again.";
    }
    return error.message;
  }

  return "Can't reach the API. Make sure the backend is running, then try again.";
}

export async function recoverAction(
  _previous: RecoverState,
  formData: FormData,
): Promise<RecoverState> {
  const handle = String(formData.get("handle") ?? "")
    .trim()
    .toLowerCase();
  const recoveryCode = normalizeRecoveryCode(
    String(formData.get("recovery_code") ?? ""),
  );
  const newCode = String(formData.get("new_code") ?? "").trim();
  const confirm = String(formData.get("confirm_code") ?? "").trim();

  if (!HANDLE_PATTERN.test(handle)) {
    return {
      error:
        "Handle must be 3–32 characters: lowercase letters, numbers, underscores or hyphens, starting with a letter or number.",
    };
  }

  if (!recoveryCode) {
    return {
      error: "Recovery code must be 12 letters or numbers, like XXXX-XXXX-XXXX.",
    };
  }

  if (!CODE_PATTERN.test(newCode)) {
    return { error: "Your new sign-in code must be exactly six digits." };
  }

  if (newCode !== confirm) {
    return { error: "The two new six-digit codes do not match." };
  }

  let session: Awaited<ReturnType<typeof recover>>;
  try {
    session = await recover({
      handle,
      recovery_code: recoveryCode,
      new_code: newCode,
    });
  } catch (error) {
    return { error: authFailure(error) };
  }

  await setSessionCookie(session.access_token, session.expires_in);

  return {
    recoveryCode: session.recovery_code,
    handle: session.user.handle,
    next: session.user.onboarded_at ? "/resume" : "/onboarding",
  };
}
