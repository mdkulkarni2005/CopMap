"use client";

import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sidebar } from "./sidebar";
import { OnboardingGate } from "./onboarding-gate";
import { MeProvider, useMe } from "@/lib/me-context";
import { Badge } from "@/components/ui";

export function AppShell({ children, displayName }: { children: React.ReactNode; displayName: string }) {
  const pathname = usePathname();
  const isOnboarding = pathname === "/onboarding";

  if (isOnboarding) {
    return <MeProvider>{children}</MeProvider>;
  }

  return (
    <MeProvider>
      <OnboardingGate>
        <Shell displayName={displayName}>{children}</Shell>
      </OnboardingGate>
    </MeProvider>
  );
}

function Shell({ children, displayName }: { children: React.ReactNode; displayName: string }) {
  const { me } = useMe();
  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-30">
          <Link href="/dashboard" className="text-purple-600 font-bold text-lg md:hidden">CopMap</Link>
          <div className="flex items-center gap-3 ml-auto">
            <span className="hidden sm:flex items-center gap-2 text-sm text-slate-600">
              <span>Welcome,</span>
              <span className="font-medium text-slate-900">{displayName}</span>
              {me && <Badge tone={me.role === "SUPERVISOR" ? "BANDOBAST" : me.role === "STATION_OFFICER" ? "PLANNED" : "MEMBER"}>{me.role.replace("_", " ")}</Badge>}
            </span>
            <UserButton />
          </div>
        </header>
        <main className="flex-1 p-6 md:p-8 overflow-x-auto">{children}</main>
      </div>
    </div>
  );
}
