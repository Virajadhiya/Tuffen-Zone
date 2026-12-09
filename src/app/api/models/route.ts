import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { addPhoneModel, removePhoneModel } from "@/lib/storage";

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      brand?: string;
      name?: string;
      series?: string;
      popular?: boolean;
    };

    if (!body.brand?.trim() || !body.name?.trim()) {
      return NextResponse.json(
        { error: "Brand and model name are required." },
        { status: 400 }
      );
    }

    const model = await addPhoneModel({
      brand: body.brand,
      name: body.name,
      series: body.series,
      popular: body.popular,
    });

    return NextResponse.json({ model }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to add phone model" },
      { status: 400 }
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
  const ok = await removePhoneModel(id);
  if (!ok) {
    return NextResponse.json({ error: "Model not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
