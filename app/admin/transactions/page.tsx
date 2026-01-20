"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, RefreshCw, Search, BarChart3 } from "lucide-react";

type Tx = {
  id: string;
  user_id: string;
  type: string;
  amount: number;
  status: string;
  reference: string;
  description?: string;
  created_at: string;
  user_email?: string;
  user_first_name?: string;
  user_last_name?: string;
};

export default function AdminTransactionsPage() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const [status, setStatus] = useState(sp.get("status") || "");
  const [type, setType] = useState(sp.get("type") || "");

  const [rows, setRows] = useState<Tx[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const limit = 50;

  async function load(nextPage = page) {
    setLoading(true);
    setError(null);
    try {
      const url = new URL("/api/admin/transactions", window.location.origin);
      url.searchParams.set("limit", String(limit));
      url.searchParams.set("offset", String(nextPage * limit));
      if (q.trim()) url.searchParams.set("q", q.trim());
      if (status.trim()) url.searchParams.set("status", status.trim());
      if (type.trim()) url.searchParams.set("type", type.trim());
      const res = await fetch(url.toString(), { credentials: "include", cache: "no-store" });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to load transactions");
      const transactions = Array.isArray(data.transactions) ? data.transactions : [];
      setRows(transactions);
      setTotal(Number(data.total ?? 0));
    } catch (e: any) {
      setError(e?.message || "Failed to load transactions");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(0);
    setPage(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Dashboard
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Transactions</h2>
            <Badge variant="secondary">{total}</Badge>
          </div>
        </div>
        <Button variant="outline" onClick={() => load(page)} disabled={loading}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader className="space-y-2">
          <CardTitle className="text-base">Search & Filters</CardTitle>
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative w-full lg:w-[420px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search reference, email, phone, description..."
                className="pl-9"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setPage(0);
                    load(0);
                  }
                }}
              />
            </div>
            <Input value={status} onChange={(e) => setStatus(e.target.value)} placeholder="status (e.g. SUCCESS)" className="w-full lg:w-[200px]" />
            <Input value={type} onChange={(e) => setType(e.target.value)} placeholder="type (e.g. deposit)" className="w-full lg:w-[200px]" />
            <Button
              onClick={() => {
                setPage(0);
                load(0);
              }}
              disabled={loading}
            >
              Apply
            </Button>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Reference</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : !Array.isArray(rows) || rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                      No transactions found.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {t.created_at ? new Date(t.created_at).toLocaleString() : "-"}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <div className="font-medium">
                            {t.user_first_name || t.user_last_name ? `${t.user_first_name || ""} ${t.user_last_name || ""}`.trim() : "—"}
                          </div>
                          <div className="font-mono text-xs text-muted-foreground">{t.user_email || "—"}</div>
                        </div>
                      </TableCell>
                      <TableCell className="capitalize">{String(t.type || "").toLowerCase()}</TableCell>
                      <TableCell>
                        <Badge variant={String(t.status || "").toUpperCase() === "SUCCESS" ? "default" : "secondary"}>
                          {String(t.status || "").toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>GH₵{Number(t.amount || 0).toFixed(2)}</TableCell>
                      <TableCell className="font-mono text-xs">{t.reference}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Page {page + 1} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={loading || page <= 0}
                onClick={async () => {
                  const next = Math.max(0, page - 1);
                  setPage(next);
                  await load(next);
                }}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                disabled={loading || page >= totalPages - 1}
                onClick={async () => {
                  const next = Math.min(totalPages - 1, page + 1);
                  setPage(next);
                  await load(next);
                }}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

