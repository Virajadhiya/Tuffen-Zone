import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedPhone } from "@/lib/auth";
import { validateAndNormalizePhone } from "@/lib/phone";
import { toggleCoverLike } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { coverId?: string; phone?: string };
    const coverId = (body.coverId || "").trim();

    if (!coverId) {
      return NextResponse.json(
        { error: "coverId is required" },
        { status: 400 }
      );
    }

    let phone = await getAuthenticatedPhone();
    if (!phone && body.phone) {
      const check = validateAndNormalizePhone(body.phone);
      if (check.valid) phone = check.normalized;
    }

    if (!phone) {
      return NextResponse.json(
        { error: "Phone login required to like covers", requiresAuth: true },
        { status: 401 }
      );
    }

    const result = await toggleCoverLike(phone, coverId);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to toggle like";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
