"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Operation, OperationStatus, OperationType } from "@/lib/types";
import {
  Badge, Button, Card, CardBody, CenteredSpinner, EmptyState, ErrorBanner,
  fmtDateTime, Select,
} from "@/components/ui";
import { useMe } from "@/lib/me-context";

const STATUSES: OperationStatus[] = ["PLANNED", "ACTIVE", "COMPLETED", "CANCELLED"];
const TYPES: OperationType[] = ["BANDOBAST", "NAKABANDI"];

export default function OperationsList() {
  const { getToken } = useAuth();
  const token = useCallback(() => getToken(), [getToken]);
  const { canPlanOperations } = useMe();

  const [items, setItems] = useState<Operation[]>([]);
  const [typeFilter, setTypeFilter] = useState<OperationType | "">("");
  const [statusFilter, setStatusFilter] = useState<OperationStatus | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const data = await api.operations.list(token, {
          type: typeFilter || undefined,
          status: statusFilter || undefined,
        });
        if (!cancelled) setItems(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token, typeFilter, statusFilter]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Operations</h1>
          <p className="text-gray-600 mt-1">Bandobast (large deployments) &amp; Nakabandi (checkposts).</p>
        </div>
        {canPlanOperations && (
          <Link href="/operations/new"><Button>+ New Operation</Button></Link>
        )}
      </div>

      <Card>
        <CardBody className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-gray-700">Type:</span>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as OperationType | "")} className="w-40">
            <option value="">All</option>
            {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
          <span className="text-sm font-medium text-gray-700 ml-2">Status:</span>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as OperationStatus | "")} className="w-40">
            <option value="">All</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <span className="ml-auto text-sm text-gray-500">
            {items.length} {items.length === 1 ? "operation" : "operations"}
          </span>
        </CardBody>
      </Card>

      {error && <ErrorBanner message={error} />}
      {loading ? (
        <CenteredSpinner />
      ) : items.length === 0 ? (
        <EmptyState title="No operations match this filter"
          action={canPlanOperations ? <Link href="/operations/new"><Button>+ New Operation</Button></Link> : undefined} />
      ) : (
        <Card>
          <table className="w-full">
            <thead className="bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Station</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Scheduled</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm font-medium">{o.name}</td>
                  <td className="px-6 py-4"><Badge tone={o.type}>{o.type}</Badge></td>
                  <td className="px-6 py-4 text-sm text-gray-600">{o.stationName}</td>
                  <td className="px-6 py-4"><Badge tone={o.status}>{o.status}</Badge></td>
                  <td className="px-6 py-4 text-sm text-gray-600">{fmtDateTime(o.scheduledStart)}</td>
                  <td className="px-6 py-4 text-right">
                    <Link href={`/operations/${o.id}`} className="text-sm text-purple-600 hover:underline">Open →</Link>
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
