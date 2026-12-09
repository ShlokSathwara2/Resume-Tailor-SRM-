"use server";

import { revalidatePath } from "next/cache";

import {
  ApiError,
  createApplication,
  createApplicationEvent,
  deleteApplication,
  deleteApplicationEvent,
  updateApplication,
  updateApplicationEvent,
} from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type {
  ApplicationCycle,
  ApplicationEventInput,
  ApplicationEventKind,
  ApplicationInput,
  ApplicationStage,
} from "@/lib/types";

export type TrackerState = {
  error?: string;
  ok?: boolean;
  nonce?: number;
};

const STAGES: ApplicationStage[] = [
  "saved",
  "applied",
  "oa",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
];
const CYCLES: ApplicationCycle[] = ["intern", "fte", "ppo", "unknown"];
const KINDS: ApplicationEventKind[] = [
  "interview",
  "deadline",
  "follow_up",
  "note",
];

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optional(formData: FormData, name: string): string | null {
  return text(formData, name) || null;
}

function dateOrNull(formData: FormData, name: string): string | null {
  const raw = text(formData, name);
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new Error("Dates must use the YYYY-MM-DD format.");
  }
  return raw;
}

function dateTime(formData: FormData, name: string): string {
  const raw = text(formData, name);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
    throw new Error("Event time must include a date and time.");
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Event time must be a valid date and time.");
  }
  return parsed.toISOString();
}

function oneOf<T extends string>(
  value: string,
  allowed: readonly T[],
  fallback: T,
): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Your session expired. Sign in again.";
    }
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Can't reach the API. Make sure the backend is running, then try again.";
}

export async function createApplicationAction(
  _previous: TrackerState,
  formData: FormData,
): Promise<TrackerState> {
  const token = await getSessionToken();
  if (!token) return { error: "Your session expired. Sign in again." };

  const companyName = text(formData, "company_name");
  const roleTitle = text(formData, "role_title");
  if (!companyName || !roleTitle) {
    return { error: "Company and role are required." };
  }
  if (companyName.length > 200 || roleTitle.length > 200) {
    return { error: "Company and role must be 200 characters or fewer." };
  }

  let payload: ApplicationInput;
  try {
    payload = {
      company_name: companyName,
      role_title: roleTitle,
      cycle: oneOf(text(formData, "cycle"), CYCLES, "unknown"),
      stage: oneOf(text(formData, "stage"), STAGES, "saved"),
      applied_on: dateOrNull(formData, "applied_on"),
      deadline: dateOrNull(formData, "deadline"),
      location: optional(formData, "location"),
      job_url: optional(formData, "job_url"),
      notes: optional(formData, "notes"),
    };
  } catch (error) {
    return { error: errorMessage(error) };
  }

  try {
    await createApplication(token, payload);
  } catch (error) {
    return { error: errorMessage(error) };
  }

  revalidatePath("/tracker");
  return { ok: true, nonce: Date.now() };
}

export async function setApplicationStageAction(
  applicationId: string,
  stage: ApplicationStage,
): Promise<void> {
  const token = await getSessionToken();
  if (!token) throw new Error("Your session expired. Sign in again.");
  await updateApplication(token, applicationId, { stage });
  revalidatePath("/tracker");
}

export async function deleteApplicationAction(
  formData: FormData,
): Promise<void> {
  const token = await getSessionToken();
  if (!token) throw new Error("Your session expired. Sign in again.");
  const applicationId = text(formData, "application_id");
  if (!applicationId) throw new Error("Missing application id.");
  await deleteApplication(token, applicationId);
  revalidatePath("/tracker");
}

export async function createEventAction(
  _previous: TrackerState,
  formData: FormData,
): Promise<TrackerState> {
  const token = await getSessionToken();
  if (!token) return { error: "Your session expired. Sign in again." };

  const applicationId = text(formData, "application_id");
  const title = text(formData, "title");
  if (!applicationId) return { error: "Choose an application for this event." };
  if (!title) return { error: "Give the event a title." };

  let payload: ApplicationEventInput;
  try {
    const durationRaw = text(formData, "duration_minutes");
    const duration = durationRaw ? Number.parseInt(durationRaw, 10) : null;
    payload = {
      kind: oneOf(text(formData, "kind"), KINDS, "interview"),
      title,
      starts_at: dateTime(formData, "starts_at"),
      duration_minutes:
        duration === null || Number.isNaN(duration) ? null : duration,
      location: optional(formData, "location"),
      notes: optional(formData, "notes"),
    };
  } catch (error) {
    return { error: errorMessage(error) };
  }

  try {
    await createApplicationEvent(token, applicationId, payload);
  } catch (error) {
    return { error: errorMessage(error) };
  }

  revalidatePath("/tracker");
  return { ok: true, nonce: Date.now() };
}

export async function toggleEventAction(
  eventId: string,
  completed: boolean,
): Promise<void> {
  const token = await getSessionToken();
  if (!token) throw new Error("Your session expired. Sign in again.");
  await updateApplicationEvent(token, eventId, { completed });
  revalidatePath("/tracker");
}

export async function deleteEventAction(formData: FormData): Promise<void> {
  const token = await getSessionToken();
  if (!token) throw new Error("Your session expired. Sign in again.");
  const eventId = text(formData, "event_id");
  if (!eventId) throw new Error("Missing event id.");
  await deleteApplicationEvent(token, eventId);
  revalidatePath("/tracker");
}
