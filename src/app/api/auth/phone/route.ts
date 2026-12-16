import { NextRequest, NextResponse } from "next/server";
import {
  createSignedToken,
  getAuthenticatedPhone,
  USER_PHONE_COOKIE_NAME,
} from "@/lib/auth";
import { validateAndNormalizePhone } from "@/lib/phone";
import { getDatabase } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const phone = await getAuthenticatedPhone();
  if (!phone) {
    return NextResponse.json({ phone: null, likedCoverIds: [] });
  }
  const db = await getDatabase();
  return NextResponse.json({
    phone,
    likedCoverIds: db.userLikes[phone] || [],
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { phone?: string };
    const result = validateAndNormalizePhone(body.phone || "");

    if (!result.valid) {
      return NextResponse.json(
        { error: result.error || "Invalid mobile number." },
        { status: 400 }
      );
    }

    const db = await getDatabase();
    const likedCoverIds = db.userLikes[result.normalized] || [];
    const token = createSignedToken(`phone:${result.normalized}`);

    const response = NextResponse.json({
      phone: result.normalized,
      formatted: result.formatted,
      likedCoverIds,
    });

    response.cookies.set(USER_PHONE_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 14 * 24 * 60 * 60,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to process login request." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(USER_PHONE_COOKIE_NAME);
  return response;
}
