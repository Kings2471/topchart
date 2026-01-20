"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, RefreshCw, Search, Users } from "lucide-react";

type AdminUser = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  wallet_balance: number;
  is_verified: boolean;
  created_at: string;
  role: string;
};

export default function AdminUsersPage() {
  const sp = useSearchParams();
  const initialRecent = sp.get("recentDays") || "";
  const initialQ = sp.get("q") || "";

  const [q, setQ] = useState(initialQ);
  const [recentDays, setRecentDays] = useState(initialRecent);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const title = useMemo(() => {
    if (recentDays) return `Users (last ${recentDays} days)`;
    return "Users";
  }, [recentDays]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const url = new URL("/api/admin/users", window.location.origin);
      if (q.trim()) url.searchParams.set("q", q.trim());
      if (recentDays.trim()) url.searchParams.set("recentDays", recentDays.trim());
      url.searchParams.set("limit", "2000");
      const res = await fetch(url.toString(), { credentials: "include", cache: "no-store" });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to load users");
      setUsers(data.users || []);
      setTotal(Number(data.total ?? (data.users || []).length));
    } catch (e: any) {
      setError(e?.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
            <Users className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">{title}</h2>
            <Badge variant="secondary">{total}</Badge>
          </div>
        </div>
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader className="space-y-2">
          <CardTitle className="text-base">Search & Filters</CardTitle>
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative w-full md:w-[360px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, phone..." className="pl-9" />
            </div>
            <Input
              value={recentDays}
              onChange={(e) => setRecentDays(e.target.value)}
              placeholder="recentDays (e.g. 7)"
              className="w-full md:w-[180px]"
              inputMode="numeric"
            />
            <Button onClick={load} disabled={loading}>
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
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Verified</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                      No users found.
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>{u.first_name} {u.last_name}</TableCell>
                      <TableCell className="font-mono text-xs">{u.email}</TableCell>
                      <TableCell className="font-mono text-xs">{u.phone}</TableCell>
                      <TableCell>
                        <Badge variant={String(u.role).toUpperCase() === "ADMIN" ? "default" : "secondary"}>
                          {String(u.role).toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.is_verified ? "default" : "secondary"}>
                          {u.is_verified ? "Yes" : "No"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {u.created_at ? new Date(u.created_at).toLocaleString() : "-"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

