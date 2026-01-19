"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ArrowLeft, ArrowDownRight, Phone, Wifi, Clock, Receipt, Copy, Check, Loader2 } from "lucide-react"

type TransactionType = "deposit" | "airtime" | "data"
type FilterType = "all" | TransactionType

interface Transaction {
  id: string
  type: TransactionType
  amount: number
  status: string
  description: string
  reference: string
  metadata: Record<string, string> | null
  created_at: string
}

export default function HistoryPage() {
  const [filter, setFilter] = useState<FilterType>("all")
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null)
  const [copied, setCopied] = useState(false)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    const loadUser = async () => {
      try {
        const response = await fetch('/api/auth/me')
        const result = await response.json()
        if (result.success) {
          setUser(result.user)
        } else {
          setUser(null)
        }
      } catch (error) {
        console.error('Failed to load user:', error)
        setUser(null)
      } finally {
        setLoading(false)
      }
    }

    const loadTransactions = async () => {
      if (!user) return
      setLoading(true)
      try {
        const response = await fetch(`/api/transactions?userId=${user.id}`)
        const result = await response.json()
        if (result.success && result.transactions) {
          setTransactions(result.transactions as Transaction[])
        } else {
          setTransactions([])
        }
      } catch (error) {
        console.error('Failed to load transactions:', error)
        setTransactions([])
      }
      setLoading(false)
    }
    
    loadUser()
  }, [])

  useEffect(() => {
    if (user) {
      loadTransactions()
    }
  }, [user])

  const filteredTransactions = filter === "all" 
    ? transactions 
    : transactions.filter((tx) => tx.type === filter)

  const handleCopyReference = async (ref: string) => {
    await navigator.clipboard.writeText(ref)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case "deposit":
        return <ArrowDownRight className="w-5 h-5 text-green-500" />
      case "airtime":
        return <Phone className="w-5 h-5 text-blue-500" />
      case "data":
        return <Wifi className="w-5 h-5 text-purple-500" />
      default:
        return <Clock className="w-5 h-5 text-gray-500" />
    }
  }

  const getTransactionColor = (type: string) => {
    switch (type) {
      case "deposit":
        return "text-green-500"
      case "airtime":
        return "text-blue-500"
      case "data":
        return "text-purple-500"
      default:
        return "text-gray-500"
    }
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Link href="/dashboard" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
          <h1 className="text-2xl font-semibold">Transaction History</h1>
        </div>

        {/* Filters */}
        <div className="mb-6">
          <Tabs value={filter} onValueChange={(value: string) => setFilter(value as FilterType)}>
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="deposit">Deposits</TabsTrigger>
              <TabsTrigger value="airtime">Airtime</TabsTrigger>
              <TabsTrigger value="data">Data</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Transactions List */}
        <div className="space-y-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          ) : filteredTransactions.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <Receipt className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No transactions found</p>
                <p className="text-sm text-muted-foreground">
                  {filter === "all" 
                    ? "Start by adding funds to your wallet"
                    : `No ${filter} transactions found`
                  }
                </p>
              </CardContent>
            </Card>
          ) : (
            filteredTransactions.map((tx) => (
              <Card key={tx.id} className="cursor-pointer hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                        {getTransactionIcon(tx.type)}
                      </div>
                      <div>
                        <p className="font-medium">{tx.description}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(tx.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedTx(tx)}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Receipt className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-semibold text-sm ${
                        tx.type === "deposit" ? "text-success" : "text-foreground"
                      }`}
                    >
                      {tx.type === "deposit" ? "+" : "-"}
                      GH₵{tx.amount.toFixed(2)}
                    </p>
                    <p
                      className={`text-xs capitalize ${
                        tx.status === "success"
                          ? "text-success"
                          : tx.status === "pending"
                          ? "text-warning"
                          : "text-destructive"
                      }`}
                    >
                      {tx.status}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Transaction Details Dialog */}
        <Dialog open={!!selectedTx} onOpenChange={() => setSelectedTx(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                  {selectedTx && getTransactionIcon(selectedTx.type)}
                </div>
                Transaction Details
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Type</p>
                  <p className="font-medium capitalize">{selectedTx?.type}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Amount</p>
                  <p className={`font-semibold text-2xl ${getTransactionColor(selectedTx?.type || '')}`}>
                    {selectedTx?.type === "deposit" ? "+" : "-"}
                    GH₵{selectedTx?.amount.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <p className={`text-sm capitalize ${
                    selectedTx?.status === "success"
                      ? "text-success"
                      : selectedTx?.status === "pending"
                      ? "text-warning"
                      : "text-destructive"
                  }`}>
                    {selectedTx?.status}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date</p>
                  <p className="font-medium">
                    {selectedTx && new Date(selectedTx.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
              {selectedTx?.reference && (
                <div>
                  <p className="text-sm text-muted-foreground">Reference</p>
                  <div className="flex items-center gap-2">
                    <p className="font-mono text-sm">{selectedTx.reference}</p>
                    <button
                      onClick={() => handleCopyReference(selectedTx.reference)}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setSelectedTx(null)}>
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}