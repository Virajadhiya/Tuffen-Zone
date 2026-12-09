import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { updateStoreSettings } from "@/lib/storage";
import { StoreSettings } from "@/types";

export async function PATCH(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const patch = (await req.json()) as Partial<StoreSettings>;
    const settings = await updateStoreSettings(patch);
    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json(
      { error: "Failed to update store settings" },
      { status: 400 }
    );
  }
}
