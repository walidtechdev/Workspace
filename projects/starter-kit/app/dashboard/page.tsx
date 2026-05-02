import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { ManageSubscriptionButton } from "./manage-subscription-button";
import Link from "next/link";
import { LayoutDashboard, Users, Settings } from "lucide-react";

const navLinks = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/clients", label: "Clients", icon: Users },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(["active", "trialing"]);

type SubscriptionRow = {
  status: string | null;
  current_period_end: string | null;
};

function formatNextBillingDate(dateValue: string | null): string | null {
  if (!dateValue) {
    return null;
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(date);
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let subscription: SubscriptionRow | null = null;

  if (user) {
    const { data } = await supabase
      .from("subscriptions")
      .select("status, current_period_end")
      .eq("user_id", user.id)
      .maybeSingle();

    subscription = data;
  }

  const status = subscription?.status ?? null;
  const hasActiveSubscription =
    typeof status === "string" && ACTIVE_SUBSCRIPTION_STATUSES.has(status);
  const nextBillingDate = formatNextBillingDate(
    subscription?.current_period_end ?? null
  );

  return (
    <div className="flex h-screen bg-background text-foreground font-sans">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-border bg-card flex flex-col gap-6 px-4 py-6">
        <div className="px-2 text-lg font-semibold tracking-tight">
          Starter Kit
        </div>
        <nav className="flex flex-col gap-1">
          {navLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium",
                "text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors",
                href === "/dashboard" && "bg-accent text-accent-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Main column */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-14 items-center justify-between border-b border-border bg-card px-6 shrink-0">
          <h1 className="text-base font-semibold">Starter Kit</h1>
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
              SK
            </AvatarFallback>
          </Avatar>
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-auto p-6">
          <Card className="max-w-lg">
            <CardHeader>
              <CardTitle>Welcome to your Starter Kit</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Your dashboard is ready. Start building your product.
              </p>
              <div className="mt-6 border-t border-border pt-6">
                {hasActiveSubscription ? (
                  <div className="flex flex-col gap-3">
                    <p className="text-sm font-medium text-primary">
                      You are subscribed to Starter Kit Pro
                    </p>
                    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                      <p>
                        Subscription status:{" "}
                        <span className="font-medium text-foreground">{status}</span>
                      </p>
                      <p>
                        Next billing date:{" "}
                        <span className="font-medium text-foreground">
                          {nextBillingDate ?? "Not available"}
                        </span>
                      </p>
                    </div>
                    <ManageSubscriptionButton />
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <p className="text-sm text-muted-foreground">
                      You do not have an active subscription yet.
                    </p>
                    <Link
                      href="/pricing"
                      className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Subscribe now on the pricing page
                    </Link>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}