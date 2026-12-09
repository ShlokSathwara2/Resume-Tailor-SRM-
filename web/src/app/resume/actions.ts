"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  ApiError,
  createResumeItem,
  deleteResumeItem,
  updateProfileIdentity,
  updateResumeItem,
} from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type {
  ProfileIdentityInput,
  ResumeItemInput,
  ResumeKind,
} from "@/lib/types";

export type ResumeActionState = {
  error?: string;
  ok?: boolean;
};

export type IdentityActionState = {
  error?: string;
  ok?: boolean;
};

const RESUME_KINDS: ResumeKind[] = [
  "education",
  "experience",
  "project",
  "research",
  "achievement",
  "certification",
];

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, name: string): string | null {
  return text(formData, name) || null;
}

function optionalUrl(
  formData: FormData,
  name: string,
  label: string,
): string | null {
  const raw = text(formData, name);
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Unsupported protocol");
    }
  } catch {
    throw new Error(`${label} must be a full http:// or https:// URL.`);
  }
  return raw;
}

function monthToDate(value: string, label: string): string | null {
  if (!value) return null;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw new Error(`${label} must be a valid month.`);
  }
  return `${value}-01`;
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function splitTags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function parseItem(formData: FormData): ResumeItemInput {
  const kind = text(formData, "kind") as ResumeKind;
  if (!RESUME_KINDS.includes(kind)) {
    throw new Error("Choose a valid resume category.");
  }

  const title = text(formData, "title");
  if (!title) {
    throw new Error("Give this item a title.");
  }

  const isCurrent = formData.get("is_current") === "on";
  const skills = formData
    .getAll("skill")
    .filter((value): value is string => typeof value === "string")
    .map((skillId) => {
      const parsed = Number.parseInt(text(formData, `level.${skillId}`), 10);
      return {
        skill_id: skillId,
        level: Number.isFinite(parsed) ? Math.min(4, Math.max(1, parsed)) : 2,
      };
    });

  return {
    kind,
    title,
    organization: optionalText(formData, "organization"),
    location: optionalText(formData, "location"),
    start_date: monthToDate(text(formData, "start_month"), "Start month"),
    end_date: monthToDate(text(formData, "end_month"), "End month"),
    is_current: isCurrent,
    summary: optionalText(formData, "summary"),
    bullets: splitLines(text(formData, "bullets")),
    tags: splitTags(text(formData, "tags")),
    url: optionalText(formData, "url"),
    metric: optionalText(formData, "metric"),
    metric_how_measured: optionalText(formData, "metric_how_measured"),
    metric_link: optionalText(formData, "metric_link"),
    skills,
  };
}

function failure(error: unknown): ResumeActionState {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      redirect("/logout?expired=1");
    }
    return { error: error.message };
  }

  if (error instanceof Error && error.message) {
    return { error: error.message };
  }

  return {
    error:
      "Can't reach the API. Make sure the backend is running, then try again.",
  };
}

export async function saveResumeItemAction(
  _previous: ResumeActionState,
  formData: FormData,
): Promise<ResumeActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  let payload: ResumeItemInput;
  try {
    payload = parseItem(formData);
  } catch (error) {
    return failure(error);
  }

  const itemId = text(formData, "item_id");

  try {
    if (itemId) {
      await updateResumeItem(token, itemId, payload);
    } else {
      await createResumeItem(token, payload);
    }
  } catch (error) {
    return failure(error);
  }

  revalidatePath("/resume");
  return { ok: true };
}

export async function deleteResumeItemAction(
  itemId: string,
): Promise<ResumeActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  try {
    await deleteResumeItem(token, itemId);
  } catch (error) {
    return failure(error);
  }

  revalidatePath("/resume");
  return { ok: true };
}

export async function saveIdentityAction(
  _previous: IdentityActionState,
  formData: FormData,
): Promise<IdentityActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/resume");

  let payload: ProfileIdentityInput;
  try {
    const fullName = text(formData, "full_name");
    if (!fullName) {
      return {
        error:
          "Add your full name. It is printed on the resume and used in the filename.",
      };
    }
    const email = text(formData, "email");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { error: "Contact email must be a valid email address." };
    }
    payload = {
      full_name: fullName,
      email: email || null,
      phone: text(formData, "phone") || null,
      location: text(formData, "location") || null,
      github_url: optionalUrl(formData, "github_url", "GitHub URL"),
      linkedin_url: optionalUrl(formData, "linkedin_url", "LinkedIn URL"),
      portfolio_url: optionalUrl(formData, "portfolio_url", "Portfolio URL"),
    };
  } catch (error) {
    return failure(error);
  }

  try {
    await updateProfileIdentity(token, payload);
  } catch (error) {
    return failure(error);
  }

  revalidatePath("/resume");
  return { ok: true };
}
