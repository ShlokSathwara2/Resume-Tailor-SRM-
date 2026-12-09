import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuroraLoginExperience } from "@/components/aurora-login/aurora-login-experience";
import { fetchCurrentUser } from "@/lib/api";
import { getSessionToken } from "@/lib/session";

import "./login-atmosphere.css";

export const metadata: Metadata = {
  title: "Sign in",
};

type LoginPageProps = {
  searchParams: Promise<{
    next?: string | string[];
    expired?: string | string[];
    deleted?: string | string[];
  }>;
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function safeNext(value: string): string {
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    [...value].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
  ) {
    return "/resume";
  }
  return value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = safeNext(first(params.next));
  const expired = first(params.expired) === "1";
  const deleted = first(params.deleted) === "1";

  let authenticatedUser: Awaited<ReturnType<typeof fetchCurrentUser>> | null =
    null;
  const token = await getSessionToken();
  if (token) {
    try {
      authenticatedUser = await fetchCurrentUser(token);
    } catch {
      // Treat an unreadable or expired session as signed out.
    }
  }
  if (authenticatedUser) {
    redirect(authenticatedUser.onboarded_at ? next : "/onboarding");
  }

  return (
    <AuroraLoginExperience
      next={next}
      expired={expired}
      deleted={deleted}
    />
  );
}
