"use server";

import { ApiError, createInvite } from "@/lib/api";
import { getSessionToken } from "@/lib/session";

export type InviteState = {
  error?: string;
  code?: string;
  expiresAt?: string;
};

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
