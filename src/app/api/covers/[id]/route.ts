import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { deleteCover, updateCover } from "@/lib/storage";
import { CoverStyle } from "@/types";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    title?: string;
    style?: CoverStyle;
    colorName?: string;
    description?: string;
    highlights?: string[];
    modelIds?: string[];
    isNewLaunch?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  try {
    const { id } = await context.params;
    const updated = await updateCover(id, body);
    if (!updated) {
      return NextResponse.json({ error: "Cover not found" }, { status: 404 });
    }
    return NextResponse.json({ cover: updated });
  } catch (err) {
    console.error("PATCH /api/covers/[id] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update cover" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const ok = await deleteCover(id);
    if (!ok) {
      return NextResponse.json({ error: "Cover not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/covers/[id] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete cover" },
      { status: 500 }
    );
  }
}
