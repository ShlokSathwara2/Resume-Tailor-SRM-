"use server";

import { redirect } from "next/navigation";

import { ApiError, previewRewrite } from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { RewritePreview, RewriteStyle } from "@/lib/types";

export type RewriteActionState = {
  error?: string;
  data?: RewritePreview;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function rewriteItemAction(
  _previous: RewriteActionState,
  formData: FormData,
): Promise<RewriteActionState> {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/tailor");

  const itemId = text(formData, "item_id");
  const companyId = text(formData, "company_id");
  const jdId = text(formData, "jd_id");
  const rawStyle = text(formData, "style");
  const style: RewriteStyle =
    rawStyle === "amazon" || rawStyle === "google" ? rawStyle : "auto";
  const rulesOnly = text(formData, "provider") === "deterministic";

  if (!itemId || !companyId) {
    return { error: "Pick a company and a resume item first." };
  }

  try {
    const data = await previewRewrite(token, {
      item_id: itemId,
      company_id: companyId,
      ...(jdId ? { jd_id: jdId } : {}),
      style,
      provider: rulesOnly ? "deterministic" : "auto",
    });
    return { data };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/logout?expired=1");
      return { error: error.message };
    }
    return {
      error:
        "The rewrite engine could not be reached. Your master resume is unchanged.",
    };
  }
}
