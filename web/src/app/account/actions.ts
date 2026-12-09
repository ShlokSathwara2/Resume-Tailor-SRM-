"use server";

import { ApiError, createInvite, deleteAccount } from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import { redirect } from "next/navigation";

export type InviteState = {
  error?: string;
  code?: string;
  expiresAt?: string;
};

export type DeleteAccountState = {
  error?: string;
};

export async function deleteAccountAction(
  _previous: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const token = await getSessionToken();
  if (!token) {
    return { error: "Your session expired. Sign in again." };
  }

  const code = String(formData.get("code") ?? "").trim();
  const confirmHandle = String(formData.get("confirm_handle") ?? "")
    .trim()
    .toLowerCase();
  if (!/^\d{6}$/.test(code)) {
    return { error: "Enter your six-digit sign-in code." };
  }
  if (!confirmHandle) {
    return { error: "Type your handle to confirm deletion." };
  }

  try {
    await deleteAccount(token, code, confirmHandle);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        return { error: "The code is incorrect. Nothing was deleted." };
      }
      if (error.status === 403) {
        return { error: error.message };
      }
      return { error: error.message };
    }
    return {
      error:
        "Can't reach the API. Make sure the backend is running, then try again.",
    };
  }

  redirect("/logout?deleted=1");
}

export async function createInviteAction(): Promise<InviteState> {
  const token = await getSessionToken();
  if (!token) {
    return { error: "Your session expired. Sign in again." };
  }

  try {
    const invite = await createInvite(token);
    return { code: invite.code, expiresAt: invite.expires_at };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        return { error: "Your session expired. Sign in again." };
      }
      if (error.status === 403) {
        return { error: "Only the owner account can create invite codes." };
      }
      return { error: error.message };
    }
    return {
      error:
        "Can't reach the API. Make sure the backend is running, then try again.",
    };
  }
}
