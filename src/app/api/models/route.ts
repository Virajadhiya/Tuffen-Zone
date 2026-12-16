import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { addPhoneModel, removePhoneModel } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    brand?: string;
    name?: string;
    series?: string;
    popular?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  if (!body.brand?.trim() || !body.name?.trim()) {
    return NextResponse.json(
      { error: "Brand and model name are required." },
      { status: 400 }
    );
  }

  try {
    const model = await addPhoneModel({
      brand: body.brand,
      name: body.name,
      series: body.series,
      popular: body.popular,
    });

    return NextResponse.json({ model }, { status: 201 });
  } catch (err) {
    console.error("POST /api/models error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add phone model" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ error: "Model id required" }, { status: 400 });
  }

  try {
    const ok = await removePhoneModel(id);
    if (!ok) {
      return NextResponse.json({ error: "Model not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/models error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove phone model" },
      { status: 500 }
    );
  }
}
