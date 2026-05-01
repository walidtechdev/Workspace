import { NextRequest, NextResponse } from "next/server"

import stripe from "@/lib/stripe/client"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!user.email) {
    return NextResponse.json(
      { error: "Authenticated user is missing an email address" },
      { status: 400 }
    )
  }

  const priceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID

  if (!priceId) {
    return NextResponse.json(
      { error: "Missing NEXT_PUBLIC_STRIPE_PRICE_ID environment variable" },
      { status: 500 }
    )
  }

  const origin = new URL(request.url).origin

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${origin}/dashboard?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pricing`,
    customer_email: user.email,
    metadata: { user_id: user.id },
  })

  return NextResponse.json({ url: session.url })
}
