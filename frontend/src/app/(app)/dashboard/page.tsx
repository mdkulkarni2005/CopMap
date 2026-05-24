"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Me, Patrol, Operation } from "@/lib/types";
import {
  Badge, Button, Card, CardBody, CardHeader, ErrorBanner, fmtDateTime, PageSkeleton,
} from "@/components/ui";
import { useMe } from "@/lib/me-context";
import { FieldOfficerView } from "./_field-officer-view";

export default function Dashboard() {
  const { getToken } = useAuth();
  const token = useCallback(() => getToken(), [getToken]);
  const { canPlanOperations, canManageStations } = useMe();

  const [me, setMe] = useState<Me | null>(null);
  const [patrols, setPatrols] = useState<Patrol[]>([]);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [meRes, patrolsRes, opsRes] = await Promise.all([
          api.me(token),
          api.patrols.list(token),
          api.operations.list(token),
        ]);
        if (cancelled) return;
        setMe(meRes); setPatrols(patrolsRes); setOperations(opsRes);
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBanner message={error} />;

  // Field Officers see a specialised "my duty" view — pending assignments to accept,
  // active duty with one-click location push. Other roles see the planning dashboard.
  if (me && me.role === "FIELD_OFFICER") {
    return <FieldOfficerView me={me} />;
  }

  const countBy = <T extends { status: string }>(arr: T[], s: string) => arr.filter((x) => x.status === s).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero greeting */}
      <div className="bg-gradient-to-br from-purple-600 to-purple-800 rounded-2xl text-white p-8 shadow-md">
        <h1 className="text-3xl font-bold">Hi, {me?.fullName?.split(" ")[0] ?? "Officer"} 👋</h1>
        <p className="mt-2 text-purple-100">
          Signed in as <span className="font-medium">{me?.email}</span> · role <Badge>{me?.role}</Badge>
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {canPlanOperations && (
            <>
              <Link href="/patrols/new"><Button variant="secondary">+ New Patrol</Button></Link>
              <Link href="/operations/new"><Button variant="secondary">+ New Operation</Button></Link>
            </>
          )}
          {canManageStations && (
            <Link href="/stations"><Button variant="secondary">Manage Stations</Button></Link>
          )}
          <Link href="/monitor"><Button variant="secondary">Open Live Monitor</Button></Link>
        </div>
        <p className="mt-3 text-xs text-purple-100">
          {canManageStations
            ? "As a Supervisor, you have full access to every station and operation."
            : canPlanOperations
              ? "As a Station Officer, you can plan & run patrols and operations for your station."
              : "As a Field Officer, you can view your assignments and push your live location."}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat icon="🛡️" label="Active patrols"   value={countBy(patrols, "ACTIVE")}   accent="bg-green-50  text-green-700" />
        <Stat icon="📋" label="Planned patrols"  value={countBy(patrols, "PLANNED")}  accent="bg-blue-50   text-blue-700" />
        <Stat icon="🎯" label="Active operations" value={countBy(operations, "ACTIVE")} accent="bg-green-50  text-green-700" />
        <Stat icon="📊" label="Total operations" value={operations.length} accent="bg-purple-50 text-purple-700" />
      </div>

      {/* Recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <h2 className="font-semibold">Recent Patrols</h2>
            <Link href="/patrols" className="text-sm text-purple-600 hover:underline">View all →</Link>
          </CardHeader>
          <CardBody>
            {patrols.length === 0 ? (
              <p className="text-sm text-slate-500">No patrols yet. Create your first one to get started.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {patrols.slice(0, 5).map((p) => (
                  <li key={p.id}>
                    <Link href={`/patrols/${p.id}`} className="flex items-center justify-between py-3 hover:bg-slate-50 px-2 -mx-2 rounded">
                      <div className="min-w-0">
                        <div className="font-medium text-sm truncate">{p.name}</div>
                        <div className="text-xs text-slate-500 truncate">{p.stationName} · {fmtDateTime(p.scheduledStart)}</div>
                      </div>
                      <Badge tone={p.status}>{p.status}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <h2 className="font-semibold">Recent Operations</h2>
            <Link href="/operations" className="text-sm text-purple-600 hover:underline">View all →</Link>
          </CardHeader>
          <CardBody>
            {operations.length === 0 ? (
              <p className="text-sm text-slate-500">No operations yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {operations.slice(0, 5).map((o) => (
                  <li key={o.id}>
                    <Link href={`/operations/${o.id}`} className="flex items-center justify-between py-3 hover:bg-slate-50 px-2 -mx-2 rounded">
                      <div className="min-w-0">
                        <div className="font-medium text-sm flex items-center gap-2 truncate">
                          {o.name} <Badge tone={o.type}>{o.type}</Badge>
                        </div>
                        <div className="text-xs text-slate-500 truncate">{o.stationName} · {fmtDateTime(o.scheduledStart)}</div>
                      </div>
                      <Badge tone={o.status}>{o.status}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function Stat({ icon, label, value, accent }: { icon: string; label: string; value: number; accent: string }) {
  return (
    <Card>
      <CardBody className="flex items-center gap-4">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${accent}`}>{icon}</div>
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
          <div className="text-2xl font-bold text-slate-900">{value}</div>
        </div>
      </CardBody>
    </Card>
  );
}
