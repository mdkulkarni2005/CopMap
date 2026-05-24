"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Patrol, PatrolStatus } from "@/lib/types";
import {
  Badge, Button, Card, CardBody, CenteredSpinner, EmptyState, ErrorBanner,
  fmtDateTime, Select,
} from "@/components/ui";
import { useMe } from "@/lib/me-context";

const STATUSES: PatrolStatus[] = ["PLANNED", "ACTIVE", "COMPLETED", "CANCELLED"];

export default function PatrolsList() {
  const { getToken } = useAuth();
  const token = useCallback(() => getToken(), [getToken]);
  const { canPlanOperations } = useMe();

  const [items, setItems] = useState<Patrol[]>([]);
  const [statusFilter, setStatusFilter] = useState<PatrolStatus | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const data = await api.patrols.list(token, statusFilter ? { status: statusFilter } : {});
        if (!cancelled) setItems(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token, statusFilter]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Patrols</h1>
          <p className="text-gray-600 mt-1">Routine beat patrols — plan, deploy, close.</p>
        </div>
        {canPlanOperations && (
          <Link href="/patrols/new">
            <Button>+ New Patrol</Button>
          </Link>
        )}
      </div>

      <Card>
        <CardBody className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-gray-700">Filter by status:</span>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PatrolStatus | "")}
            className="w-40"
          >
            <option value="">All</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <span className="ml-auto text-sm text-gray-500">{items.length} {items.length === 1 ? "patrol" : "patrols"}</span>
        </CardBody>
      </Card>

      {error && <ErrorBanner message={error} />}
      {loading ? (
        <CenteredSpinner />
      ) : items.length === 0 ? (
        <EmptyState
          title="No patrols match this filter"
          description={canPlanOperations ? "Create your first patrol to get started." : "Nothing planned for your station yet."}
          action={canPlanOperations ? <Link href="/patrols/new"><Button>+ New Patrol</Button></Link> : undefined}
        />
      ) : (
        <Card>
          <table className="w-full">
            <thead className="bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Station</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Scheduled</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm font-medium">{p.name}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{p.stationName}</td>
                  <td className="px-6 py-4"><Badge tone={p.status}>{p.status}</Badge></td>
                  <td className="px-6 py-4 text-sm text-gray-600">{fmtDateTime(p.scheduledStart)}</td>
                  <td className="px-6 py-4 text-right">
                    <Link href={`/patrols/${p.id}`} className="text-sm text-purple-600 hover:underline">Open →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
