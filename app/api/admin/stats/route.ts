import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

async function tableExists(table: string) {
  try {
    const rows = await sql`
      SELECT EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = ${table}
      ) AS exists
    `;
    return Boolean((rows as any[])[0]?.exists);
  } catch (error) {
    console.error(`Admin stats tableExists ${table} error:`, error);
    return false;
  }
}

async function safeNumberQuery(label: string, query: () => Promise<any[]>, fallback = 0) {
  try {
    const rows = await query();
    const value = Array.isArray(rows) && rows.length > 0 ? rows[0]?.value : 0;
    const num = Number(value ?? 0);
    return Number.isFinite(num) ? num : fallback;
  } catch (error) {
    console.error(`Admin stats ${label} error:`, error);
    return fallback;
  }
}

async function safeRowsQuery<T = Record<string, any>>(label: string, query: () => Promise<T[]>, fallback: T[] = []) {
  try {
    const rows = await query();
    return Array.isArray(rows) ? rows : fallback;
  } catch (error) {
    console.error(`Admin stats ${label} error:`, error);
    return fallback;
  }
}

export async function GET(request: NextRequest) {
  try {
    // Check if user is admin
    const admin = await requireAdmin();
    if (!admin.ok) {
      return NextResponse.json(
        { success: false, error: admin.error },
        { status: admin.status }
      );
    }

    const [usersExists, transactionsExists, authSessionsExists, sessionsExists] = await Promise.all([
      tableExists("users"),
      tableExists("transactions"),
      tableExists("auth_sessions"),
      tableExists("sessions"),
    ]);

    const totalUsersPromise = usersExists
      ? safeNumberQuery("total_users", () => sql`SELECT COUNT(*)::int AS value FROM users`)
      : Promise.resolve(0);

    const totalTransactionsPromise = transactionsExists
      ? safeNumberQuery("total_transactions", () => sql`SELECT COUNT(*)::int AS value FROM transactions`)
      : Promise.resolve(0);

    const recentSignupRowsPromise = usersExists
      ? safeRowsQuery("recent_signups", () => sql`
          SELECT COALESCE(to_jsonb(u)->>'created_at', to_jsonb(u)->>'createdAt') AS created_at
          FROM users u
        `)
      : Promise.resolve([]);

    const revenueRowsPromise = transactionsExists
      ? safeRowsQuery("total_revenue", () => sql`
          SELECT
            COALESCE(to_jsonb(t)->>'status', '') AS status,
            COALESCE(to_jsonb(t)->>'type', '') AS type,
            COALESCE(
              to_jsonb(t)->>'amount',
              to_jsonb(t)->>'amount_paid',
              to_jsonb(t)->>'amountPaid',
              ''
            ) AS amount
          FROM transactions t
        `)
      : Promise.resolve([]);

    const activeSessionRowsPromise = authSessionsExists
      ? safeRowsQuery("active_users", () => sql`
          SELECT
            COALESCE(to_jsonb(s)->>'user_id', to_jsonb(s)->>'userId') AS user_id,
            COALESCE(to_jsonb(s)->>'expires_at', to_jsonb(s)->>'expiresAt') AS expires_at
          FROM auth_sessions s
        `)
      : sessionsExists
        ? safeRowsQuery("active_users_sessions", () => sql`
            SELECT
              COALESCE(to_jsonb(s)->>'user_id', to_jsonb(s)->>'userId') AS user_id,
              COALESCE(to_jsonb(s)->>'expires_at', to_jsonb(s)->>'expiresAt') AS expires_at
            FROM sessions s
          `)
        : Promise.resolve([]);

    const [totalUsers, totalTransactions, recentSignupRows, revenueRows, activeSessionRows] = await Promise.all([
      totalUsersPromise,
      totalTransactionsPromise,
      recentSignupRowsPromise,
      revenueRowsPromise,
      activeSessionRowsPromise,
    ]);

    const now = Date.now();
    const cutoff = now - 7 * 24 * 60 * 60 * 1000;

    const recentSignups = Array.isArray(recentSignupRows)
      ? recentSignupRows.reduce((count, row: any) => {
          const raw = row?.created_at;
          if (!raw) return count;
          const ts = Date.parse(String(raw));
          if (!Number.isNaN(ts) && ts > cutoff) return count + 1;
          return count;
        }, 0)
      : 0;

    const totalRevenue = Array.isArray(revenueRows)
      ? revenueRows.reduce((sum, row: any) => {
          const status = String(row?.status ?? "").toLowerCase();
          const type = String(row?.type ?? "").toLowerCase();
          if (status !== "success" || type !== "deposit") return sum;
          const amount = Number(row?.amount);
          if (!Number.isFinite(amount)) return sum;
          return sum + amount;
        }, 0)
      : 0;

    const activeUsers = (() => {
      if (!Array.isArray(activeSessionRows)) return 0;
      const active = new Set<string>();
      activeSessionRows.forEach((row: any) => {
        const expiresRaw = row?.expires_at;
        if (!expiresRaw) return;
        const ts = Date.parse(String(expiresRaw));
        if (Number.isNaN(ts) || ts <= now) return;
        const userId = row?.user_id;
        if (userId) active.add(String(userId));
      });
      return active.size;
    })();

    const stats = {
      totalUsers,
      activeUsers,
      totalTransactions,
      totalRevenue,
      recentSignups,
    };

    return NextResponse.json(
      { success: true, stats },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin stats error:", error);
    return NextResponse.json(
      {
        success: true,
        stats: {
          totalUsers: 0,
          activeUsers: 0,
          totalTransactions: 0,
          totalRevenue: 0,
          recentSignups: 0,
        },
      },
      { status: 200 }
    );
  }
}
