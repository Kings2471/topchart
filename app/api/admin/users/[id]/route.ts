import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { isValidRole, ROLES } from "@/lib/roles";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

async function getUserColumns() {
  const rows = await sql`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'users'
  `;
  const columns = new Set((rows as any[]).map((row) => row.column_name as string));
  let idColumn = "id";

  try {
    const pkRows = await sql`
      SELECT kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON kcu.table_schema = tc.table_schema
       AND kcu.table_name = tc.table_name
       AND kcu.constraint_name = tc.constraint_name
      WHERE tc.table_schema = 'public'
        AND tc.table_name = 'users'
        AND tc.constraint_type = 'PRIMARY KEY'
      ORDER BY kcu.ordinal_position
      LIMIT 1
    `;
    const pk = (pkRows as any[])[0]?.column_name as string | undefined;
    if (pk && columns.has(pk)) {
      idColumn = pk;
    }
  } catch {
    // ignore metadata lookup failures
  }

  const idCandidates = ["id", "user_id", "userId"].filter((candidate) => columns.has(candidate));

  if (!columns.has(idColumn)) {
    idColumn = idCandidates[0] || idColumn;
  }

  const idColumns = Array.from(new Set([idColumn, ...idCandidates].filter((candidate) => columns.has(candidate))));

  return { columns, idColumn, idColumns };
}

function quoteIdent(name: string) {
  if (/^[a-z_][a-z0-9_]*$/.test(name)) return name;
  return `"${name.replace(/"/g, '""')}"`;
}

/**
 * PATCH /api/admin/users/[id] – update user role (admin only).
 * Body: { role: "USER" | "ADMIN" }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) {
      return NextResponse.json(
        { success: false, error: admin.error },
        { status: admin.status }
      );
    }

    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const { columns, idColumn, idColumns } = await getUserColumns();
    const hasField = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
    const updates: Array<{ column: string; value: any }> = [];

    const pickColumn = (candidates: string[]) => candidates.find((c) => columns.has(c));

    if (hasField("email") && columns.has("email")) {
      updates.push({ column: "email", value: String(body.email || "") });
    }
    if (hasField("phone")) {
      const column = pickColumn(["phone", "phone_number", "phoneNumber"]);
      if (column) updates.push({ column, value: String(body.phone || "") });
    }
    if (hasField("first_name")) {
      const column = pickColumn(["first_name", "firstName"]);
      if (column) updates.push({ column, value: String(body.first_name || "") });
    }
    if (hasField("last_name")) {
      const column = pickColumn(["last_name", "lastName"]);
      if (column) updates.push({ column, value: String(body.last_name || "") });
    }
    if (hasField("wallet_balance")) {
      const column = pickColumn(["wallet_balance", "walletBalance"]);
      if (column) {
        const balance = Number(body.wallet_balance);
        updates.push({ column, value: Number.isFinite(balance) ? balance : 0 });
      }
    }
    if (hasField("is_verified")) {
      const column = pickColumn(["is_verified", "isVerified"]);
      if (column) updates.push({ column, value: Boolean(body.is_verified) });
    }
    if (hasField("role")) {
      const role = String(body.role || "").toUpperCase();
      if (!isValidRole(role)) {
        return NextResponse.json(
          { success: false, error: "Invalid role. Use USER or ADMIN." },
          { status: 400 }
        );
      }
      if (id === admin.userId && role !== ROLES.ADMIN) {
        return NextResponse.json(
          { success: false, error: "You cannot remove your own admin role." },
          { status: 400 }
        );
      }
      if (columns.has("role")) updates.push({ column: "role", value: role });
    }

    if (updates.length === 0) {
      return NextResponse.json(
        { success: false, error: "No fields provided." },
        { status: 400 }
      );
    }

    const assignments: string[] = [];
    const values: any[] = [];
    updates.forEach((update, index) => {
      assignments.push(`${quoteIdent(update.column)} = $${index + 1}`);
      values.push(update.value);
    });

    if (columns.has("updated_at")) {
      assignments.push(`${quoteIdent("updated_at")} = NOW()`);
    } else if (columns.has("updatedAt")) {
      assignments.push(`${quoteIdent("updatedAt")} = NOW()`);
    }

    values.push(id);

    if (!idColumns.length) {
      return NextResponse.json(
        { success: false, error: "No user id column found." },
        { status: 500 }
      );
    }

    const idWhere = idColumns
      .map((column) => `${quoteIdent(column)}::text = $${values.length}`)
      .join(" OR ");
    const updateSql = `UPDATE users SET ${assignments.join(", ")} WHERE ${idWhere} RETURNING ${quoteIdent(idColumn)}`;
    const updated = await (sql as any).unsafe(updateSql, values);

    if (!Array.isArray(updated) || updated.length === 0) {
      return NextResponse.json(
        { success: false, error: "User not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Admin update user error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) {
      return NextResponse.json(
        { success: false, error: admin.error },
        { status: admin.status }
      );
    }

    const { id } = await params;
    if (id === admin.userId) {
      return NextResponse.json(
        { success: false, error: "You cannot delete your own account." },
        { status: 400 }
      );
    }

    const deleteFrom = async (table: string) => {
      try {
        await (sql as any).unsafe(`DELETE FROM ${table} WHERE user_id::text = $1`, [id]);
      } catch {
        try {
          await (sql as any).unsafe(`DELETE FROM ${table} WHERE "userId"::text = $1`, [id]);
        } catch {
          // ignore missing tables/columns
        }
      }
    };

    await deleteFrom("transactions");
    await deleteFrom("wallets");
    await deleteFrom("auth_sessions");
    await deleteFrom("sessions");

    const { idColumn, idColumns } = await getUserColumns();
    if (!idColumns.length) {
      return NextResponse.json(
        { success: false, error: "No user id column found." },
        { status: 500 }
      );
    }
    const deleteWhere = idColumns.map((column) => `${quoteIdent(column)}::text = $1`).join(" OR ");
    const deleted = await (sql as any).unsafe(
      `DELETE FROM users WHERE ${deleteWhere} RETURNING ${quoteIdent(idColumn)}`,
      [id]
    );

    return NextResponse.json({ success: true, deleted: Array.isArray(deleted) ? deleted.length : 0 }, { status: 200 });
  } catch (error) {
    console.error("Admin delete user error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
