"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  ApiError,
  createPrepMock,
  createPrepStory,
  createPrepTask,
  deletePrepMock,
  deletePrepStory,
  deletePrepTask,
  generatePrepPlan,
  setPrepSkillLevel,
  setPrepTaskStatus,
  updatePrepMock,
  updatePrepStory,
  updatePrepTask,
} from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type {
  PrepFocus,
  PrepGenerateInput,
  PrepMockInput,
  PrepOutcome,
  PrepStoryInput,
  PrepTaskInput,
  PrepTaskStatus,
  PrepTrack,
} from "@/lib/types";

export type PrepActionState = {
  error?: string;
  ok?: boolean;
  message?: string;
  nonce?: number;
};

const TRACKS: PrepTrack[] = [
  "dsa",
  "system-design",
  "mlops",
  "sql",
  "aptitude",
  "core-cs",
  "project",
  "mock",
  "behavioural",
  "company",
  "other",
];

const FOCUSES: PrepFocus[] = ["auto", "product", "consulting", "balanced"];
const OUTCOMES: PrepOutcome[] = ["passed", "mixed", "failed", "pending"];
const STATUSES: PrepTaskStatus[] = ["todo", "done", "skipped"];

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, name: string): string | null {
  return text(formData, name) || null;
}

function isoDate(value: string, label: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${label} must be a valid date.`);
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${label} must be a valid date.`);
  }
  return value;
}

function weekStart(value: string): string {
  const parsed = isoDate(value, "Week start");
  const day = new Date(`${parsed}T00:00:00Z`).getUTCDay();
  if (day !== 1) {
    throw new Error("The week must start on a Monday.");
  }
  return parsed;
}

function integer(
  formData: FormData,
  name: string,
  label: string,
  minimum: number,
  maximum: number,
): number {
  const raw = text(formData, name);
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${label} must be between ${minimum} and ${maximum}.`);
  }
  return parsed;
}

function optionalInteger(
  formData: FormData,
  name: string,
  label: string,
  minimum: number,
  maximum: number,
): number | null {
  const raw = text(formData, name);
  if (!raw) return null;
  return integer(formData, name, label, minimum, maximum);
}

function optionalUuid(formData: FormData, name: string): string | null {
  const raw = text(formData, name);
  if (!raw) return null;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      raw,
    )
  ) {
    throw new Error("Choose a valid record.");
  }
  return raw;
}

function tags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function failure(error: unknown): PrepActionState {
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

async function tokenOrRedirect() {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/prep");
  return token;
}

function revalidatePrep() {
  revalidatePath("/prep");
}

function revalidateCompanyViews() {
  revalidatePath("/companies/[id]", "page");
  revalidatePath("/targets");
}

function parseTask(formData: FormData): PrepTaskInput {
  const track = text(formData, "track") as PrepTrack;
  if (!TRACKS.includes(track)) {
    throw new Error("Choose a valid track.");
  }
  const title = text(formData, "title");
  if (!title) {
    throw new Error("Give this block a title.");
  }

  return {
    week_start: weekStart(text(formData, "week_start")),
    day_of_week: integer(formData, "day_of_week", "Day", 1, 7),
    track,
    title,
    detail: optionalText(formData, "detail"),
    minutes: integer(formData, "minutes", "Minutes", 5, 600),
    company_id: optionalUuid(formData, "company_id"),
    skill_id: optionalText(formData, "skill_id"),
  };
}

function parseMock(formData: FormData): PrepMockInput {
  const outcome = text(formData, "outcome") as PrepOutcome;
  if (!OUTCOMES.includes(outcome)) {
    throw new Error("Choose a valid mock outcome.");
  }
  const stage = text(formData, "stage");
  if (!stage) {
    throw new Error("Choose a mock round.");
  }

  return {
    mock_date: isoDate(text(formData, "mock_date"), "Mock date"),
    company_id: optionalUuid(formData, "company_id"),
    stage,
    platform: optionalText(formData, "platform"),
    duration_minutes: optionalInteger(
      formData,
      "duration_minutes",
      "Duration",
      5,
      600,
    ),
    outcome,
    notes: optionalText(formData, "notes"),
  };
}

function parseStory(formData: FormData): PrepStoryInput {
  const title = text(formData, "title");
  if (!title) {
    throw new Error("Give this story a title.");
  }

  const resumeItemId = optionalUuid(formData, "resume_item_id");
  const bulletRaw = text(formData, "bullet_index");
  let bulletIndex: number | null = null;
  if (resumeItemId) {
    if (!bulletRaw) {
      throw new Error("Choose the resume bullet this story proves.");
    }
    bulletIndex = Number.parseInt(bulletRaw, 10);
    if (!Number.isFinite(bulletIndex) || bulletIndex < 0) {
      throw new Error("Choose a valid resume bullet.");
    }
  }

  return {
    title,
    situation: optionalText(formData, "situation"),
    task: optionalText(formData, "task"),
    action: optionalText(formData, "action"),
    result: optionalText(formData, "result"),
    tags: tags(text(formData, "tags")),
    company_id: optionalUuid(formData, "company_id"),
    value: optionalText(formData, "value"),
    resume_item_id: resumeItemId,
    bullet_index: bulletIndex,
  };
}

export async function generatePlanAction(
  _previous: PrepActionState,
  formData: FormData,
): Promise<PrepActionState> {
  const token = await tokenOrRedirect();

  let payload: PrepGenerateInput;
  try {
    const focus = text(formData, "focus") as PrepFocus;
    if (!FOCUSES.includes(focus)) {
      throw new Error("Choose a valid focus.");
    }
    payload = {
      week_start: weekStart(text(formData, "week_start")),
      hours_available: integer(
        formData,
        "hours_available",
        "Hours available",
        2,
        40,
      ),
      company_ids: formData
        .getAll("company_id")
        .filter((value): value is string => typeof value === "string")
        .filter(Boolean),
      focus,
      include_mlops: formData.get("include_mlops") === "on",
    };
  } catch (error) {
    return failure(error);
  }

  try {
    const result = await generatePrepPlan(token, payload);
    revalidatePrep();
    revalidatePath("/targets");
    return {
      ok: true,
      message: `Generated a ${result.mode} week of ${result.tasks.length} blocks. Unfinished generated blocks from this week were replaced.`,
    };
  } catch (error) {
    return failure(error);
  }
}

export async function saveSkillLevelAction(
  _previous: PrepActionState,
  formData: FormData,
): Promise<PrepActionState> {
  const token = await tokenOrRedirect();
  const skillId = text(formData, "skill_id");
  if (!skillId) return { error: "Missing skill." };

  const raw = text(formData, "level");
  const level = raw ? Number.parseInt(raw, 10) : null;
  if (raw && (level === null || !Number.isFinite(level) || level < 1 || level > 4)) {
    return { error: "Choose L1–L4 or clear the tracked level." };
  }

  try {
    await setPrepSkillLevel(token, skillId, { level });
    revalidatePrep();
    revalidateCompanyViews();
    return { ok: true, message: "Tracked level updated." };
  } catch (error) {
    return failure(error);
  }
}

export async function saveTaskAction(
  _previous: PrepActionState,
  formData: FormData,
): Promise<PrepActionState> {
  const token = await tokenOrRedirect();
  let payload: PrepTaskInput;
  try {
    payload = parseTask(formData);
  } catch (error) {
    return failure(error);
  }

  const taskId = text(formData, "task_id");
  try {
    if (taskId) {
      await updatePrepTask(token, taskId, payload);
    } else {
      await createPrepTask(token, payload);
    }
    revalidatePrep();
    return { ok: true, message: taskId ? "Block updated." : "Block added." };
  } catch (error) {
    return failure(error);
  }
}

export async function setTaskStatusAction(
  formData: FormData,
): Promise<void> {
  const token = await tokenOrRedirect();
  const taskId = text(formData, "task_id");
  const status = text(formData, "status") as PrepTaskStatus;
  if (!taskId || !STATUSES.includes(status)) {
    throw new Error("Invalid task update.");
  }

  try {
    await setPrepTaskStatus(token, taskId, status);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }
  revalidatePrep();
}

export async function deleteTaskAction(formData: FormData): Promise<void> {
  const token = await tokenOrRedirect();
  const taskId = text(formData, "task_id");
  if (!taskId) throw new Error("Missing task.");

  try {
    await deletePrepTask(token, taskId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }
  revalidatePrep();
}

export async function saveMockAction(
  _previous: PrepActionState,
  formData: FormData,
): Promise<PrepActionState> {
  const token = await tokenOrRedirect();
  let payload: PrepMockInput;
  try {
    payload = parseMock(formData);
  } catch (error) {
    return failure(error);
  }

  const mockId = text(formData, "mock_id");
  try {
    if (mockId) {
      await updatePrepMock(token, mockId, payload);
    } else {
      await createPrepMock(token, payload);
    }
    revalidatePrep();
    return { ok: true, message: mockId ? "Mock updated." : "Mock logged." };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteMockAction(formData: FormData): Promise<void> {
  const token = await tokenOrRedirect();
  const mockId = text(formData, "mock_id");
  if (!mockId) throw new Error("Missing mock log.");

  try {
    await deletePrepMock(token, mockId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }
  revalidatePrep();
}

export async function saveStoryAction(
  _previous: PrepActionState,
  formData: FormData,
): Promise<PrepActionState> {
  const token = await tokenOrRedirect();
  let payload: PrepStoryInput;
  try {
    payload = parseStory(formData);
  } catch (error) {
    return failure(error);
  }

  const storyId = text(formData, "story_id");
  try {
    if (storyId) {
      await updatePrepStory(token, storyId, payload);
    } else {
      await createPrepStory(token, payload);
    }
    revalidatePrep();
    revalidatePath("/companies/[id]", "page");
    return {
      ok: true,
      message: storyId ? "Story updated." : "Story added.",
      nonce: Date.now(),
    };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteStoryAction(formData: FormData): Promise<void> {
  const token = await tokenOrRedirect();
  const storyId = text(formData, "story_id");
  if (!storyId) throw new Error("Missing story.");

  try {
    await deletePrepStory(token, storyId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }
  revalidatePrep();
  revalidatePath("/companies/[id]", "page");
}
