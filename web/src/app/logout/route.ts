import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/constants";

async function clearAndRedirect(request: NextRequest) {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);

  const expired = request.nextUrl.searchParams.get("expired");
  if (expired === "1") redirect("/login?expired=1");
  const deleted = request.nextUrl.searchParams.get("deleted");
  redirect(deleted === "1" ? "/login?deleted=1" : "/login");
}

export async function GET(request: NextRequest) {
  await clearAndRedirect(request);
}

export async function POST(request: NextRequest) {
  await clearAndRedirect(request);
}
