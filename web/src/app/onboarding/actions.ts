"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  ApiError,
  updateProfile,
  updateProfileIdentity,
} from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { ProfileIdentityInput, ProfileInput } from "@/lib/types";

export type OnboardingState = {
  error?: string;
  ok?: boolean;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, name: string): string | null {
  return text(formData, name) || null;
}

function optionalNumber(
  formData: FormData,
  name: string,
  label: string,
  minimum: number,
  maximum: number,
  integer = false,
): number | null {
  const raw = text(formData, name);
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new Error(`${label} must be between ${minimum} and ${maximum}.`);
  }
  if (integer && !Number.isInteger(value)) {
    throw new Error(`${label} must be a whole number.`);
  }
  return value;
}

function optionalDate(formData: FormData, name: string): string | null {
  const raw = text(formData, name);
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new Error("Graduation date must be a valid date.");
  }
  return raw;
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

function failure(error: unknown): OnboardingState {
  if (error instanceof ApiError) {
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

export async function saveOnboardingAction(
  _previous: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/onboarding");

  const fullName = text(formData, "full_name");
  const email = text(formData, "email");

  if (!fullName) {
    return {
      error:
        "Add your full name. It is printed on the resume and used in the filename.",
    };
  }

  if (!email) {
    return { error: "Add a contact email for your resume header." };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Contact email must be a valid email address." };
  }

  let identity: ProfileIdentityInput;
  let academics: ProfileInput;
  try {
    identity = {
      full_name: fullName,
      email,
      phone: optionalText(formData, "phone"),
      location: optionalText(formData, "location"),
      github_url: optionalUrl(formData, "github_url", "GitHub URL"),
      linkedin_url: optionalUrl(formData, "linkedin_url", "LinkedIn URL"),
      portfolio_url: optionalUrl(formData, "portfolio_url", "Portfolio URL"),
    };
    academics = {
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
      active_backlogs: optionalNumber(
        formData,
        "active_backlogs",
        "Active backlogs",
        0,
        50,
        true,
      ),
      graduation_date: optionalDate(formData, "graduation_date"),
      branch: optionalText(formData, "branch"),
    };
  } catch (error) {
    return failure(error);
  }

  let saveError: unknown = null;
  try {
    await Promise.all([
      updateProfileIdentity(token, identity),
      updateProfile(token, academics),
    ]);
  } catch (error) {
    saveError = error;
  }

  if (saveError instanceof ApiError && saveError.status === 401) {
    redirect("/logout?expired=1");
  }
  if (saveError) return failure(saveError);

  revalidatePath("/onboarding");
  revalidatePath("/resume");
  revalidatePath("/targets");
  revalidatePath("/tailor");

  if (text(formData, "intent") === "finish") {
    redirect("/resume");
  }

  return { ok: true };
}
