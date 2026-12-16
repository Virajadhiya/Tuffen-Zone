import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedPhone } from "@/lib/auth";
import { toggleCoverLike } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: { coverId?: string };
  try {
    body = (await req.json()) as { coverId?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const coverId = (body.coverId || "").trim();
  if (!coverId) {
    return NextResponse.json(
      { error: "coverId is required" },
      { status: 400 }
    );
  }

  const phone = await getAuthenticatedPhone();
  if (!phone) {
    return NextResponse.json(
      { error: "Phone login required to like covers", requiresAuth: true },
      { status: 401 }
    );
  }

  try {
    const result = await toggleCoverLike(phone, coverId);
    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/likes error:", err);
    const message = err instanceof Error ? err.message : "Failed to toggle like";
    return NextResponse.json(
      { error: message },
      { status: message === "Cover not found" ? 404 : 500 }
    );
  }
}
