import type { Metadata } from "next";

import { AuthShell } from "@/components/auth-shell";
import { fetchCurrentUser } from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { User } from "@/lib/types";

import { SignupForm } from "./signup-form";

import "../login/login-atmosphere.css";

export const metadata: Metadata = {
  title: "Create account",
};

interface SignupPageProps {
  searchParams: Promise<{ invite?: string }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  let existingUser: User | null = null;
  const token = await getSessionToken();
  if (token) {
    try {
      existingUser = await fetchCurrentUser(token);
    } catch {
      // Treat an unreadable or expired session as signed out.
    }
  }

  const params = await searchParams;
  const inviteCode = params.invite?.trim().toUpperCase() ?? "";

  return (
    <AuthShell
      eyebrow="Invite-only workspace"
      title="Create your account"
      subtitle="A handle, a display name and a six-digit code. We will show your recovery code once."
    >
      <SignupForm existingUser={existingUser} initialInviteCode={inviteCode} />
    </AuthShell>
  );
}
