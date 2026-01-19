"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { dataPlans, detectNetwork, type Network, type DataPlan } from "@/lib/networks"
import { NetworkSelector } from "@/components/network-selector"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { AlertCircle, CheckCircle2, Loader2, Phone, ArrowLeft, Wifi } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"

type Step = "form" | "confirm" | "processing" | "success" | "failed"
type PlanType = "daily" | "weekly" | "monthly" | "mega"

export default function DataPage() {
  const router = useRouter()
  const [selectedNetwork, setSelectedNetwork] = useState<Network | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<DataPlan | null>(null)
  const [phone, setPhone] = useState("")
  const [planType, setPlanType] = useState<PlanType>("monthly")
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

  const filteredPlans = useMemo(() => {
    if (!selectedNetwork) return []
    return dataPlans
      .filter(plan => plan.networkId === selectedNetwork.id)
      .filter(plan => plan.type === planType)
  }, [selectedNetwork, planType])

  const validateForm = () => {
    if (!selectedNetwork) {
      setError("Please select a network")
      return false
    }
    if (!selectedPlan) {
      setError("Please select a data plan")
      return false
    }
    if (!phone) {
      setError("Please enter a phone number")
      return false
    }
    if (!user || selectedPlan.price > user.wallet_balance) {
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
    if (!selectedNetwork || !selectedPlan || !user) return
    
    setStep("processing")
    
    try {
      const response = await fetch('/api/purchases', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          amount: selectedPlan.price,
          phone: phone,
          networkId: selectedNetwork.id,
          networkName: selectedNetwork.name,
          planName: selectedPlan.name,
          planSize: selectedPlan.size,
          planPrice: selectedPlan.price,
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
          <h1 className="text-2xl font-semibold">Buy Data Bundle</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Network Selection */}
          <Card>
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

          {/* Plan Selection */}
          <Card>
            <CardHeader>
              <CardTitle>Select Plan</CardTitle>
              <CardDescription>Choose a data bundle</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Tabs value={planType} onValueChange={(value: string) => setPlanType(value as PlanType)}>
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="daily">Daily</TabsTrigger>
                  <TabsTrigger value="weekly">Weekly</TabsTrigger>
                  <TabsTrigger value="monthly">Monthly</TabsTrigger>
                  <TabsTrigger value="mega">Mega</TabsTrigger>
                </TabsList>
                
                {["daily", "weekly", "monthly", "mega"].map((type) => (
                  <TabsContent key={type} value={type} className="mt-4">
                    <div className="grid grid-cols-1 gap-3 max-h-60 overflow-y-auto">
                      {filteredPlans.map((plan) => (
                        <button
                          key={plan.id}
                          onClick={() => setSelectedPlan(plan)}
                          className={cn(
                            "p-3 border rounded-lg text-left transition-all hover:border-primary",
                            selectedPlan?.id === plan.id
                              ? "border-primary bg-primary/10"
                              : "border-border"
                          )}
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium">{plan.name}</p>
                              <p className="text-sm text-muted-foreground">{plan.size}</p>
                            </div>
                            <p className="font-bold text-lg">GH₵{plan.price.toFixed(2)}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>
        </div>

        {/* Selected Plan Summary */}
        {selectedPlan && selectedNetwork && (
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
                  <span>Plan:</span>
                  <span className="font-medium">{selectedPlan.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Size:</span>
                  <span className="font-medium">{selectedPlan.size}</span>
                </div>
                <div className="flex justify-between">
                  <span>Phone:</span>
                  <span className="font-medium">{phone}</span>
                </div>
                <div className="flex justify-between">
                  <span>Your Balance:</span>
                  <span className="font-medium">GH₵{user?.wallet_balance?.toFixed(2) || '0.00'}</span>
                </div>
                <div className="flex justify-between text-lg font-bold">
                  <span>Total:</span>
                  <span className="text-primary">GH₵{selectedPlan.price.toFixed(2)}</span>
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
            disabled={!selectedNetwork || !selectedPlan || !phone || !user}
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
                <span>Plan:</span>
                <span className="font-medium">{selectedPlan?.name}</span>
              </div>
              <div className="flex justify-between">
                <span>Phone:</span>
                <span className="font-medium">{phone}</span>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <span>Total:</span>
                <span className="text-primary">GH₵{selectedPlan?.price.toFixed(2)}</span>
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
                  Please wait while we process your data purchase...
                </p>
              )}
              {step === "success" && (
                <div className="text-center space-y-4">
                  <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
                  <p className="text-lg font-medium">Data bundle purchased successfully!</p>
                  <p className="text-muted-foreground">
                    {selectedPlan?.name} has been sent to {phone}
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
