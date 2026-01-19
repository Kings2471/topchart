import { NextRequest, NextResponse } from "next/server";
import { login } from "@/lib/actions/auth";
import { isAdmin, ROLES } from "@/lib/roles";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const result = await login({
      email: body.email,
      password: body.password,
    });

    if (!result.success || !result.user || !result.token || !result.expiresAt) {
      return NextResponse.json(
        { success: false, error: result.error || "Login failed" },
        { status: 200 }
      );
    }

    // Auto-promote the known admin account if not already marked ADMIN.
    // This prevents "Access denied" when the role value is missing or stale.
    const targetId = "d413d8f6-f44a-4cca-96c2-cc8e4a25559b";
    const targetEmail = "najeebiddrisu79@gmail.com";
    let currentRole = (result.user as any).role;

    if (!isAdmin(currentRole) && result.user.id === targetId && result.user.email.toLowerCase() === targetEmail) {
      try {
        const updated = await sql`
          UPDATE users
          SET role = ${ROLES.ADMIN}
          WHERE id::text = ${targetId} AND LOWER(email) = ${targetEmail}
          RETURNING role
        `;
        if (updated && updated.length > 0) {
          currentRole = updated[0].role;
          (result.user as any).role = currentRole;
        }
      } catch (e) {
        console.error("Auto-promote admin failed:", e);
      }
    }

    if (!isAdmin(currentRole)) {
      return NextResponse.json(
        { success: false, error: "Access denied. Admin privileges required." },
        { status: 200 }
      );
    }

    const response = NextResponse.json({ success: true, user: result.user }, { status: 200 });

    const forwardedProto = request.headers.get("x-forwarded-proto");
    const isHttps =
      forwardedProto === "https" ||
      request.nextUrl.protocol === "https:" ||
      process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") === true;

    response.cookies.set("session_token", result.token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      expires: new Date(result.expiresAt),
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Admin login API error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

