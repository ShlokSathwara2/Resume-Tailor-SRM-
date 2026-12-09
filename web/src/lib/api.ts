import "server-only";

import type {
  Application,
  ApplicationEvent,
  ApplicationEventInput,
  ApplicationInput,
  AuthResponse,
  CompanyListResponse,
  CompanyProfile,
  GithubImportResult,
  GithubRepoInput,
  GithubReposResult,
  Invite,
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
  RecoverInput,
  RecoverResponse,
  RenderInput,
  RenderResult,
  ResumeItem,
  ResumeItemInput,
  ResumeResponse,
  RewriteInput,
  RewritePreview,
  SavedResume,
  SavedResumeList,
  SignupInput,
  SignupResponse,
  TargetsResponse,
  TailorGenerateInput,
  TrackerResponse,
  TailorGenerateResult,
  TailorPreview,
  UploadDetail,
  UploadImportInput,
  UploadImportResult,
  UploadList,
  UploadRecheckResult,
  User,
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

export function apiBaseUrl(): string {
  return apiUrl();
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
      ...(typeof init.body === "string"
        ? { "Content-Type": "application/json" }
        : {}),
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

async function publicRequest<T>(
  path: string,
  payload: unknown,
): Promise<T> {
  const response = await fetch(`${apiUrl()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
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
      errorDetail(body) ?? "The request could not be completed.",
    );
  }

  return (await response.json()) as T;
}

export async function login(
  handle: string,
  code: string,
): Promise<AuthResponse> {
  return publicRequest<AuthResponse>("/api/auth/login", { handle, code });
}

export async function signup(payload: SignupInput): Promise<SignupResponse> {
  return publicRequest<SignupResponse>("/api/auth/signup", payload);
}

export async function recover(
  payload: RecoverInput,
): Promise<RecoverResponse> {
  return publicRequest<RecoverResponse>("/api/auth/recover", payload);
}

export async function createInvite(token: string): Promise<Invite> {
  return apiRequest<Invite>("/api/auth/invites", token, { method: "POST" });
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

export async function fetchCurrentUser(token: string): Promise<User> {
  return apiRequest<User>("/api/auth/me", token, { method: "GET" });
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

export async function fetchUploads(token: string): Promise<UploadList> {
  return apiRequest<UploadList>("/api/uploads", token, { method: "GET" });
}

export async function fetchUpload(
  token: string,
  uploadId: string,
): Promise<UploadDetail> {
  return apiRequest<UploadDetail>(`/api/uploads/${uploadId}`, token, {
    method: "GET",
  });
}

export async function uploadResumeFile(
  token: string,
  formData: FormData,
): Promise<UploadDetail> {
  return apiRequest<UploadDetail>("/api/uploads", token, {
    method: "POST",
    body: formData,
  });
}

export async function importUpload(
  token: string,
  uploadId: string,
  payload: UploadImportInput,
): Promise<UploadImportResult> {
  return apiRequest<UploadImportResult>(
    `/api/uploads/${uploadId}/import`,
    token,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteUpload(
  token: string,
  uploadId: string,
): Promise<void> {
  return apiRequest<void>(`/api/uploads/${uploadId}`, token, {
    method: "DELETE",
  });
}

export async function generateTailoredResumes(
  token: string,
  payload: TailorGenerateInput,
): Promise<TailorGenerateResult> {
  return apiRequest<TailorGenerateResult>("/api/tailor/generate", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchSavedResumes(
  token: string,
): Promise<SavedResumeList> {
  return apiRequest<SavedResumeList>("/api/resumes", token, {
    method: "GET",
  });
}

export async function fetchSavedResume(
  token: string,
  resumeId: string,
): Promise<SavedResume> {
  return apiRequest<SavedResume>(`/api/resumes/${resumeId}`, token, {
    method: "GET",
  });
}

export async function deleteSavedResume(
  token: string,
  resumeId: string,
): Promise<void> {
  return apiRequest<void>(`/api/resumes/${resumeId}`, token, {
    method: "DELETE",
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

export async function fetchTracker(token: string): Promise<TrackerResponse> {
  return apiRequest<TrackerResponse>("/api/tracker", token, {
    method: "GET",
  });
}

export async function createApplication(
  token: string,
  payload: ApplicationInput,
): Promise<Application> {
  return apiRequest<Application>("/api/tracker/applications", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateApplication(
  token: string,
  applicationId: string,
  payload: Partial<ApplicationInput> & { stage?: Application["stage"] },
): Promise<Application> {
  return apiRequest<Application>(
    `/api/tracker/applications/${applicationId}`,
    token,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteApplication(
  token: string,
  applicationId: string,
): Promise<void> {
  return apiRequest<void>(
    `/api/tracker/applications/${applicationId}`,
    token,
    { method: "DELETE" },
  );
}

export async function createApplicationEvent(
  token: string,
  applicationId: string,
  payload: ApplicationEventInput,
): Promise<ApplicationEvent> {
  return apiRequest<ApplicationEvent>(
    `/api/tracker/applications/${applicationId}/events`,
    token,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function updateApplicationEvent(
  token: string,
  eventId: string,
  payload: Partial<ApplicationEventInput> & { completed?: boolean },
): Promise<ApplicationEvent> {
  return apiRequest<ApplicationEvent>(`/api/tracker/events/${eventId}`, token, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteApplicationEvent(
  token: string,
  eventId: string,
): Promise<void> {
  return apiRequest<void>(`/api/tracker/events/${eventId}`, token, {
    method: "DELETE",
  });
}

export async function deleteAccount(
  token: string,
  code: string,
  confirmHandle: string,
): Promise<void> {
  return apiRequest<void>("/api/account", token, {
    method: "DELETE",
    body: JSON.stringify({ code, confirm_handle: confirmHandle }),
  });
}

export async function fetchGithubRepos(
  token: string,
  username: string,
): Promise<GithubReposResult> {
  return apiRequest<GithubReposResult>(
    `/api/github/repos?username=${encodeURIComponent(username)}`,
    token,
    { method: "GET" },
  );
}

export async function importGithubRepos(
  token: string,
  items: GithubRepoInput[],
): Promise<GithubImportResult> {
  return apiRequest<GithubImportResult>("/api/github/import", token, {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}

export async function recheckUpload(
  token: string,
  uploadId: string,
): Promise<UploadRecheckResult> {
  return apiRequest<UploadRecheckResult>(
    `/api/uploads/${encodeURIComponent(uploadId)}/recheck`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ consent: true, provider: "auto" }),
    },
  );
}
