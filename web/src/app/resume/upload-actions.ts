"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  ApiError,
  deleteUpload,
  importUpload,
  recheckUpload,
  uploadResumeFile,
} from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { ResumeItemInput, UploadRecheckResult } from "@/lib/types";

export type UploadActionState = {
  error?: string;
  ok?: boolean;
};

function failure(error: unknown): UploadActionState {
  if (error instanceof ApiError) {
    if (error.status === 401) redirect("/logout?expired=1");
    return { error: error.message };
  }
  if (error instanceof Error && error.message) {
    return { error: error.message };
  }
  return {
    error:
      "The upload could not be completed. Check the API is running and try again.",
  };
}

export async function uploadResumeAction(
  _previous: UploadActionState,
  formData: FormData,
): Promise<UploadActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/resume");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a PDF or DOCX file first." };
  }
  if (file.size > 4 * 1024 * 1024) {
    return { error: "The file is larger than 4 MB." };
  }

  const outbound = new FormData();
  outbound.set("file", file, file.name);

  let uploadId: string;
  try {
    const upload = await uploadResumeFile(token, outbound);
    uploadId = upload.id;
  } catch (error) {
    return failure(error);
  }

  revalidatePath("/resume");
  redirect(`/resume/import/${uploadId}`);
}

export async function deleteUploadAction(
  uploadId: string,
): Promise<UploadActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/resume");

  try {
    await deleteUpload(token, uploadId);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/resume");
  return { ok: true };
}

function optional(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function isResumeItemInput(value: unknown): value is ResumeItemInput {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.kind === "string" &&
    typeof item.title === "string" &&
    item.title.trim().length > 0 &&
    Array.isArray(item.bullets) &&
    item.bullets.every((bullet) => typeof bullet === "string") &&
    Array.isArray(item.tags) &&
    Array.isArray(item.skills)
  );
}

export async function importReviewedItemsAction(
  uploadId: string,
  items: ResumeItemInput[],
): Promise<UploadActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/resume");
  if (!uploadId || !Array.isArray(items) || items.length === 0) {
    return { error: "Select at least one reviewed item to import." };
  }
  if (items.length > 40) {
    return { error: "Import 40 items or fewer at a time." };
  }
  if (!items.every(isResumeItemInput)) {
    return { error: "One of the reviewed items is incomplete. Check the fields." };
  }

  let imported = 0;
  try {
    const result = await importUpload(token, uploadId, {
      items: items.map((item) => ({
        ...item,
        organization: optional(item.organization),
        location: optional(item.location),
        summary: optional(item.summary),
        url: optional(item.url),
        metric: optional(item.metric),
        metric_how_measured: optional(item.metric_how_measured),
        metric_link: optional(item.metric_link),
        tags: item.tags.filter((tag) => typeof tag === "string"),
        skills: item.skills.filter(
          (skill) =>
            skill &&
            typeof skill.skill_id === "string" &&
            typeof skill.level === "number",
        ),
      })),
    });
    imported = result.imported_count;
  } catch (error) {
    return failure(error);
  }

  revalidatePath("/resume");
  revalidatePath("/onboarding");
  revalidatePath("/tailor");
  redirect(`/resume?imported=${imported}`);
}

export type RecheckActionState = {
  result?: UploadRecheckResult;
  error?: string;
};

export async function recheckUploadAction(
  uploadId: string,
): Promise<RecheckActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/resume");

  try {
    const result = await recheckUpload(token, uploadId);
    return { result };
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: error.message };
    }
    return {
      error:
        "AI-assisted extraction could not run. The deterministic draft is unchanged.",
    };
  }
}
