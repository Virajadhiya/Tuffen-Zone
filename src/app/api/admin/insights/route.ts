import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { computeAdminInsights } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const insights = await computeAdminInsights();
    return NextResponse.json(insights);
  } catch (err) {
    console.error("GET /api/admin/insights error:", err);
    return NextResponse.json(
      { error: "Failed to load insights" },
      { status: 500 }
    );
  }
}
