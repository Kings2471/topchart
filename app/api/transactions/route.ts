import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "User ID is required" },
        { status: 400 }
      );
    }

    const raw = await sql`
      SELECT 
        id,
        "type",
        amount,
        "status",
        "reference",
        "metadata",
        "createdAt"
      FROM transactions 
      WHERE "userId" = ${userId}
      ORDER BY "createdAt" DESC
      LIMIT 50
    `;

    const transactions = (raw as any[]).map((row) => ({
      id: row.id,
      type: String(row.type || "").toLowerCase(),
      amount: Number(row.amount ?? 0),
      status: String(row.status || "").toLowerCase(),
      description: row.metadata?.description ?? "",
      reference: row.reference,
      metadata: row.metadata ?? null,
      created_at: row.createdAt,
    }));

    return NextResponse.json(
      { success: true, transactions }
    );
  } catch (error) {
    console.error("Get transactions error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
