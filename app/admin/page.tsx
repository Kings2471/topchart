"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Label } from "@/components/ui/label"
import { 
  Users, 
  Settings, 
  BarChart3, 
  LogOut, 
  Shield, 
  AlertTriangle,
  TrendingUp,
  DollarSign,
  Activity,
  Eye,
  Edit,
  Trash2,
  Search,
  Filter,
  Download,
  ChevronDown,
  MoreHorizontal
} from "lucide-react"

interface AdminUser {
  id: string
  email: string
  first_name: string
  last_name: string
  phone: string
  wallet_balance: number
  is_verified: boolean
  created_at: string
  role: string
}

interface AdminStats {
  totalUsers: number
  activeUsers: number
  totalTransactions: number
  totalRevenue: number
  recentSignups: number
}

export default function AdminDashboard() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [pendingPurchases, setPendingPurchases] = useState<any[]>([])
  const [confirmingRef, setConfirmingRef] = useState<string | null>(null)
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null)
  const [roleError, setRoleError] = useState<string | null>(null)
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null)
  const [editMode, setEditMode] = useState<"view" | "edit">("edit")
  const [editForm, setEditForm] = useState({
    email: "",
    first_name: "",
    last_name: "",
    phone: "",
    wallet_balance: "",
    is_verified: false,
    role: "USER",
  })
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    const checkAdminAuth = async () => {
      try {
        const response = await fetch('/api/admin/auth', {
          credentials: 'include',
          cache: 'no-store'
        });
        
        if (response.ok) {
          const result = await response.json();
          if (!result.success) {
            router.replace('/admin/login');
            return false;
          }
          return true;
        } else {
          router.replace('/admin/login');
          return false;
        }
      } catch (error) {
        console.error('Admin auth check failed:', error);
        router.replace('/admin/login');
        return false;
      }
    };

    checkAdminAuth().then((ok) => {
      if (!ok) return;
      setLoading(false);
      loadUsers();
      loadStats();
      loadPendingPurchases();
    });
  }, [router]);

  const updateUserRole = async (userId: string, role: string) => {
    setRoleError(null);
    setUpdatingRoleId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (data.success) {
        await loadUsers();
      } else {
        setRoleError(data.error || "Failed to update role");
      }
    } catch {
      setRoleError("Network error");
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const openUserDialog = (user: AdminUser, mode: "view" | "edit") => {
    setEditMode(mode)
    setEditError(null)
    setEditingUser(user)
    setEditForm({
      email: user.email || "",
      first_name: user.first_name || "",
      last_name: user.last_name || "",
      phone: user.phone || "",
      wallet_balance: String(user.wallet_balance ?? ""),
      is_verified: Boolean(user.is_verified),
      role: String(user.role || "USER").toUpperCase(),
    })
  }

  const closeUserDialog = () => {
    setEditingUser(null)
    setEditError(null)
  }

  const saveUserEdits = async () => {
    if (!editingUser) return
    setSavingEdit(true)
    setEditError(null)
    try {
      const payload = {
        email: editForm.email.trim(),
        first_name: editForm.first_name.trim(),
        last_name: editForm.last_name.trim(),
        phone: editForm.phone.trim(),
        wallet_balance: Number(editForm.wallet_balance || 0),
        is_verified: editForm.is_verified,
        role: editForm.role,
      }
      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (data.success) {
        await loadUsers(searchTerm)
        setEditingUser(null)
      } else if (res.status === 401 || res.status === 403) {
        router.replace("/admin/login")
      } else {
        setEditError(data.error || "Failed to update user")
      }
    } catch {
      setEditError("Network error")
    } finally {
      setSavingEdit(false)
    }
  }

  const deleteUser = async () => {
    if (!deleteTarget) return
    setDeleteError(null)
    setDeletingUserId(deleteTarget.id)
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
      })
      const data = await res.json()
      if (data.success) {
        await loadUsers(searchTerm)
        setDeleteTarget(null)
      } else if (res.status === 401 || res.status === 403) {
        router.replace("/admin/login")
      } else {
        setDeleteError(data.error || "Failed to delete user")
      }
    } catch {
      setDeleteError("Network error")
    } finally {
      setDeletingUserId(null)
    }
  }

  const loadUsers = async (query = "") => {
    try {
      const url = new URL("/api/admin/users", window.location.origin)
      if (query.trim()) url.searchParams.set("q", query.trim())
      const response = await fetch(url.toString(), {
        credentials: 'include',
        cache: 'no-store'
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          const usersArray = Array.isArray(result.users) ? result.users : [];
          setUsers(usersArray);
        } else if (response.status === 401 || response.status === 403) {
          router.replace('/admin/login');
        }
      } else if (response.status === 401 || response.status === 403) {
        router.replace('/admin/login');
      }
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  };

  useEffect(() => {
    const handle = setTimeout(() => {
      loadUsers(searchTerm)
    }, 300)
    return () => clearTimeout(handle)
  }, [searchTerm])

  const loadStats = async () => {
    try {
      const response = await fetch('/api/admin/stats', {
        credentials: 'include',
        cache: 'no-store'
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          setStats(result.stats);
        } else if (response.status === 401 || response.status === 403) {
          router.replace('/');
        }
      } else if (response.status === 401 || response.status === 403) {
        router.replace('/');
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const loadPendingPurchases = async () => {
    try {
      const response = await fetch('/api/admin/purchases', {
        credentials: 'include',
        cache: 'no-store'
      });
      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          const purchasesArray = Array.isArray(result.purchases) ? result.purchases : [];
          setPendingPurchases(purchasesArray);
        } else if (response.status === 401 || response.status === 403) {
          router.replace('/admin/login');
        }
      } else if (response.status === 401 || response.status === 403) {
        router.replace('/admin/login');
      }
    } catch (error) {
      console.error('Failed to load pending purchases:', error);
    }
  };

  const confirmPendingPurchase = async (reference: string) => {
    try {
      setConfirmingRef(reference);
      const response = await fetch('/api/admin/purchases', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference })
      });
      const result = await response.json();
      if (result.success) {
        await loadPendingPurchases();
        await loadUsers();
        await loadStats();
      } else if (response.status === 401 || response.status === 403) {
        router.replace('/');
      }
    } catch (error) {
      console.error('Failed to confirm purchase:', error);
    } finally {
      setConfirmingRef(null);
    }
  };

  const filteredUsers = users.filter(user => 
    user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.last_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.phone.includes(searchTerm)
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Admin Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Shield className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-bold">Admin Dashboard</h1>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="outline" onClick={() => router.push('/dashboard')}>
                <Users className="w-4 h-4 mr-2" />
                User Dashboard
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  await fetch("/api/auth/logout", { method: "POST", credentials: "include" })
                  router.replace("/admin/login")
                }}
              >
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        {/* Pending Airtime/Data Purchases */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center">
              <AlertTriangle className="w-5 h-5 mr-2" />
              Pending Airtime & Data Purchases
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pendingPurchases.length === 0 ? (
              <p className="text-sm text-muted-foreground">No pending purchases.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-3 font-medium">Type</th>
                      <th className="text-left p-3 font-medium">User</th>
                      <th className="text-left p-3 font-medium">Phone</th>
                      <th className="text-left p-3 font-medium">Amount</th>
                      <th className="text-left p-3 font-medium">Created</th>
                      <th className="text-left p-3 font-medium">Reference</th>
                      <th className="text-left p-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingPurchases.map((p) => (
                      <tr key={p.reference} className="border-b hover:bg-muted/50">
                        <td className="p-3 capitalize">{p.type}</td>
                        <td className="p-3">
                          <div className="font-medium">
                            {p.user?.first_name} {p.user?.last_name}
                          </div>
                          <div className="text-sm text-muted-foreground">{p.user?.email}</div>
                        </td>
                        <td className="p-3">{p.phoneNumber || p.metadata?.phoneNumber || p.user?.phone}</td>
                        <td className="p-3">GH₵{Number(p.amount || 0).toFixed(2)}</td>
                        <td className="p-3">
                          {p.created_at ? new Date(p.created_at).toLocaleString() : "-"}
                        </td>
                        <td className="p-3 font-mono text-xs">{p.reference}</td>
                        <td className="p-3">
                          <Button
                            size="sm"
                            onClick={() => confirmPendingPurchase(p.reference)}
                            disabled={confirmingRef === p.reference}
                          >
                            {confirmingRef === p.reference ? "Confirming..." : "Confirm & Deduct"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Link href="/admin/users" className="block">
            <Card className="cursor-pointer transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalUsers}</div>
                <p className="text-xs text-muted-foreground">Registered users</p>
              </CardContent>
            </Card>
            </Link>

            <Link href="/admin/active-users" className="block">
            <Card className="cursor-pointer transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Users</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.activeUsers}</div>
                <p className="text-xs text-muted-foreground">Recently active</p>
              </CardContent>
            </Card>
            </Link>

            <Link href="/admin/transactions" className="block">
            <Card className="cursor-pointer transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Transactions</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalTransactions}</div>
                <p className="text-xs text-muted-foreground">Total transactions</p>
              </CardContent>
            </Card>
            </Link>

            <Link href="/admin/transactions?type=deposit&status=success" className="block">
            <Card className="cursor-pointer transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Revenue</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">GH₵{stats.totalRevenue.toFixed(2)}</div>
                <p className="text-xs text-muted-foreground">Total revenue</p>
              </CardContent>
            </Card>
            </Link>

            <Link href="/admin/users?recentDays=7" className="block">
            <Card className="cursor-pointer transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">New Signups</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.recentSignups}</div>
                <p className="text-xs text-muted-foreground">Last 7 days</p>
              </CardContent>
            </Card>
            </Link>
          </div>
        )}

        {/* Users Management */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="w-5 h-5 mr-2" />
              User Management
            </CardTitle>
            <div className="flex items-center space-x-2 ml-auto">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search users..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3 font-medium">Name</th>
                    <th className="text-left p-3 font-medium">Email</th>
                    <th className="text-left p-3 font-medium">Phone</th>
                    <th className="text-left p-3 font-medium">Balance</th>
                    <th className="text-left p-3 font-medium">Status</th>
                    <th className="text-left p-3 font-medium">Role</th>
                    <th className="text-left p-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="border-b hover:bg-muted/50">
                      <td className="p-3">
                        <div className="flex items-center space-x-2">
                          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                            <span className="text-xs font-medium">
                              {user.first_name[0]}{user.last_name[0]}
                            </span>
                          </div>
                          <div>
                            <div className="font-medium">{user.first_name} {user.last_name}</div>
                            <div className="text-sm text-muted-foreground">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">{user.email}</td>
                      <td className="p-3">{user.phone}</td>
                      <td className="p-3">GH₵{user.wallet_balance.toFixed(2)}</td>
                      <td className="p-3">
                        <Badge variant={user.is_verified ? "default" : "secondary"}>
                          {user.is_verified ? "Verified" : "Unverified"}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col gap-1">
                          {roleError && <p className="text-xs text-destructive">{roleError}</p>}
                          <select
                            value={user.role || "USER"}
                            onChange={(e) => updateUserRole(user.id, e.target.value)}
                            disabled={updatingRoleId === user.id}
                            className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                          >
                            <option value="USER">USER</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center space-x-2">
                          <Button variant="outline" size="sm" onClick={() => openUserDialog(user, "view")}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => openUserDialog(user, "edit")}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              setDeleteError(null)
                              setDeleteTarget(user)
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Dialog open={Boolean(editingUser)} onOpenChange={(open) => (!open ? closeUserDialog() : null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{editMode === "view" ? "User details" : "Edit user"}</DialogTitle>
              <DialogDescription>
                {editMode === "view"
                  ? "View user profile information."
                  : "Update user details and save changes."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-first-name">First name</Label>
                <Input
                  id="edit-first-name"
                  value={editForm.first_name}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, first_name: e.target.value }))}
                  disabled={editMode === "view"}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-last-name">Last name</Label>
                <Input
                  id="edit-last-name"
                  value={editForm.last_name}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, last_name: e.target.value }))}
                  disabled={editMode === "view"}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))}
                  disabled={editMode === "view"}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-phone">Phone</Label>
                <Input
                  id="edit-phone"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, phone: e.target.value }))}
                  disabled={editMode === "view"}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-balance">Wallet balance (GHS)</Label>
                <Input
                  id="edit-balance"
                  type="number"
                  inputMode="decimal"
                  value={editForm.wallet_balance}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, wallet_balance: e.target.value }))}
                  disabled={editMode === "view"}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-role">Role</Label>
                <select
                  id="edit-role"
                  value={editForm.role}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, role: e.target.value }))}
                  disabled={editMode === "view"}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="USER">USER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div className="flex items-center gap-3">
                <Checkbox
                  id="edit-verified"
                  checked={editForm.is_verified}
                  onCheckedChange={(checked) =>
                    setEditForm((prev) => ({ ...prev, is_verified: checked === true }))
                  }
                  disabled={editMode === "view"}
                />
                <Label htmlFor="edit-verified">Verified</Label>
              </div>
              {editError && <p className="text-sm text-destructive">{editError}</p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeUserDialog}>
                Close
              </Button>
              {editMode === "edit" && (
                <Button onClick={saveUserEdits} disabled={savingEdit}>
                  {savingEdit ? "Saving..." : "Save changes"}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => (!open ? setDeleteTarget(null) : null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete user?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently remove the user account and related sessions.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {deleteError && <p className="text-sm text-destructive">{deleteError}</p>}
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={deleteUser} disabled={deletingUserId === deleteTarget?.id}>
                {deletingUserId === deleteTarget?.id ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
