"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { login, type LoginResult } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/constants";

export type LoginState = {
  error?: string;
};

function safeNext(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") return "/companies";
  return value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/companies";
}

export async function loginAction(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Enter your email and password." };
  }

  let result: LoginResult;
  try {
    result = await login(email, password);
  } catch {
    return {
      error:
        "Can't reach the API. Make sure the backend is running, then try again.",
    };
  }

  if (!result.ok) {
    return {
      error:
        result.status === 401
          ? "Invalid email or password."
          : "Sign-in is unavailable right now. Try again in a moment.",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, result.data.access_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: result.data.expires_in,
  });

  redirect(safeNext(formData.get("next")));
}
