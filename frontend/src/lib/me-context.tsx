"use client";

import { useAuth } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Me, Role } from "@/lib/types";

interface MeContextValue {
  me: Me | null;
  refresh: () => Promise<void>;
  // RBAC helpers — make role checks readable in components
  canManageStations: boolean;       // SUPERVISOR
  canPlanOperations: boolean;       // STATION_OFFICER or SUPERVISOR
  canActOnAssignments: boolean;     // STATION_OFFICER or SUPERVISOR (start/complete/cancel, assign)
}

const MeContext = createContext<MeContextValue>({
  me: null,
  refresh: async () => {},
  canManageStations: false,
  canPlanOperations: false,
  canActOnAssignments: false,
});

export function MeProvider({ children }: { children: React.ReactNode }) {
  const { getToken } = useAuth();
  const token = useCallback(() => getToken(), [getToken]);
  const [me, setMe] = useState<Me | null>(null);

  const refresh = useCallback(async () => {
    try { setMe(await api.me(token)); } catch { /* ignore */ }
  }, [token]);

  useEffect(() => { refresh(); }, [refresh]);

  const role: Role | undefined = me?.role;
  const value: MeContextValue = {
    me,
    refresh,
    canManageStations: role === "SUPERVISOR",
    canPlanOperations: role === "STATION_OFFICER" || role === "SUPERVISOR",
    canActOnAssignments: role === "STATION_OFFICER" || role === "SUPERVISOR",
  };

  return <MeContext.Provider value={value}>{children}</MeContext.Provider>;
}

export function useMe() { return useContext(MeContext); }
