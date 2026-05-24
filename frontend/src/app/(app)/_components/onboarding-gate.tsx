"use client";

import { useAuth } from "@clerk/nextjs";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";

/**
 * Wraps the app in a client-side guard. On every authenticated page load,
 * fetches /api/me. If the user hasn't completed onboarding (onboarded=false),
 * redirects to /onboarding. The onboarding page itself bypasses this guard.
 */
export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const { getToken } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const token = useCallback(() => getToken(), [getToken]);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    // Don't redirect when already on the onboarding page itself
    if (pathname === "/onboarding") { setChecked(true); return; }
    let cancelled = false;
    api.me(token)
      .then((m) => {
        if (cancelled) return;
        if (!m.onboarded) {
          router.replace("/onboarding");
        } else {
          setChecked(true);
        }
      })
      .catch(() => { if (!cancelled) setChecked(true); });   // on error, fail open
    return () => { cancelled = true; };
  }, [token, router, pathname]);

  if (!checked) {
    // Brief blank state while we check — avoids flashing the dashboard
    return <div className="min-h-screen bg-slate-50" />;
  }
  return <>{children}</>;
}
