import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { createCover, getDatabase } from "@/lib/storage";
import { CoverStyle } from "@/types";

export const dynamic = "force-dynamic";

const ALLOWED_STYLES = new Set<CoverStyle>([
  "MagSafe",
  "Matte",
  "Transparent",
  "Leather",
  "Aramid",
  "Rugged",
  "Designer",
  "Silicone",
]);

export async function GET() {
  const db = await getDatabase();
  return NextResponse.json({ covers: db.covers });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      title?: string;
      style?: CoverStyle;
      colorName?: string;
      description?: string;
      highlights?: string[];
      modelIds?: string[];
      isNewLaunch?: boolean;
      imageDataUrl?: string;
    };

    if (!body.imageDataUrl) {
      return NextResponse.json(
        { error: "Cover photo is required." },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.modelIds) || body.modelIds.length === 0) {
      return NextResponse.json(
        { error: "Select at least one compatible phone model." },
        { status: 400 }
      );
    }

    const style: CoverStyle = ALLOWED_STYLES.has(body.style as CoverStyle)
      ? (body.style as CoverStyle)
      : "Designer";

    const cover = await createCover({
      title: body.title?.trim() || "",
      style,
      colorName: body.colorName?.trim() || "",
      description: body.description?.trim() || "",
      highlights: Array.isArray(body.highlights)
        ? body.highlights.filter(Boolean)
        : [],
      modelIds: body.modelIds,
      isNewLaunch: body.isNewLaunch !== false,
      imageDataUrl: body.imageDataUrl,
    });

    return NextResponse.json({ cover }, { status: 201 });
  } catch (err) {
    console.error("POST /api/covers error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save cover" },
      { status: 500 }
    );
  }
}
