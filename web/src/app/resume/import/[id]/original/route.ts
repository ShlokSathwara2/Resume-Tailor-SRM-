import { NextRequest, NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/constants";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ detail: "Sign in first." }, { status: 401 });
  }

  const { id } = await context.params;
  let upstream: Response;
  try {
    upstream = await fetch(
      `${apiBaseUrl()}/api/uploads/${encodeURIComponent(id)}/original`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      },
    );
  } catch {
    return NextResponse.json(
      { detail: "The download service could not be reached." },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    let detail = "The original file could not be downloaded.";
    try {
      const body = (await upstream.json()) as { detail?: unknown };
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      // Keep the fallback message.
    }
    return NextResponse.json({ detail }, { status: upstream.status });
  }

  const headers = new Headers();
  headers.set(
    "Content-Type",
    upstream.headers.get("content-type") ?? "application/octet-stream",
  );
  headers.set(
    "Content-Disposition",
    upstream.headers.get("content-disposition") ??
      'attachment; filename="resume-original"',
  );
  headers.set("Cache-Control", "no-store");
  return new NextResponse(await upstream.arrayBuffer(), { headers });
}
