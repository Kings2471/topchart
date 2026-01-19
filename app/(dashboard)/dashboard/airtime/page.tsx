"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { detectNetwork, type Network } from "@/lib/networks"
import { NetworkSelector } from "@/components/network-selector"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { AlertCircle, CheckCircle2, Loader2, Phone, ArrowLeft } from "lucide-react"
import Link from "next/link"

const quickAmounts = [1, 2, 5, 10, 20, 50]
type Step = "form" | "confirm" | "processing" | "success" | "failed"

export default function AirtimePage() {
  const router = useRouter()
  const [selectedNetwork, setSelectedNetwork] = useState<Network | null>(null)
  const [phone, setPhone] = useState("")
  const [amount, setAmount] = useState("")
  const [customAmount, setCustomAmount] = useState("")
  const [step, setStep] = useState<Step>("form")
  const [error, setError] = useState("")
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    async function loadUser() {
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
      }
    }
    
    loadUser()
  }, [])

  useEffect(() => {
    if (phone.length >= 4) {
      const detected = detectNetwork(phone)
      if (detected) {
        setSelectedNetwork(detected)
      }
    }
  }, [phone])

  const validateForm = () => {
    if (!selectedNetwork) {
      setError("Please select a network")
      return false
    }
    if (!phone) {
      setError("Please enter a phone number")
      return false
    }
    const finalAmount = customAmount || amount
    if (!finalAmount || Number(finalAmount) <= 0) {
      setError("Please enter a valid amount")
      return false
    }
    if (!user || Number(finalAmount) > user.wallet_balance) {
      setError("Insufficient wallet balance")
      return false
    }
    return true
  }

  const handleProceed = () => {
    if (validateForm()) {
      setStep("confirm")
    }
  }

  const handleConfirm = async () => {
    if (!selectedNetwork || !phone || !user) return
    
    setStep("processing")
    
    try {
      const finalAmount = customAmount || amount
      const response = await fetch('/api/purchases', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          amount: Number(finalAmount),
          phone: phone,
          networkId: selectedNetwork.id,
          networkName: selectedNetwork.name,
          planName: `Airtime - GH₵${finalAmount}`,
          planSize: `${finalAmount} GHS`,
          planPrice: Number(finalAmount),
        }),
      })

      const result = await response.json()
      
      if (result.success) {
        setStep("success")
        // Refresh user data to get updated balance
        const userResponse = await fetch('/api/auth/me')
        const userResult = await userResponse.json()
        if (userResult.success) {
          setUser(userResult.user)
        }
      } else {
        setStep("failed")
        setError(result.error || "Purchase failed")
      }
    } catch (error) {
      setStep("failed")
      setError("Network error. Please try again.")
    }
  }

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case "success":
        return <CheckCircle2 className="w-5 h-5 text-green-500" />
      case "failed":
        return <AlertCircle className="w-5 h-5 text-red-500" />
      default:
        return <Loader2 className="w-5 h-5 animate-spin" />
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 animate-in fade-in duration-500">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 animate-in slide-in-from-top-4 duration-500 delay-100">
          <Link href="/dashboard" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
          <h1 className="text-2xl font-semibold">Buy Airtime</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Network Selection */}
          <Card className="animate-in fade-in zoom-in duration-500 delay-300">
            <CardHeader>
              <CardTitle>Select Network</CardTitle>
              <CardDescription>Choose your mobile network</CardDescription>
            </CardHeader>
            <CardContent>
              <NetworkSelector
                selected={selectedNetwork}
                onSelect={setSelectedNetwork}
              />
            </CardContent>
          </Card>

          {/* Phone Number */}
          <Card className="animate-in fade-in zoom-in duration-500 delay-400">
            <CardHeader>
              <CardTitle>Phone Number</CardTitle>
              <CardDescription>Enter recipient's phone number</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                type="tel"
                placeholder="0241234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="text-lg"
              />
              {error && (
                <p className="text-sm text-destructive flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  {error}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Amount Selection */}
          <Card className="animate-in fade-in slide-in-from-right-4 duration-500 delay-500">
            <CardHeader>
              <CardTitle>Amount</CardTitle>
              <CardDescription>Choose amount or enter custom amount</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Quick Amounts</Label>
                <div className="grid grid-cols-3 gap-2">
                  {quickAmounts.map((amt) => (
                    <button
                      key={amt}
                      onClick={() => {
                        setAmount(amt.toString())
                        setCustomAmount("")
                      }}
                      className={`p-3 border rounded-lg text-center transition-all hover:border-primary ${
                        amount === amt.toString() ? "border-primary bg-primary/10" : "border-border"
                      }`}
                    >
                      GH₵{amt}
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Custom Amount</Label>
                <Input
                  type="number"
                  placeholder="Enter custom amount"
                  value={customAmount}
                  onChange={(e) => {
                    setCustomAmount(e.target.value)
                    setAmount("")
                  }}
                  className="text-lg"
                  min="1"
                  step="0.01"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Selected Amount Summary */}
        {(amount || customAmount) && selectedNetwork && (
          <Card className="mt-6 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-600">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span>Network:</span>
                  <span className="font-medium">{selectedNetwork.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Phone:</span>
                  <span className="font-medium">{phone}</span>
                </div>
                <div className="flex justify-between">
                  <span>Amount:</span>
                  <span className="font-medium">GH₵{customAmount || amount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Your Balance:</span>
                  <span className="font-medium">GH₵{user?.wallet_balance?.toFixed(2) || '0.00'}</span>
                </div>
                <div className="flex justify-between text-lg font-bold">
                  <span>Total:</span>
                  <span className="text-primary">GH₵{customAmount || amount}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end mt-6 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-700">
          <Button variant="outline" onClick={() => router.push("/dashboard")}>
            Cancel
          </Button>
          <Button 
            onClick={handleProceed}
            disabled={!selectedNetwork || !phone || !(amount || customAmount) || !user}
          >
            Proceed
          </Button>
        </div>

        {/* Confirmation Dialog */}
        <Dialog open={step === "confirm"} onOpenChange={() => setStep(step === "confirm" ? "form" : step)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm Purchase</DialogTitle>
              <DialogDescription>
                Please review your order details before proceeding
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="flex justify-between">
                <span>Network:</span>
                <span className="font-medium">{selectedNetwork?.name}</span>
              </div>
              <div className="flex justify-between">
                <span>Phone:</span>
                <span className="font-medium">{phone}</span>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <span>Amount:</span>
                <span className="text-primary">GH₵{customAmount || amount}</span>
              </div>
            </div>
            <div className="flex justify-end gap-4">
              <Button variant="outline" onClick={() => setStep("form")}>
                Back
              </Button>
              <Button onClick={handleConfirm}>
                Confirm Purchase
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Processing/Success Dialog */}
        <Dialog open={["processing", "success", "failed"].includes(step)} onOpenChange={() => {}}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                {getTransactionIcon(step)}
                {step === "processing" && "Processing Purchase"}
                {step === "success" && "Purchase Successful"}
                {step === "failed" && "Purchase Failed"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {step === "processing" && (
                <p className="text-center text-muted-foreground">
                  Please wait while we process your airtime purchase...
                </p>
              )}
              {step === "success" && (
                <div className="text-center space-y-4">
                  <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
                  <p className="text-lg font-medium">Airtime purchased successfully!</p>
                  <p className="text-muted-foreground">
                    GH₵{customAmount || amount} has been sent to {phone}
                  </p>
                </div>
              )}
              {step === "failed" && (
                <div className="text-center space-y-4">
                  <AlertCircle className="w-16 h-16 text-red-500 mx-auto" />
                  <p className="text-lg font-medium">Purchase failed</p>
                  <p className="text-muted-foreground">
                    {error || "Please try again or contact support"}
                  </p>
                </div>
              )}
            </div>
            {step === "success" && (
              <div className="flex justify-end">
                <Button onClick={() => router.push("/dashboard")}>
                  Go to Dashboard
                </Button>
              </div>
            )}
            {step === "failed" && (
              <div className="flex justify-end gap-4">
                <Button variant="outline" onClick={() => setStep("form")}>
                  Try Again
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
