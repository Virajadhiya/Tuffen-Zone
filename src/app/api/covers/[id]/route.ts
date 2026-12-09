import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { deleteCover, updateCover } from "@/lib/storage";
import { CoverStyle } from "@/types";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      title?: string;
      style?: CoverStyle;
      colorName?: string;
      description?: string;
      highlights?: string[];
      modelIds?: string[];
      isNewLaunch?: boolean;
    };

    const updated = await updateCover(id, body);
    if (!updated) {
      return NextResponse.json({ error: "Cover not found" }, { status: 404 });
    }
    return NextResponse.json({ cover: updated });
  } catch {
    return NextResponse.json(
      { error: "Failed to update cover" },
      { status: 400 }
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

  const { id } = await context.params;
  const ok = await deleteCover(id);
  if (!ok) {
    return NextResponse.json({ error: "Cover not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
