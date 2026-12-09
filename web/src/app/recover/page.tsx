import type { Metadata } from "next";

import { AuthShell } from "@/components/auth-shell";
import { fetchCurrentUser } from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { User } from "@/lib/types";

import { RecoverForm } from "./recover-form";

import "../login/login-atmosphere.css";

export const metadata: Metadata = {
  title: "Recover account",
};

export default async function RecoverPage() {
  let existingUser: User | null = null;
  const token = await getSessionToken();
  if (token) {
    try {
      existingUser = await fetchCurrentUser(token);
    } catch {
      // Treat an unreadable or expired session as signed out.
    }
  }

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Recover your account"
      subtitle="Use the recovery code you saved at signup, then choose a new six-digit sign-in code."
    >
      <RecoverForm existingUser={existingUser} />
    </AuthShell>
  );
}
