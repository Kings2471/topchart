"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useSearchParams, useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { getTransactions } from "@/lib/actions/transactions"
import { formatCurrency } from "@/lib/networks"
import { WalletCard } from "@/components/wallet-card"
import { FundWalletModal } from "@/components/fund-wallet-modal"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import {
  Phone,
  Wifi,
  ArrowDownRight,
  Clock,
  Loader2,
  TrendingUp,
  PiggyBank,
  Users,
  Copy,
  ShieldCheck,
} from "lucide-react"
import { Suspense } from "react"
import Loading from "./loading"

const quickActions = [
  {
    href: "/dashboard/airtime",
    label: "Buy Airtime",
    description: "Instant recharge",
    icon: Phone,
    color: "bg-chart-1/10 text-chart-1",
  },
  {
    href: "/dashboard/data",
    label: "Buy Data",
    description: "All networks",
    icon: Wifi,
    color: "bg-chart-2/10 text-chart-2",
  },
]

interface Transaction {
  id: string
  type: "deposit" | "airtime" | "data"
  amount: number
  status: string
  description: string
  created_at: string
  network?: string | null
  phone_number?: string | null
}

export default function DashboardPage() {
  const { user, refreshUser } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [showFundModal, setShowFundModal] = useState(false)
  const [pendingReference, setPendingReference] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // Handle payment callback from Paystack
  useEffect(() => {
    const payment = searchParams.get("payment")
    const reference = searchParams.get("reference")

    if (payment === "callback" && reference) {
      setPendingReference(reference)
      setShowFundModal(true)
      // Clean up URL
      router.replace("/dashboard", { scroll: false })
    }
  }, [searchParams, router])

  // Handle modal close and cleanup
  const handleModalClose = (open: boolean) => {
    setShowFundModal(open)
    if (!open) {
      setPendingReference(null)
      // Refresh transactions after modal closes
      loadTransactions()
      refreshUser()
    }
  }

  const loadTransactions = async () => {
    if (!user) return
    setLoading(true)
    const result = await getTransactions(undefined, 50)
    setTransactions((result || []) as Transaction[])
    setLoading(false)
  }

  useEffect(() => {
    loadTransactions()
  }, [user])

  const recentTransactions = transactions.slice(0, 5)

  const successful = transactions.filter((t) => t.status === "success")
  const totalDeposits = successful
    .filter((t) => t.type === "deposit")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  const totalSpend = successful
    .filter((t) => t.type === "airtime" || t.type === "data")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  const airtimeSpend = successful
    .filter((t) => t.type === "airtime")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  const dataSpend = successful
    .filter((t) => t.type === "data")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0)

  const spendTotal = airtimeSpend + dataSpend
  const airtimePct = spendTotal > 0 ? Math.round((airtimeSpend / spendTotal) * 100) : 0
  const dataPct = spendTotal > 0 ? Math.round((dataSpend / spendTotal) * 100) : 0

  const beneficiaries = Array.from(
    new Map(
      transactions
        .filter((t) => (t.type === "airtime" || t.type === "data") && t.phone_number)
        .map((t) => [t.phone_number as string, t])
    ).values()
  ).slice(0, 4)

  const referralCode = user ? `Topchart-${user.id.slice(0, 8).toUpperCase()}` : "Topchart-XXXXXX"
  const referralText = `Join me on Topchart Ghana. Use my code ${referralCode} when you sign up!`

  return (
    <Suspense fallback={<Loading />}>
      <div className="space-y-6 pb-16 animate-in fade-in duration-500">
        <div className="animate-in slide-in-from-top-4 duration-500 delay-100">
          <h1 className="text-2xl font-bold text-foreground">
            Welcome back, {user?.firstName}!
          </h1>
          <p className="text-muted-foreground">
            What would you like to do today?
          </p>
        </div>

        <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-200">
          <WalletCard />
        </div>

        <div className="grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300">
          {quickActions.map((action, index) => (
            <Link key={action.href} href={action.href}>
              <Card className="h-full hover:shadow-md transition-all cursor-pointer group animate-in fade-in slide-in-from-left-4 duration-500" style={{ animationDelay: `${300 + index * 100}ms` }}>
                <CardContent className="p-4">
                  <div className={`w-10 h-10 rounded-xl ${action.color} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>
                    <action.icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-semibold text-foreground">{action.label}</h3>
                  <p className="text-sm text-muted-foreground">{action.description}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {/* Feature 1: Quick stats */}
        <div className="grid gap-4 sm:grid-cols-3 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-400">
          <Card className="animate-in fade-in zoom-in duration-500 delay-500">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">Total deposits</p>
                <div className="h-9 w-9 rounded-lg bg-green-500/10 text-green-600 flex items-center justify-center">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-bold">{formatCurrency(totalDeposits)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Based on recent successful transactions</p>
            </CardContent>
          </Card>
          <Card className="animate-in fade-in zoom-in duration-500 delay-600">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">Total spend</p>
                <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <PiggyBank className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-bold">{formatCurrency(totalSpend)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Airtime + Data purchases</p>
            </CardContent>
          </Card>
          <Card className="animate-in fade-in zoom-in duration-500 delay-700">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">Successful transactions</p>
                <div className="h-9 w-9 rounded-lg bg-muted text-foreground flex items-center justify-center">
                  <ArrowDownRight className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-bold">{successful.length}</p>
              <p className="mt-1 text-xs text-muted-foreground">Last {transactions.length} loaded</p>
            </CardContent>
          </Card>
        </div>

        {/* Feature 2: Spending breakdown */}
        <Card className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Spending breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Airtime</span>
                <span className="font-medium text-foreground">
                  {formatCurrency(airtimeSpend)} ({airtimePct}%)
                </span>
              </div>
              <Progress value={airtimePct} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Data</span>
                <span className="font-medium text-foreground">
                  {formatCurrency(dataSpend)} ({dataPct}%)
                </span>
              </div>
              <Progress value={dataPct} />
            </div>
            <p className="text-xs text-muted-foreground">
              Tip: Fund your wallet once, then enjoy instant top-ups anytime.
            </p>
          </CardContent>
        </Card>

        {/* Feature 3: Beneficiaries */}
        <Card className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-600">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg">Recent beneficiaries</CardTitle>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="h-4 w-4" />
              <span>{beneficiaries.length}</span>
            </div>
          </CardHeader>
          <CardContent>
            {beneficiaries.length === 0 ? (
              <p className="text-sm text-muted-foreground">No beneficiaries yet. Your recent numbers will show here.</p>
            ) : (
              <div className="space-y-3">
                {beneficiaries.map((b) => (
                  <div
                    key={b.phone_number || b.id}
                    className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-foreground">{b.phone_number}</p>
                      <p className="text-xs text-muted-foreground">
                        {b.network ? `${b.network} · ` : ""}
                        Last top-up:{" "}
                        {new Date(b.created_at).toLocaleDateString("en-GH", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button asChild size="sm" variant="outline" className="bg-transparent">
                        <Link href={`/dashboard/airtime?phone=${encodeURIComponent(b.phone_number || "")}`}>
                          Airtime
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline" className="bg-transparent">
                        <Link href={`/dashboard/data?phone=${encodeURIComponent(b.phone_number || "")}`}>Data</Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Feature 4: Referral */}
        <Card className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Refer & earn</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Share your referral code with friends. When they join, you’ll both get perks (coming soon).
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 font-mono text-sm text-foreground">
                {referralCode}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="bg-transparent"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(referralText)
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1200)
                  } catch {
                    // ignore
                  }
                }}
              >
                <Copy className="h-4 w-4 mr-2" />
                {copied ? "Copied" : "Copy invite"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Feature 5: Security tip */}
        <Card className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Security</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Keep your account safe</p>
                <p className="text-sm text-muted-foreground">
                  Always log out on shared devices and avoid sharing OTPs or passwords.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline" className="bg-transparent">
                <Link href="/terms">Terms</Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="bg-transparent">
                <Link href="/privacy">Privacy</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-900">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg">Recent Transactions</CardTitle>
            {recentTransactions.length > 0 && (
              <Link href="/dashboard/history">
                <Button variant="ghost" size="sm" className="text-primary">
                  View all
                </Button>
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-8 flex flex-col items-center justify-center">
                <Loader2 className="w-8 h-8 text-primary animate-spin mb-2" />
                <p className="text-sm text-muted-foreground">Loading...</p>
              </div>
            ) : recentTransactions.length === 0 ? (
              <div className="py-8 text-center">
                <Clock className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-muted-foreground">No transactions yet</p>
                <p className="text-sm text-muted-foreground">
                  Your transaction history will appear here
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between py-2 border-b border-border last:border-0"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          tx.type === "deposit"
                            ? "bg-green-500/10 text-green-500"
                            : "bg-chart-1/10 text-chart-1"
                        }`}
                      >
                        {tx.type === "deposit" ? (
                          <ArrowDownRight className="w-5 h-5" />
                        ) : tx.type === "airtime" ? (
                          <Phone className="w-4 h-4" />
                        ) : (
                          <Wifi className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-sm text-foreground">
                          {tx.description}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(tx.created_at).toLocaleDateString("en-GH", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p
                        className={`font-semibold text-sm ${
                          tx.type === "deposit" ? "text-green-500" : "text-foreground"
                        }`}
                      >
                        {tx.type === "deposit" ? "+" : "-"}
                        {formatCurrency(tx.amount)}
                      </p>
                      <p
                        className={`text-xs capitalize ${
                          tx.status === "success"
                            ? "text-green-500"
                            : tx.status === "pending"
                            ? "text-amber-500"
                            : "text-destructive"
                        }`}
                      >
                        {tx.status}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Fund Wallet Modal for handling payment callbacks */}
        <FundWalletModal
          open={showFundModal}
          onOpenChange={handleModalClose}
          pendingReference={pendingReference}
        />
      </div>
    </Suspense>
  )
}
