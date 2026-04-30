import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { LayoutDashboard, Users, Settings } from "lucide-react";

const navLinks = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/clients", label: "Clients", icon: Users },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export default function DashboardPage() {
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
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}