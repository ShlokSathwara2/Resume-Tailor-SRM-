"use server";

import { redirect } from "next/navigation";

import { ApiError, parseLiveJd } from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { JDParseResponse } from "@/lib/types";

export type JDActionState = {
  error?: string;
  data?: JDParseResponse;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function parseJdAction(
  _previous: JDActionState,
  formData: FormData,
): Promise<JDActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/jd");

  const mode = text(formData, "mode") === "url" ? "url" : "text";
  const jdText = text(formData, "text");
  const jdUrl = text(formData, "url");
  const companyId = text(formData, "company_id");
  const titleHint = text(formData, "title_hint");

  if (mode === "text" && !jdText) {
    return { error: "Paste the full job description first." };
  }
  if (mode === "url" && !jdUrl) {
    return { error: "Enter a job-posting URL first." };
  }

  try {
    const data = await parseLiveJd(token, {
      ...(mode === "text" ? { text: jdText } : { url: jdUrl }),
      ...(companyId ? { company_id: companyId } : {}),
      ...(titleHint ? { title_hint: titleHint } : {}),
    });
    return { data };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/logout?expired=1");
      return { error: error.message };
    }
    return {
      error:
        "Can't reach the parser right now. Try again in a moment, or paste the JD text instead of a URL.",
    };
  }
}
