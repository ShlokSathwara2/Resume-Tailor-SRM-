"use server";

import { redirect } from "next/navigation";

import {
  ApiError,
  buildTailoredResume,
  generateTailoredResumes,
  previewRewrite,
} from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type {
  RenderBulletInput,
  RenderInput,
  RenderItemInput,
  RenderResult,
  RewritePreview,
  RewriteStyle,
} from "@/lib/types";

export type RewriteActionState = {
  error?: string;
  data?: RewritePreview;
};

export type RenderActionState = {
  error?: string;
  data?: RenderResult;
};

export type GenerateActionState = {
  error?: string;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function rewriteItemAction(
  _previous: RewriteActionState,
  formData: FormData,
): Promise<RewriteActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/tailor");

  const itemId = text(formData, "item_id");
  const companyId = text(formData, "company_id");
  const jdId = text(formData, "jd_id");
  const rawStyle = text(formData, "style");
  const style: RewriteStyle =
    rawStyle === "amazon" || rawStyle === "google" ? rawStyle : "auto";
  const rulesOnly = text(formData, "provider") === "deterministic";

  if (!itemId || !companyId) {
    return { error: "Pick a company and a resume item first." };
  }

  try {
    const data = await previewRewrite(token, {
      item_id: itemId,
      company_id: companyId,
      ...(jdId ? { jd_id: jdId } : {}),
      style,
      provider: rulesOnly ? "deterministic" : "auto",
    });
    return { data };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/logout?expired=1");
      return { error: error.message };
    }
    return {
      error:
        "The rewrite engine could not be reached. Your master resume is unchanged.",
    };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseRenderInput(raw: string): RenderInput | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const {
    company_id: companyId,
    jd_id: jdId,
    page_budget: pageBudget,
    items,
  } = parsed;
  if (typeof companyId !== "string" || !companyId) return null;
  if (pageBudget !== 1 && pageBudget !== 2) return null;
  if (!Array.isArray(items) || !items.length) return null;

  const normalizedItems: RenderItemInput[] = [];
  for (const item of items) {
    if (!isRecord(item)) return null;
    const itemId = item.item_id;
    if (typeof itemId !== "string" || !itemId) return null;
    if (!Array.isArray(item.bullets)) return null;
    const bullets: RenderBulletInput[] = [];
    for (const bullet of item.bullets) {
      if (!isRecord(bullet)) return null;
      const index = bullet.index;
      const bulletText = bullet.text;
      if (typeof index !== "number" || !Number.isInteger(index) || index < 0) {
        return null;
      }
      if (typeof bulletText !== "string" || !bulletText.trim()) return null;
      bullets.push({ index, text: bulletText });
    }
    normalizedItems.push({ item_id: itemId, bullets });
  }

  return {
    company_id: companyId,
    ...(typeof jdId === "string" && jdId ? { jd_id: jdId } : {}),
    page_budget: pageBudget,
    items: normalizedItems,
  };
}

export async function generateResumesAction(
  _previous: GenerateActionState,
  formData: FormData,
): Promise<GenerateActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/tailor");

  const companyId = text(formData, "company_id");
  const jdId = text(formData, "jd_id");
  const source = text(formData, "source") === "upload" ? "upload" : "master";
  const sourceUploadId = text(formData, "source_upload_id");
  const prompt = text(formData, "prompt");
  const pageBudget = text(formData, "page_budget") === "2" ? 2 : 1;

  if (!companyId) {
    return { error: "Choose a company from the search results." };
  }
  if (source === "upload" && !sourceUploadId) {
    return { error: "Choose an uploaded resume, or switch the source to master." };
  }

  let result;
  try {
    result = await generateTailoredResumes(token, {
      company_id: companyId,
      page_budget: pageBudget,
      source,
      ...(jdId ? { jd_id: jdId } : {}),
      ...(sourceUploadId && source === "upload"
        ? { source_upload_id: sourceUploadId }
        : {}),
      ...(prompt ? { prompt } : {}),
    });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/logout?expired=1");
      return { error: error.message };
    }
    return {
      error:
        "The tailor service could not be reached. Nothing was saved - try again.",
    };
  }

  redirect(
    `/resumes?generated=${encodeURIComponent(
      `${result.light.id},${result.rebuild.id}`,
    )}`,
  );
}

export async function buildResumeAction(
  _previous: RenderActionState,
  formData: FormData,
): Promise<RenderActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/tailor");

  const payload = parseRenderInput(text(formData, "payload"));
  if (!payload) {
    return {
      error: "The build request was incomplete. Refresh the page and try again.",
    };
  }

  try {
    const data = await buildTailoredResume(token, payload);
    return { data };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/logout?expired=1");
      return { error: error.message };
    }
    return {
      error:
        "The export service could not be reached. Nothing was saved — try again.",
    };
  }
}
