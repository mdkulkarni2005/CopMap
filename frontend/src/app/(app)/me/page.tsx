"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Me, AuditEvent, Role } from "@/lib/types";
import {
  Badge, Button, Card, CardBody, CardHeader, ErrorBanner, fmtDateTime, fmtRelative, PageSkeleton,
} from "@/components/ui";
import { useMe as useMeContext } from "@/lib/me-context";

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  FIELD_OFFICER:   "Boots-on-the-ground beat officer. Receives assignments, pushes GPS.",
  STATION_OFFICER: "Plans patrols & operations, assigns officers, generates PDFs.",
  SUPERVISOR:      "Senior officer. Oversees operations across stations.",
};

export default function MePage() {
  const { getToken } = useAuth();
  const token = useCallback(() => getToken(), [getToken]);
  const { refresh: refreshGlobalMe } = useMeContext();

  const [me, setMe] = useState<Me | null>(null);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [switching, setSwitching] = useState<Role | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const meRes = await api.me(token);
      setMe(meRes);
      const events = await api.audit.forActor(token, meRes.id);
      setAudit(events);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { reload(); }, [reload]);

  async function switchRole(role: Role) {
    setSwitching(role); setSwitchError(null);
    try {
      const updated = await api.updateMyRole(token, role);
      setMe(updated);
      // Refresh the shared MeProvider so sidebar/buttons across the app reflect the new role immediately
      await refreshGlobalMe();
    } catch (e) {
      setSwitchError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setSwitching(null);
    }
  }

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBanner message={error} />;
  if (!me) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold">My Profile</h1>

      <Card>
        <CardHeader><h2 className="font-semibold">Your details (from /api/me)</h2></CardHeader>
        <CardBody>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-y-3 text-sm">
            <dt className="text-slate-500">Name</dt><dd className="font-medium">{me.fullName}</dd>
            <dt className="text-slate-500">Email</dt><dd>{me.email ?? "—"}</dd>
            <dt className="text-slate-500">Phone</dt><dd>{me.phone ?? "—"}</dd>
            <dt className="text-slate-500">Rank</dt><dd>{me.rank ?? "—"}</dd>
            <dt className="text-slate-500">Role</dt><dd><Badge>{me.role}</Badge></dd>
            <dt className="text-slate-500">Active</dt><dd>{me.active ? "Yes" : "No"}</dd>
            <dt className="text-slate-500">Joined</dt><dd>{fmtDateTime(me.createdAt)}</dd>
            <dt className="text-slate-500">Internal ID</dt><dd><code className="bg-slate-100 px-1 rounded text-xs">{me.id}</code></dd>
            <dt className="text-slate-500">Clerk ID</dt><dd><code className="bg-slate-100 px-1 rounded text-xs">{me.clerkUserId}</code></dd>
          </dl>
        </CardBody>
      </Card>

      {/* Role switcher — testing tool */}
      <Card>
        <CardHeader>
          <h2 className="font-semibold">Switch role (testing)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Quickly hop between roles to see how the app behaves for different officers.
            In production this would be restricted to supervisors.
          </p>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(["FIELD_OFFICER", "STATION_OFFICER", "SUPERVISOR"] as Role[]).map((r) => {
              const active = me.role === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => switchRole(r)}
                  disabled={active || switching !== null}
                  className={`text-left p-4 rounded-xl border-2 transition ${
                    active
                      ? "border-purple-500 bg-purple-50 cursor-default"
                      : "border-slate-200 hover:border-purple-300 hover:bg-purple-50/40"
                  } disabled:opacity-70`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-sm">{r.replace("_", " ")}</span>
                    {active && <Badge tone="ACTIVE">CURRENT</Badge>}
                    {switching === r && <span className="text-xs text-purple-600">Switching…</span>}
                  </div>
                  <p className="text-xs text-slate-600">{ROLE_DESCRIPTIONS[r]}</p>
                </button>
              );
            })}
          </div>
          {switchError && <div className="mt-3"><ErrorBanner message={switchError} /></div>}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">Your activity history</h2>
          <p className="text-xs text-slate-500 mt-0.5">Every action you&apos;ve performed, newest first.</p>
        </CardHeader>
        <CardBody>
          {audit.length === 0 ? (
            <p className="text-sm text-slate-500">No actions recorded yet.</p>
          ) : (
            <ol className="space-y-3">
              {audit.map((e) => (
                <li key={e.id} className="border-l-2 border-purple-300 pl-3">
                  <div className="text-xs font-medium text-purple-700">{e.action}</div>
                  <div className="text-sm">{e.details ?? "—"}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    on <code className="bg-slate-100 px-1 rounded">{e.entityType}/{e.entityId.slice(0, 8)}…</code>
                    {" · "}{fmtRelative(e.createdAt)}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
