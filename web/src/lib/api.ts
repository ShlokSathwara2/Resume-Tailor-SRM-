import "server-only";

import type { CompanyListResponse, TokenResponse } from "./types";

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
