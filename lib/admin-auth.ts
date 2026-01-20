import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { isAdmin, ROLES } from "@/lib/roles";

export type AdminAuthResult =
  | {
      ok: false;
      status: 401 | 403;
      error: string;
    }
  | {
      ok: true;
      userId: string;
      email: string;
      firstName: string;
      lastName: string;
    };

/**
 * Reusable function to check if the current user is an admin
 * Returns admin user info if authenticated and authorized, otherwise returns error
 */
export async function requireAdmin(): Promise<AdminAuthResult> {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session_token")?.value;

    if (!sessionToken) {
      return { ok: false, status: 401, error: "Unauthorized" };
    }

    const fetchFromAuthSessions = () => sql`
      SELECT
        COALESCE(to_jsonb(s)->>'user_id', to_jsonb(s)->>'userId') AS user_id,
        COALESCE(to_jsonb(u)->>'email', '') AS email,
        COALESCE(to_jsonb(u)->>'first_name', to_jsonb(u)->>'firstName', '') AS first_name,
        COALESCE(to_jsonb(u)->>'last_name', to_jsonb(u)->>'lastName', '') AS last_name,
        COALESCE(to_jsonb(u)->>'role', 'USER') AS role
      FROM auth_sessions s
      JOIN users u ON u.id::text = COALESCE(to_jsonb(s)->>'user_id', to_jsonb(s)->>'userId')
      WHERE COALESCE(to_jsonb(s)->>'token', '') = ${sessionToken}
        AND COALESCE(
          (to_jsonb(s)->>'expires_at')::timestamptz,
          (to_jsonb(s)->>'expiresAt')::timestamptz
        ) > NOW()
      LIMIT 1
    `;

    const fetchFromSessions = () => sql`
      SELECT
        COALESCE(to_jsonb(s)->>'user_id', to_jsonb(s)->>'userId') AS user_id,
        COALESCE(to_jsonb(u)->>'email', '') AS email,
        COALESCE(to_jsonb(u)->>'first_name', to_jsonb(u)->>'firstName', '') AS first_name,
        COALESCE(to_jsonb(u)->>'last_name', to_jsonb(u)->>'lastName', '') AS last_name,
        COALESCE(to_jsonb(u)->>'role', 'USER') AS role
      FROM sessions s
      JOIN users u ON u.id::text = COALESCE(to_jsonb(s)->>'user_id', to_jsonb(s)->>'userId')
      WHERE COALESCE(to_jsonb(s)->>'token', '') = ${sessionToken}
        AND COALESCE(
          (to_jsonb(s)->>'expires_at')::timestamptz,
          (to_jsonb(s)->>'expiresAt')::timestamptz
        ) > NOW()
      LIMIT 1
    `;

    let sessions: any[] = [];
    try {
      sessions = await fetchFromAuthSessions();
    } catch {
      sessions = [];
    }
    if (sessions.length === 0) {
      try {
        sessions = await fetchFromSessions();
      } catch {
        sessions = [];
      }
    }

    if (sessions.length === 0) {
      return { ok: false, status: 401, error: "Session expired" };
    }

    let user = sessions[0] as { user_id: string; email: string; first_name: string; last_name: string; role?: string };

    // Auto-promote known admin account if role is missing/stale
    if (!isAdmin(user.role) && user.user_id === "d413d8f6-f44a-4cca-96c2-cc8e4a25559b" && user.email?.toLowerCase() === "najeebiddrisu79@gmail.com") {
      try {
        const updated = await sql`
          UPDATE users
          SET role = ${ROLES.ADMIN}
          WHERE id::text = ${user.user_id} AND LOWER(email) = ${"najeebiddrisu79@gmail.com"}
          RETURNING role
        `;
        if (updated && updated.length > 0) {
          user = { ...user, role: updated[0].role };
        }
      } catch (e) {
        console.error("Auto-promote admin in requireAdmin failed:", e);
      }
    }

    if (!isAdmin(user.role)) {
      return { ok: false, status: 403, error: "Access denied" };
    }

    return {
      ok: true,
      userId: user.user_id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
    };
  } catch (error) {
    console.error("Admin auth error:", error);
    return { ok: false, status: 401, error: "Internal server error" };
  }
}
