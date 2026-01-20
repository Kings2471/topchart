"use client"

import React from "react"
import { useState, useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Database, Users, Shield, LogOut } from "lucide-react"

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (pathname === "/admin/login") {
      setLoading(false)
      return
    }
    const checkAdminAuth = async () => {
      try {
        const response = await fetch("/api/admin/auth", {
          credentials: "include",
          cache: "no-store",
        })
        if (response.ok) {
          const result = await response.json()
          if (!result.success) {
            router.replace("/admin/login")
            return false
          }
          return true
        } else {
          router.replace("/admin/login")
          return false
        }
      } catch (error) {
        console.error("Admin auth check failed:", error)
        router.replace("/admin/login")
        return false
      }
    }
    checkAdminAuth().then((ok) => {
      if (!ok) return
      setLoading(false)
    })
  }, [pathname, router])

  if (pathname === "/admin/login") return <>{children}</>

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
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
              <Button variant="outline" onClick={() => router.push("/admin/db")}>
                <Database className="w-4 h-4 mr-2" />
                Database
              </Button>
              <Button variant="outline" onClick={() => router.push("/dashboard")}>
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
        {children}
      </div>
    </div>
  );
}

