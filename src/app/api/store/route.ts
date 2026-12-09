import { NextResponse } from "next/server";
import { getAuthenticatedPhone } from "@/lib/auth";
import { getDatabase } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [db, userPhone] = await Promise.all([
      getDatabase(),
      getAuthenticatedPhone(),
    ]);

    const likedCoverIds = userPhone ? db.userLikes[userPhone] || [] : [];

    return NextResponse.json({
      settings: db.settings,
      models: db.models,
      covers: db.covers,
      userPhone,
      likedCoverIds,
    });
  } catch (err) {
    console.error("GET /api/store error:", err);
    return NextResponse.json(
      { error: "Failed to load catalog" },
      { status: 500 }
    );
  }
}
