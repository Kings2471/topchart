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
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const limit = clampInt(url.searchParams.get("limit"), 50, 1, 200);
    const offset = clampInt(url.searchParams.get("offset"), 0, 0, 1_000_000);

    const whereParts: string[] = [`s.expires_at > NOW()`];
    const args: any[] = [];

    if (q) {
      args.push(`%${q}%`);
      whereParts.push(
        `(LOWER(u.email) LIKE $${args.length} OR LOWER(u.first_name) LIKE $${args.length} OR LOWER(u.last_name) LIKE $${args.length} OR u.phone LIKE $${args.length})`
      );
    }
    const where = `WHERE ${whereParts.join(" AND ")}`;

    const [countRows, rows] = await Promise.all([
      (sql as any).unsafe(
        `SELECT COUNT(*)::int AS count FROM (
          SELECT u.id
          FROM auth_sessions s
          JOIN users u ON u.id::text = s.user_id::text
          ${where}
          GROUP BY u.id
        ) x`,
        args
      ),
      (sql as any).unsafe(
        `SELECT
          u.id,
          u.email,
          u.first_name,
          u.last_name,
          u.phone,
          u.role,
          COUNT(*)::int AS active_sessions,
          MAX(s.expires_at) AS session_expires_at
        FROM auth_sessions s
        JOIN users u ON u.id::text = s.user_id::text
        ${where}
        GROUP BY u.id, u.email, u.first_name, u.last_name, u.phone, u.role
        ORDER BY active_sessions DESC, session_expires_at DESC
        LIMIT ${limit} OFFSET ${offset}`,
        args
      ),
    ]);

    const usersArray = Array.isArray(rows) ? rows : [];
    const totalCount = Array.isArray(countRows) && countRows.length > 0 ? Number(countRows[0]?.count ?? 0) : 0;

    return NextResponse.json(
      { success: true, users: usersArray, total: totalCount, limit, offset },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin active users error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

