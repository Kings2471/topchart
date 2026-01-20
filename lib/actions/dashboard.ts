"use server";

import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/actions/auth";

export type DashboardTransactionType = "deposit" | "airtime" | "data";
export type DashboardTransactionStatus = "pending" | "success" | "failed";

export interface DashboardTransactionRow {
  id: string;
  type: DashboardTransactionType;
  amount: number;
  status: DashboardTransactionStatus;
  description: string | null;
  network: string | null;
  phone_number: string | null;
  created_at: string;
}

export interface DashboardBeneficiaryRow {
  phone_number: string;
  network: string | null;
  created_at: string;
}

export interface DashboardData {
  totals: {
    totalDeposits: number;
    totalSpend: number;
    airtimeSpend: number;
    dataSpend: number;
    successfulCount: number;
    totalCount: number;
  };
  recentTransactions: DashboardTransactionRow[];
  beneficiaries: DashboardBeneficiaryRow[];
  processingPurchases: DashboardTransactionRow[];
}

export async function getDashboardData(options?: {
  recentLimit?: number;
  beneficiaryLimit?: number;
}): Promise<DashboardData> {
  const recentLimit = options?.recentLimit ?? 5;
  const beneficiaryLimit = options?.beneficiaryLimit ?? 4;

  const user = await getCurrentUser();
  if (!user) {
    return {
      totals: {
        totalDeposits: 0,
        totalSpend: 0,
        airtimeSpend: 0,
        dataSpend: 0,
        successfulCount: 0,
        totalCount: 0,
      },
      recentTransactions: [],
      beneficiaries: [],
      processingPurchases: [],
    };
  }

  const totalsResult = await sql`
    SELECT
      COALESCE(SUM(amount) FILTER (
        WHERE LOWER("status"::text) = 'success'
          AND LOWER("type"::text) = 'deposit'
      ), 0) AS "totalDeposits",
      COALESCE(SUM(amount) FILTER (
        WHERE LOWER("status"::text) = 'success'
          AND LOWER("type"::text) IN ('airtime', 'data')
      ), 0) AS "totalSpend",
      COALESCE(SUM(amount) FILTER (
        WHERE LOWER("status"::text) = 'success'
          AND LOWER("type"::text) = 'airtime'
      ), 0) AS "airtimeSpend",
      COALESCE(SUM(amount) FILTER (
        WHERE LOWER("status"::text) = 'success'
          AND LOWER("type"::text) = 'data'
      ), 0) AS "dataSpend",
      COALESCE(COUNT(*) FILTER (WHERE LOWER("status"::text) = 'success'), 0) AS "successfulCount",
      COALESCE(COUNT(*), 0) AS "totalCount"
    FROM transactions
    WHERE "userId" = ${user.id}
  `;

  const totalsRow = (totalsResult?.[0] ?? {}) as any;

  const recentTransactions = (await sql`
    SELECT
      id,
      type,
      amount,
      status,
      metadata,
      "createdAt"
    FROM transactions
    WHERE "userId" = ${user.id}
    ORDER BY "createdAt" DESC
    LIMIT ${recentLimit}
  `).map((row: any) => ({
    id: row.id,
    type: String(row.type || "").toLowerCase() as DashboardTransactionType,
    amount: Number(row.amount ?? 0),
    status: String(row.status || "").toLowerCase() as DashboardTransactionStatus,
    description: row.metadata?.description ?? null,
    network: row.metadata?.network ?? null,
    phone_number: row.metadata?.phoneNumber ?? null,
    created_at: row.createdAt,
  })) as DashboardTransactionRow[];

  const processingPurchases = (await sql`
    SELECT
      id,
      type,
      amount,
      status,
      metadata,
      "createdAt"
    FROM transactions
    WHERE "userId" = ${user.id}
      AND type IN ('AIRTIME', 'DATA')
      AND status = 'PENDING'
    ORDER BY "createdAt" DESC
    LIMIT 10
  `).map((row: any) => ({
    id: row.id,
    type: String(row.type || "").toLowerCase() as DashboardTransactionType,
    amount: Number(row.amount ?? 0),
    status: String(row.status || "").toLowerCase() as DashboardTransactionStatus,
    description: row.metadata?.description ?? null,
    network: row.metadata?.network ?? null,
    phone_number: row.metadata?.phoneNumber ?? null,
    created_at: row.createdAt,
  })) as DashboardTransactionRow[];

  const beneficiaries = (await sql`
    SELECT DISTINCT ON (
      COALESCE(
        metadata->>'phoneNumber',
        metadata->>'phone_number'
      )
    )
      COALESCE(
        metadata->>'phoneNumber',
        metadata->>'phone_number'
      ) AS phone_number,
      COALESCE(
        metadata->>'network',
        metadata->>'network_name'
      ) AS network,
      "createdAt" AS created_at
    FROM transactions
    WHERE "userId" = ${user.id}
      AND "status" = 'SUCCESS'
      AND "type" IN ('AIRTIME', 'DATA')
      AND COALESCE(
        metadata->>'phoneNumber',
        metadata->>'phone_number'
      ) IS NOT NULL
    ORDER BY
      COALESCE(
        metadata->>'phoneNumber',
        metadata->>'phone_number'
      ),
      "createdAt" DESC
    LIMIT ${beneficiaryLimit}
  `) as unknown as DashboardBeneficiaryRow[];

  return {
    totals: {
      totalDeposits: Number(totalsRow.totalDeposits ?? 0),
      totalSpend: Number(totalsRow.totalSpend ?? 0),
      airtimeSpend: Number(totalsRow.airtimeSpend ?? 0),
      dataSpend: Number(totalsRow.dataSpend ?? 0),
      successfulCount: Number(totalsRow.successfulCount ?? 0),
      totalCount: Number(totalsRow.totalCount ?? 0),
    },
    recentTransactions,
    beneficiaries,
    processingPurchases,
  };
}

