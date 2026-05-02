"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

export function ManageSubscriptionButton() {
  const [isLoading, setIsLoading] = useState(false);

  const handleManageSubscription = async () => {
    try {
      setIsLoading(true);

      const response = await fetch("/api/stripe/portal", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to create billing portal session");
      }

      const data = (await response.json()) as { url?: string };

      if (!data.url) {
        throw new Error("Missing billing portal URL");
      }

      window.location.href = data.url;
    } catch (error) {
      console.error("Unable to open Stripe Billing Portal", error);
      setIsLoading(false);
    }
  };

  return (
    <Button onClick={handleManageSubscription} disabled={isLoading}>
      {isLoading ? "Opening..." : "Manage Subscription"}
    </Button>
  );
}
