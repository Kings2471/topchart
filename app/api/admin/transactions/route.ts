import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function clampInt(value: string | null, def: number, min: number, max: number) {
  const n = value == null ? def : Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) {
      return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
    }

    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim();
    const status = (url.searchParams.get("status") || "").trim();
    const type = (url.searchParams.get("type") || "").trim();
    const limit = clampInt(url.searchParams.get("limit"), 50, 1, 200);
    const offset = clampInt(url.searchParams.get("offset"), 0, 0, 1_000_000);

    const whereParts: string[] = [];
    const args: any[] = [];

    if (q) {
      const searchPattern = `%${q.toLowerCase()}%`;
      args.push(searchPattern);
      whereParts.push(
        `(t.reference ILIKE $${args.length} OR COALESCE(t.description,'') ILIKE $${args.length} OR COALESCE(t.phone_number,'') ILIKE $${args.length} OR u.email ILIKE $${args.length})`
      );
    }
    if (status) {
      args.push(status.toLowerCase());
      whereParts.push(`LOWER(t.status) = $${args.length}`);
    }
    if (type) {
      args.push(type.toLowerCase());
      whereParts.push(`LOWER(t.type) = $${args.length}`);
    }
    const where = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : "";

    // Query to get total count
    const countQuery = `SELECT COUNT(*)::int AS count
      FROM transactions t
      LEFT JOIN users u ON u.id::text = t.user_id::text
      ${where}`;

    // Query to get transactions with user details
    const dataQuery = `SELECT
        t.id,
        t.user_id,
        t.type,
        t.amount,
        t.status,
        t.reference,
        t.description,
        t.network,
        t.phone_number,
        t.data_plan,
        t.payment_method,
        t.metadata,
        t.created_at,
        u.email AS user_email,
        u.first_name AS user_first_name,
        u.last_name AS user_last_name
      FROM transactions t
      LEFT JOIN users u ON u.id::text = t.user_id::text
      ${where}
      ORDER BY t.created_at DESC
      LIMIT ${limit} OFFSET ${offset}`;

    const [countRows, rows] = await Promise.all([
      (sql as any).unsafe(countQuery, args),
      (sql as any).unsafe(dataQuery, args),
    ]);

    const transactionsArray = Array.isArray(rows) ? rows : [];
    const totalCount = Array.isArray(countRows) && countRows.length > 0 ? Number(countRows[0]?.count ?? 0) : 0;

    console.log("Admin transactions query result:", {
      totalCount,
      transactionsFound: transactionsArray.length,
      where,
      argsLength: args.length,
    });

    return NextResponse.json(
      { success: true, transactions: transactionsArray, total: totalCount, limit, offset },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Admin transactions error:", error);
    const errorMessage = error?.message || "Internal server error";
    return NextResponse.json({ success: false, error: errorMessage }, { status: 500 });
  }
}

