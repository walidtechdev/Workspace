import { NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"

import stripe from "@/lib/stripe/client"
import { createAdminClient } from "@/lib/supabase/admin"

export const runtime = "nodejs"

function getCurrentPeriodEndUnix(subscription: Stripe.Subscription): string {
  const rawCurrentPeriodEnd = (
    subscription as Stripe.Subscription & { current_period_end?: number | string }
  ).current_period_end

  if (
    typeof rawCurrentPeriodEnd === "number" &&
    Number.isFinite(rawCurrentPeriodEnd)
  ) {
    return new Date(rawCurrentPeriodEnd * 1000).toISOString()
  }

  if (typeof rawCurrentPeriodEnd === "string") {
    const asUnixNumber = Number(rawCurrentPeriodEnd)

    if (Number.isFinite(asUnixNumber)) {
      return new Date(asUnixNumber * 1000).toISOString()
    }

    const asDate = Date.parse(rawCurrentPeriodEnd)

    if (!Number.isNaN(asDate)) {
      return new Date(asDate).toISOString()
    }
  }

  const itemPeriodEnd = (
    subscription.items.data[0] as { current_period_end?: number } | undefined
  )?.current_period_end

  if (typeof itemPeriodEnd === "number" && Number.isFinite(itemPeriodEnd)) {
    return new Date(itemPeriodEnd * 1000).toISOString()
  }

  console.log("Invalid subscription period end, using current time fallback", {
    subscriptionId: subscription.id,
    rawCurrentPeriodEnd,
    itemPeriodEnd,
  })

  return new Date().toISOString()
}

export async function POST(request: NextRequest) {
  console.log("Webhook received", { time: new Date().toISOString() })

  const signature = request.headers.get("stripe-signature")
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!signature || !webhookSecret) {
    return NextResponse.json(
      { error: "Missing Stripe signature or webhook secret" },
      { status: 400 }
    )
  }

  const rawBody = await request.text()

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
  } catch (error) {
    console.log("Stripe webhook signature verification failed:", error)

    return NextResponse.json(
      { error: "Invalid Stripe webhook signature" },
      { status: 400 }
    )
  }

  console.log("Signature verified", { eventType: event.type })

  const supabase = createAdminClient()

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session
      const userId = session.metadata?.user_id
      const customerId =
        typeof session.customer === "string" ? session.customer : null
      const subscriptionId =
        typeof session.subscription === "string" ? session.subscription : null

      if (!userId) {
        console.log(
          "Checkout session completed without metadata.user_id, skipping upsert",
          { sessionId: session.id }
        )
        return NextResponse.json({ received: true }, { status: 200 })
      }

      if (!customerId || !subscriptionId) {
        console.log("Missing required checkout session data", {
          customerId,
          subscriptionId,
        })
        break
      }

      const subscription = await stripe.subscriptions.retrieve(subscriptionId)

      console.log("Upserting subscription", {
        user_id: userId,
        subscription_id: subscriptionId,
        status: subscription.status,
      })

      const { error } = await supabase.from("subscriptions").upsert(
        {
          user_id: userId,
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          status: subscription.status,
          current_period_end: getCurrentPeriodEndUnix(subscription),
        },
        { onConflict: "stripe_subscription_id" }
      )

      if (error) {
        console.log("Failed to upsert subscription on checkout completion:", error)
        return NextResponse.json({ error: "Database error" }, { status: 500 })
      }

      console.log("Subscription saved to Supabase")

      break
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription

      const { error } = await supabase
        .from("subscriptions")
        .update({ status: "canceled" })
        .eq("stripe_subscription_id", subscription.id)

      if (error) {
        console.log("Failed to mark subscription as canceled:", error)
        return NextResponse.json({ error: "Database error" }, { status: 500 })
      }

      break
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription

      const { error } = await supabase
        .from("subscriptions")
        .update({
          status: subscription.status,
          current_period_end: getCurrentPeriodEndUnix(subscription),
        })
        .eq("stripe_subscription_id", subscription.id)

      if (error) {
        console.log("Failed to update subscription:", error)
        return NextResponse.json({ error: "Database error" }, { status: 500 })
      }

      break
    }

    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice & {
        subscription?: string | Stripe.Subscription | null
      }
      const subscriptionId =
        typeof invoice.subscription === "string" ? invoice.subscription : null

      if (!subscriptionId) {
        break
      }

      const subscription = await stripe.subscriptions.retrieve(subscriptionId)
      const { error } = await supabase
        .from("subscriptions")
        .update({
          status: subscription.status,
          current_period_end: getCurrentPeriodEndUnix(subscription),
        })
        .eq("stripe_subscription_id", subscription.id)

      if (error) {
        console.log("Failed to sync subscription after invoice payment:", error)
        return NextResponse.json({ error: "Database error" }, { status: 500 })
      }

      break
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice & {
        subscription?: string | Stripe.Subscription | null
      }
      const subscriptionId =
        typeof invoice.subscription === "string" ? invoice.subscription : null

      if (!subscriptionId) {
        break
      }

      const subscription = await stripe.subscriptions.retrieve(subscriptionId)
      const { error } = await supabase
        .from("subscriptions")
        .update({
          status: subscription.status,
          current_period_end: getCurrentPeriodEndUnix(subscription),
        })
        .eq("stripe_subscription_id", subscription.id)

      if (error) {
        console.log("Failed to sync subscription after failed payment:", error)
        return NextResponse.json({ error: "Database error" }, { status: 500 })
      }

      break
    }

    default:
      console.log(`Unhandled Stripe event type: ${event.type}`)
      break
  }

  return NextResponse.json({ received: true }, { status: 200 })
}
