import "server-only";

import type {
  CompanyListResponse,
  CompanyProfile,
  JDCompanyList,
  JDParseInput,
  JDParseResponse,
  PrepGenerateInput,
  PrepGenerateResult,
  PrepMock,
  PrepMockInput,
  PrepOverview,
  PrepSkillLevelInput,
  PrepStory,
  PrepStoryInput,
  PrepTask,
  PrepTaskInput,
  PrepTaskStatus,
  Profile,
  ProfileIdentityInput,
  ProfileInput,
  RenderInput,
  RenderResult,
  ResumeItem,
  ResumeItemInput,
  ResumeResponse,
  RewriteInput,
  RewritePreview,
  TargetsResponse,
  TokenResponse,
  TailorPreview,
} from "./types";

// On Vercel Services this is injected by the `web` -> `resume-tailor-api`
// binding. Read it per request rather than at module load so the binding is
// resolved at function runtime.
function apiUrl(): string {
  const configured =
    process.env.API_URL ??
    (process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:8000"
      : undefined);

  if (!configured) {
    throw new Error("API_URL is not configured");
  }

  return configured.replace(/\/+$/, "");
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type ValidationDetail = {
  msg?: unknown;
};

function errorDetail(body: unknown): string | null {
  if (!body || typeof body !== "object" || !("detail" in body)) return null;
  const detail = (body as { detail: unknown }).detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .map((entry: ValidationDetail) =>
        typeof entry?.msg === "string" ? entry.msg : null,
      )
      .filter((message): message is string => Boolean(message));
    if (messages.length) return messages.join(". ");
  }

  return null;
}

async function apiRequest<T>(
  path: string,
  token: string,
  init: RequestInit,
): Promise<T> {
  const response = await fetch(`${apiUrl()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // Keep the fallback message when the API did not return JSON.
    }
    throw new ApiError(
      response.status,
      errorDetail(body) ??
        (response.status === 503
          ? "Saving is not configured yet."
          : "The request could not be completed."),
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export type LoginResult =
  | { ok: true; data: TokenResponse }
  | { ok: false; status: number };

export async function login(
  email: string,
  password: string,
): Promise<LoginResult> {
  const response = await fetch(`${apiUrl()}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });

  if (!response.ok) {
    return { ok: false, status: response.status };
  }

  return { ok: true, data: (await response.json()) as TokenResponse };
}

export async function fetchCompanies(
  token: string,
  searchParams: URLSearchParams,
): Promise<CompanyListResponse> {
  const url = new URL(`${apiUrl()}/api/companies`);
  url.search = searchParams.toString();

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new ApiError(response.status, "Could not load companies");
  }

  return (await response.json()) as CompanyListResponse;
}

export async function fetchCompanyProfile(
  token: string,
  companyId: string,
): Promise<CompanyProfile> {
  return apiRequest<CompanyProfile>(
    `/api/companies/${encodeURIComponent(companyId)}`,
    token,
    { method: "GET" },
  );
}

export async function fetchCurrentUser(token: string): Promise<{ email: string }> {
  return apiRequest<{ email: string }>("/api/auth/me", token, { method: "GET" });
}

export async function fetchResume(token: string): Promise<ResumeResponse> {
  return apiRequest<ResumeResponse>("/api/resume", token, { method: "GET" });
}

export async function createResumeItem(
  token: string,
  payload: ResumeItemInput,
): Promise<ResumeItem> {
  return apiRequest<ResumeItem>("/api/resume/items", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateResumeItem(
  token: string,
  itemId: string,
  payload: ResumeItemInput,
): Promise<ResumeItem> {
  return apiRequest<ResumeItem>(`/api/resume/items/${itemId}`, token, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteResumeItem(
  token: string,
  itemId: string,
): Promise<void> {
  return apiRequest<void>(`/api/resume/items/${itemId}`, token, {
    method: "DELETE",
  });
}

export async function fetchTargets(token: string): Promise<TargetsResponse> {
  return apiRequest<TargetsResponse>("/api/targets", token, { method: "GET" });
}

export async function fetchJdCompanies(token: string): Promise<JDCompanyList> {
  return apiRequest<JDCompanyList>("/api/jd/companies", token, {
    method: "GET",
  });
}

export async function parseLiveJd(
  token: string,
  payload: JDParseInput,
): Promise<JDParseResponse> {
  return apiRequest<JDParseResponse>("/api/jd/parse", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateProfile(
  token: string,
  payload: ProfileInput,
): Promise<Profile> {
  return apiRequest<Profile>("/api/profile", token, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function fetchProfile(token: string): Promise<Profile> {
  return apiRequest<Profile>("/api/profile", token, { method: "GET" });
}

export async function updateProfileIdentity(
  token: string,
  payload: ProfileIdentityInput,
): Promise<Profile> {
  return apiRequest<Profile>("/api/profile/identity", token, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function fetchTailorPreview(
  token: string,
  companyId: string,
  options?: { jdId?: string; pageBudget?: 1 | 2 },
): Promise<TailorPreview> {
  const params = new URLSearchParams();
  if (options?.pageBudget) params.set("page_budget", String(options.pageBudget));
  if (options?.jdId) params.set("jd_id", options.jdId);

  return apiRequest<TailorPreview>(
    `/api/tailor/${encodeURIComponent(companyId)}?${params.toString()}`,
    token,
    { method: "GET" },
  );
}

export async function previewRewrite(
  token: string,
  payload: RewriteInput,
): Promise<RewritePreview> {
  return apiRequest<RewritePreview>("/api/rewrite", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function buildTailoredResume(
  token: string,
  payload: RenderInput,
): Promise<RenderResult> {
  return apiRequest<RenderResult>("/api/render/tailored", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchPrepOverview(
  token: string,
  weekStart?: string,
): Promise<PrepOverview> {
  const query = weekStart
    ? `?week_start=${encodeURIComponent(weekStart)}`
    : "";
  return apiRequest<PrepOverview>(`/api/prep${query}`, token, {
    method: "GET",
  });
}

export async function setPrepSkillLevel(
  token: string,
  skillId: string,
  payload: PrepSkillLevelInput,
): Promise<{ skill_id: string; level: number | null }> {
  return apiRequest<{ skill_id: string; level: number | null }>(
    `/api/prep/skills/${encodeURIComponent(skillId)}`,
    token,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );
}

export async function generatePrepPlan(
  token: string,
  payload: PrepGenerateInput,
): Promise<PrepGenerateResult> {
  return apiRequest<PrepGenerateResult>("/api/prep/generate", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function createPrepTask(
  token: string,
  payload: PrepTaskInput,
): Promise<PrepTask> {
  return apiRequest<PrepTask>("/api/prep/tasks", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePrepTask(
  token: string,
  taskId: string,
  payload: PrepTaskInput,
): Promise<PrepTask> {
  return apiRequest<PrepTask>(`/api/prep/tasks/${taskId}`, token, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function setPrepTaskStatus(
  token: string,
  taskId: string,
  status: PrepTaskStatus,
): Promise<PrepTask> {
  return apiRequest<PrepTask>(`/api/prep/tasks/${taskId}/status`, token, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function deletePrepTask(
  token: string,
  taskId: string,
): Promise<void> {
  return apiRequest<void>(`/api/prep/tasks/${taskId}`, token, {
    method: "DELETE",
  });
}

export async function createPrepMock(
  token: string,
  payload: PrepMockInput,
): Promise<PrepMock> {
  return apiRequest<PrepMock>("/api/prep/mocks", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePrepMock(
  token: string,
  mockId: string,
  payload: PrepMockInput,
): Promise<PrepMock> {
  return apiRequest<PrepMock>(`/api/prep/mocks/${mockId}`, token, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deletePrepMock(
  token: string,
  mockId: string,
): Promise<void> {
  return apiRequest<void>(`/api/prep/mocks/${mockId}`, token, {
    method: "DELETE",
  });
}

export async function createPrepStory(
  token: string,
  payload: PrepStoryInput,
): Promise<PrepStory> {
  return apiRequest<PrepStory>("/api/prep/stories", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePrepStory(
  token: string,
  storyId: string,
  payload: PrepStoryInput,
): Promise<PrepStory> {
  return apiRequest<PrepStory>(`/api/prep/stories/${storyId}`, token, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deletePrepStory(
  token: string,
  storyId: string,
): Promise<void> {
  return apiRequest<void>(`/api/prep/stories/${storyId}`, token, {
    method: "DELETE",
  });
}
