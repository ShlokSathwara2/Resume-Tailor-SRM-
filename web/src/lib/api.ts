import "server-only";

import type { CompanyListResponse, TokenResponse } from "./types";

const API_URL = (process.env.API_URL ?? "http://127.0.0.1:8000").replace(
  /\/+$/,
  "",
);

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
  const response = await fetch(`${API_URL}/api/auth/login`, {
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
  const url = new URL(`${API_URL}/api/companies`);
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
