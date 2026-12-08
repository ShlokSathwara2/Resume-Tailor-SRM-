"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiError, updateProfile } from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { ProfileInput } from "@/lib/types";

export type ProfileActionState = {
  error?: string;
  ok?: boolean;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optionalNumber(
  formData: FormData,
  name: string,
  label: string,
  minimum: number,
  maximum: number,
): number | null {
  const raw = text(formData, name);
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new Error(`${label} must be between ${minimum} and ${maximum}.`);
  }
  return value;
}

function optionalInteger(
  formData: FormData,
  name: string,
  label: string,
  minimum: number,
  maximum: number,
): number | null {
  const value = optionalNumber(formData, name, label, minimum, maximum);
  if (value !== null && !Number.isInteger(value)) {
    throw new Error(`${label} must be a whole number.`);
  }
  return value;
}

function optionalDate(formData: FormData, name: string): string | null {
  const raw = text(formData, name);
  if (!raw) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) throw new Error("Graduation date must be a valid date.");
  const [, year, month, day] = match;
  const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    parsed.getUTCFullYear() !== Number(year) ||
    parsed.getUTCMonth() + 1 !== Number(month) ||
    parsed.getUTCDate() !== Number(day)
  ) {
    throw new Error("Graduation date must be a valid date.");
  }
  return raw;
}

function failure(error: unknown): ProfileActionState {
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

export async function saveProfileAction(
  _previous: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  let payload: ProfileInput;
  try {
    payload = {
      tenth_percent: optionalNumber(
        formData,
        "tenth_percent",
        "10th percentage",
        0,
        100,
      ),
      twelfth_percent: optionalNumber(
        formData,
        "twelfth_percent",
        "12th percentage",
        0,
        100,
      ),
      cgpa: optionalNumber(formData, "cgpa", "CGPA", 0, 10),
      active_backlogs: optionalInteger(
        formData,
        "active_backlogs",
        "Active backlogs",
        0,
        50,
      ),
      graduation_date: optionalDate(formData, "graduation_date"),
      branch: text(formData, "branch") || null,
    };
  } catch (error) {
    return failure(error);
  }

  try {
    await updateProfile(token, payload);
  } catch (error) {
    return failure(error);
  }

  revalidatePath("/targets");
  return { ok: true };
}
