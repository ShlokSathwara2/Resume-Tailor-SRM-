"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiError, deleteSavedResume } from "@/lib/api";
import { getSessionToken } from "@/lib/session";

export type SavedResumeActionState = {
  error?: string;
  ok?: boolean;
};

export async function deleteSavedResumeAction(
  resumeId: string,
): Promise<SavedResumeActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/resumes");

  try {
    await deleteSavedResume(token, resumeId);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/logout?expired=1");
      return { error: error.message };
    }
    return { error: "The saved resume could not be deleted." };
  }

  revalidatePath("/resumes");
  return { ok: true };
}
