import Stripe from "stripe"
import { createClient } from "@supabase/supabase-js"

function parseArgs(argv) {
  return {
    dryRun: argv.includes("--dry-run"),
  }
}

function getCurrentPeriodEndIso(subscription) {
  const rawCurrentPeriodEnd = subscription.current_period_end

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

  const itemPeriodEnd = subscription.items?.data?.[0]?.current_period_end
  if (typeof itemPeriodEnd === "number" && Number.isFinite(itemPeriodEnd)) {
    return new Date(itemPeriodEnd * 1000).toISOString()
  }

  return new Date().toISOString()
}

async function main() {
  const { dryRun } = parseArgs(process.argv.slice(2))

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!stripeSecretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY")
  }
  if (!supabaseUrl) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL")
  }
  if (!supabaseServiceRoleKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY (required for server backfill)"
    )
  }

  const stripe = new Stripe(stripeSecretKey)
  const supabase = createClient(supabaseUrl, supabaseServiceRoleKey)

  let seen = 0
  let upserted = 0
  let skippedMissingUserId = 0
  let failed = 0

  await stripe.subscriptions
    .list({
      status: "all",
      limit: 100,
      expand: ["data.customer"],
    })
    .autoPagingEach(async (subscription) => {
      seen += 1

      const userId = subscription.metadata?.user_id ?? null
      const customerId =
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer?.id ?? null

      if (!userId || !customerId) {
        skippedMissingUserId += 1
        console.log("Skipping subscription without required mapping", {
          subscriptionId: subscription.id,
          userId,
          customerId,
        })
        return
      }

      const row = {
        user_id: userId,
        stripe_customer_id: customerId,
        stripe_subscription_id: subscription.id,
        status: subscription.status,
        current_period_end: getCurrentPeriodEndIso(subscription),
      }

      if (dryRun) {
        console.log("[dry-run] Would upsert subscription", row)
        upserted += 1
        return
      }

      const { error } = await supabase
        .from("subscriptions")
        .upsert(row, { onConflict: "user_id" })

      if (error) {
        failed += 1
        console.log("Failed to upsert subscription", {
          subscriptionId: subscription.id,
          error,
        })
        return
      }

      upserted += 1
      console.log("Backfilled subscription", {
        subscriptionId: subscription.id,
        userId,
      })
    })

  console.log("Backfill completed", {
    dryRun,
    seen,
    upserted,
    skippedMissingUserId,
    failed,
  })
}

main().catch((error) => {
  console.log("Backfill script failed", { error })
  process.exit(1)
})
