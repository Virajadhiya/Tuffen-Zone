import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { updateStoreSettings } from "@/lib/storage";
import { StoreSettings } from "@/types";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let patch: Partial<StoreSettings>;
  try {
    patch = (await req.json()) as Partial<StoreSettings>;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload" },
      { status: 400 }
    );
  }

  try {
    const settings = await updateStoreSettings(patch);
    return NextResponse.json({ settings });
  } catch (err) {
    console.error("PATCH /api/settings error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update store settings",
      },
      { status: 500 }
    );
  }
}
