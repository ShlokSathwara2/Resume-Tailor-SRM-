"use server";

import { revalidatePath } from "next/cache";

import { ApiError, fetchGithubRepos, importGithubRepos } from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { GithubRepo, GithubRepoInput } from "@/lib/types";

export type GithubLoadResult = {
  items?: GithubRepo[];
  notes?: string[];
  username?: string;
  error?: string;
};

export type GithubImportActionResult = {
  importedCount?: number;
  notes?: string[];
  error?: string;
};

function failure(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Your session expired. Sign in again.";
    }
    return error.message;
  }
  return "Can't reach the API. Make sure the backend is running, then try again.";
}

export async function loadGithubReposAction(
  username: string,
): Promise<GithubLoadResult> {
  const token = await getSessionToken();
  if (!token) return { error: "Your session expired. Sign in again." };
  const cleaned = username.trim();
  if (!cleaned) return { error: "Enter a GitHub username first." };

  try {
    const result = await fetchGithubRepos(token, cleaned);
    return {
      items: result.items,
      notes: result.notes,
      username: result.username,
    };
  } catch (error) {
    return { error: failure(error) };
  }
}

export async function importGithubReposAction(
  repos: GithubRepoInput[],
): Promise<GithubImportActionResult> {
  const token = await getSessionToken();
  if (!token) return { error: "Your session expired. Sign in again." };
  if (repos.length === 0) {
    return { error: "Select at least one repository to import." };
  }
  if (repos.length > 10) {
    return { error: "Import at most 10 repositories at a time." };
  }

  try {
    const result = await importGithubRepos(token, repos);
    revalidatePath("/resume");
    return { importedCount: result.imported_count, notes: result.notes };
  } catch (error) {
    return { error: failure(error) };
  }
}
