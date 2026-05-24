"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Me, Patrol, Operation, PatrolOfficer, OperationOfficer, LocationUpdate } from "@/lib/types";
import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, ErrorBanner, fmtDateTime, fmtRelative,
  Input, Label,
} from "@/components/ui";

/**
 * Specialized dashboard for FIELD_OFFICERs.
 * - Lists their pending and accepted assignments (patrols + operations)
 * - One-click Accept button for pending ones
 * - Quick "Push my location" widget for active duty
 */
export function FieldOfficerView({ me }: { me: Me }) {
  const { getToken } = useAuth();
  const token = useCallback(() => getToken(), [getToken]);

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      // Pull every patrol/operation, then for each one fetch the officers list and pick out my row.
      // For a small system this is fine; in production we'd add a "/api/me/assignments" endpoint.
      const [patrols, operations] = await Promise.all([
        api.patrols.list(token),
        api.operations.list(token),
      ]);

      const patrolAssigns = await Promise.all(
        patrols.map(async (p) => {
          try {
            const officers = await api.patrols.officers.list(token, p.id);
            const mine = officers.find((o) => o.officerId === me.id);
            return mine ? ({ kind: "PATROL" as const, patrol: p, officer: mine } satisfies Assignment) : null;
          } catch { return null; }
        })
      );
      const opAssigns = await Promise.all(
        operations.map(async (o) => {
          try {
            const officers = await api.operations.officers.list(token, o.id);
            const mine = officers.find((x) => x.officerId === me.id);
            return mine ? ({ kind: "OPERATION" as const, operation: o, officer: mine } satisfies Assignment) : null;
          } catch { return null; }
        })
      );
      setAssignments([...patrolAssigns, ...opAssigns].filter(Boolean) as Assignment[]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [me.id, token]);

  useEffect(() => { reload(); }, [reload]);

  const pending = assignments.filter((a) => !a.officer.accepted);
  const accepted = assignments.filter((a) => a.officer.accepted);
  const active = accepted.filter((a) =>
    (a.kind === "PATROL" ? a.patrol.status : a.operation.status) === "ACTIVE"
  );

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl text-white p-8 shadow-md">
        <h1 className="text-3xl font-bold">Hi, {me.fullName.split(" ")[0]} 🛡️</h1>
        <p className="mt-2 text-blue-100">
          Field Officer · {assignments.length} {assignments.length === 1 ? "assignment" : "assignments"}
          {pending.length > 0 && (
            <> · <span className="font-medium text-yellow-200">{pending.length} pending acceptance</span></>
          )}
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Pending acceptance */}
      <Card>
        <CardHeader>
          <h2 className="font-semibold">Pending acceptance ({pending.length})</h2>
          <p className="text-xs text-slate-500 mt-0.5">Confirm you&apos;ll report for duty.</p>
        </CardHeader>
        <CardBody>
          {loading ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : pending.length === 0 ? (
            <p className="text-sm text-slate-500">All caught up — nothing pending.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pending.map((a, idx) => (
                <PendingRow key={idx} a={a} token={token} onAccepted={reload} />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      {/* Active duty + push location */}
      {active.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="font-semibold">On duty now ({active.length})</h2>
            <p className="text-xs text-slate-500 mt-0.5">Push your location so supervisors can track you.</p>
          </CardHeader>
          <CardBody className="space-y-4">
            {active.map((a, idx) => <PushPanel key={idx} a={a} me={me} token={token} />)}
          </CardBody>
        </Card>
      )}

      {/* Accepted (planned + completed) */}
      <Card>
        <CardHeader><h2 className="font-semibold">All your assignments ({accepted.length})</h2></CardHeader>
        <CardBody>
          {accepted.length === 0 ? (
            <EmptyState title="No accepted assignments yet" description="Once you accept above, they'll show up here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {accepted.map((a, idx) => (
                <li key={idx} className="py-3">
                  <Link
                    href={a.kind === "PATROL" ? `/patrols/${a.patrol.id}` : `/operations/${a.operation.id}`}
                    className="flex items-center justify-between hover:bg-slate-50 -mx-2 px-2 rounded"
                  >
                    <div>
                      <div className="font-medium text-sm flex items-center gap-2">
                        {a.kind === "PATROL" ? a.patrol.name : a.operation.name}
                        {a.kind === "OPERATION" && <Badge tone={a.operation.type}>{a.operation.type}</Badge>}
                      </div>
                      <div className="text-xs text-slate-500">
                        {a.kind === "PATROL" ? a.patrol.stationName : a.operation.stationName}
                        {" · "}
                        {fmtDateTime(a.kind === "PATROL" ? a.patrol.scheduledStart : a.operation.scheduledStart)}
                      </div>
                    </div>
                    <Badge tone={a.kind === "PATROL" ? a.patrol.status : a.operation.status}>
                      {a.kind === "PATROL" ? a.patrol.status : a.operation.status}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

type Assignment =
  | { kind: "PATROL"; patrol: Patrol; officer: PatrolOfficer }
  | { kind: "OPERATION"; operation: Operation; officer: OperationOfficer };

function PendingRow({
  a, token, onAccepted,
}: { a: Assignment; token: () => Promise<string | null>; onAccepted: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function accept() {
    setSubmitting(true); setErr(null);
    try {
      if (a.kind === "PATROL") await api.patrols.officers.accept(token, a.patrol.id);
      else await api.operations.officers.accept(token, a.operation.id);
      await onAccepted();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : String(e));
    } finally { setSubmitting(false); }
  }

  const name = a.kind === "PATROL" ? a.patrol.name : a.operation.name;
  const station = a.kind === "PATROL" ? a.patrol.stationName : a.operation.stationName;
  const start = a.kind === "PATROL" ? a.patrol.scheduledStart : a.operation.scheduledStart;
  const status = a.kind === "PATROL" ? a.patrol.status : a.operation.status;

  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium text-sm flex items-center gap-2">
            {name}
            {a.kind === "OPERATION" && <Badge tone={a.operation.type}>{a.operation.type}</Badge>}
            {a.kind === "PATROL" && a.officer.leader && <Badge tone="LEADER">LEADER</Badge>}
            {a.kind === "OPERATION" && a.officer.inCharge && <Badge tone="IN_CHARGE">IN-CHARGE</Badge>}
          </div>
          <div className="text-xs text-slate-500">
            {station} · {fmtDateTime(start)} · <Badge tone={status}>{status}</Badge>
          </div>
          {err && <p className="text-xs text-red-700 mt-1">{err}</p>}
        </div>
        <Button size="sm" onClick={accept} loading={submitting}>✓ Accept</Button>
      </div>
    </li>
  );
}

function PushPanel({
  a, me, token,
}: { a: Assignment; me: Me; token: () => Promise<string | null> }) {
  const [lat, setLat] = useState("18.5204");
  const [lng, setLng] = useState("73.8567");
  const [accuracy, setAccuracy] = useState("10");
  const [submitting, setSubmitting] = useState(false);
  const [last, setLast] = useState<LocationUpdate | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [usingGps, setUsingGps] = useState(false);

  function useDevice() {
    if (!navigator.geolocation) { setErr("This browser doesn't support GPS."); return; }
    setUsingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(String(pos.coords.latitude));
        setLng(String(pos.coords.longitude));
        if (pos.coords.accuracy) setAccuracy(String(Math.round(pos.coords.accuracy)));
        setUsingGps(false);
      },
      (e) => { setErr("GPS error: " + e.message); setUsingGps(false); }
    );
  }

  async function push(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true); setErr(null);
    try {
      const update = {
        officerId: me.id,
        latitude: Number(lat),
        longitude: Number(lng),
        accuracy: accuracy ? Number(accuracy) : null,
        contextType: a.kind,
        contextId: a.kind === "PATROL" ? a.patrol.id : a.operation.id,
        recordedAt: new Date().toISOString(),
      };
      await api.locations.push(token, update);
      setLast(update);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : String(e));
    } finally { setSubmitting(false); }
  }

  const name = a.kind === "PATROL" ? a.patrol.name : a.operation.name;

  return (
    <div className="border border-slate-200 rounded-lg p-4">
      <div className="text-sm font-medium mb-3">📍 {name}</div>
      <form onSubmit={push} className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
        <div>
          <Label htmlFor="lat">Lat</Label>
          <Input id="lat" value={lat} onChange={(e) => setLat(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="lng">Lng</Label>
          <Input id="lng" value={lng} onChange={(e) => setLng(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="acc">Accuracy (m)</Label>
          <Input id="acc" value={accuracy} onChange={(e) => setAccuracy(e.target.value)} />
        </div>
        <Button type="button" variant="secondary" onClick={useDevice} loading={usingGps}>📡 Use GPS</Button>
        <Button type="submit" loading={submitting}>Push</Button>
      </form>
      {last && (
        <p className="text-xs text-green-700 mt-2">
          Last pushed {fmtRelative(last.recordedAt)} at {last.latitude.toFixed(4)}, {last.longitude.toFixed(4)}.
        </p>
      )}
      {err && <p className="text-xs text-red-700 mt-2">{err}</p>}
    </div>
  );
}
