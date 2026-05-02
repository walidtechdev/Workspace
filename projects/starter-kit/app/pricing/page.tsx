"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/client"

type CheckoutResponse = {
  url?: string
  error?: string
}

export default function PricingPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      setIsAuthenticated(Boolean(user))
      setIsCheckingAuth(false)
    }

    void checkAuth()
  }, [])

  const handleSubscribe = async () => {
    setIsLoading(true)

    try {
      const response = await fetch("/api/stripe/checkout", { method: "POST" })
      const rawResponse = await response.text()
      const data = rawResponse
        ? (JSON.parse(rawResponse) as CheckoutResponse)
        : ({} as CheckoutResponse)

      if (!response.ok || !data.url) {
        throw new Error(data.error ?? "Failed to create checkout session")
      }

      window.location.href = data.url
    } catch (error) {
      console.error("Subscription checkout failed:", error)
      setIsLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Starter Kit Pro</CardTitle>
          <p className="text-3xl font-bold">9.99€/month</p>
        </CardHeader>

        <CardContent>
          <ul className="space-y-2 text-sm">
            <li>Unlimited Projects</li>
            <li>Priority Support</li>
            <li>AI Assistant</li>
          </ul>
        </CardContent>

        <CardFooter>
          {isCheckingAuth ? (
            <Button disabled className="w-full">
              Loading...
            </Button>
          ) : isAuthenticated ? (
            <Button className="w-full" onClick={handleSubscribe} disabled={isLoading}>
              {isLoading ? "Subscribing..." : "Subscribe"}
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              Log in to subscribe.{" "}
              <Link href="/auth/login" className="font-medium text-primary underline">
                Log in to subscribe
              </Link>
            </p>
          )}
        </CardFooter>
      </Card>
    </main>
  )
}
