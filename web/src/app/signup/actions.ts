"use server";

import { ApiError, signup } from "@/lib/api";
import { setSessionCookie } from "@/lib/session";

export type SignupState = {
  error?: string;
  recoveryCode?: string;
  handle?: string;
  next?: string;
};

const HANDLE_PATTERN = /^[a-z0-9][a-z0-9_-]{2,31}$/;
const CODE_PATTERN = /^\d{6}$/;

function authFailure(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return error.message;
    if (error.status === 409) return "That handle is already taken.";
    if (error.status === 422) return error.message;
    if (error.status === 429) {
      return "Too many attempts. Wait a few minutes, then try again.";
    }
    return error.message;
  }

  return "Can't reach the API. Make sure the backend is running, then try again.";
}

export async function signupAction(
  _previous: SignupState,
  formData: FormData,
): Promise<SignupState> {
  const handle = String(formData.get("handle") ?? "")
    .trim()
    .toLowerCase();
  const displayName = String(formData.get("display_name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const confirm = String(formData.get("confirm_code") ?? "").trim();
  const inviteCode = String(formData.get("invite_code") ?? "").trim();
  const ownerSetupCode = String(
    formData.get("owner_setup_code") ?? "",
  ).trim();

  if (!HANDLE_PATTERN.test(handle)) {
    return {
      error:
        "Handle must be 3–32 characters: lowercase letters, numbers, underscores or hyphens, starting with a letter or number.",
    };
  }

  if (!displayName) {
    return { error: "Add the name you want the workspace to greet you by." };
  }

  if (displayName.length > 80) {
    return { error: "Display name must be 80 characters or fewer." };
  }

  if (!CODE_PATTERN.test(code)) {
    return { error: "Your sign-in code must be exactly six digits." };
  }

  if (code !== confirm) {
    return { error: "The two six-digit codes do not match." };
  }

  let session: Awaited<ReturnType<typeof signup>>;
  try {
    session = await signup({
      handle,
      display_name: displayName,
      code,
      ...(inviteCode ? { invite_code: inviteCode } : {}),
      ...(ownerSetupCode ? { owner_setup_code: ownerSetupCode } : {}),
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
