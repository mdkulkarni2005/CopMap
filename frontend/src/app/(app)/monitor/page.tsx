"use client";

// sockjs-client (v1.x) references Node's `global`, which doesn't exist in browsers.
// Must run BEFORE the sockjs-client import below or its module init crashes.
if (typeof window !== "undefined" && typeof (window as unknown as { global?: unknown }).global === "undefined") {
  (window as unknown as { global: Window }).global = window;
}

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import SockJS from "sockjs-client";
import { Client, type IMessage } from "@stomp/stompjs";
import { api, ApiError, WS_URL } from "@/lib/api";
import type { LocationUpdate, Patrol, Operation, PatrolOfficer, OperationOfficer } from "@/lib/types";
import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, ErrorBanner, fmtRelative, Label, Select,
} from "@/components/ui";
import { useLocalState } from "@/lib/use-local-state";
import { useMe } from "@/lib/me-context";

type Ctx = "PATROL" | "OPERATION";

// One row in the duty roster — every assigned officer + their latest location (if any)
interface OfficerStatus {
  officerId: string;
  officerName: string;
  isLeader: boolean;      // true for patrol leader / operation in-charge
  accepted: boolean;
  location: LocationUpdate | null;
}

export default function MonitorPage() {
  const { getToken } = useAuth();
  const token = useCallback(() => getToken(), [getToken]);
  const { me: meCtx } = useMe();
  const allowed = meCtx?.role === "STATION_OFFICER" || meCtx?.role === "SUPERVISOR";

  // Lists used in the dropdown
  const [patrols, setPatrols] = useState<Patrol[]>([]);
  const [operations, setOperations] = useState<Operation[]>([]);

  useEffect(() => {
    Promise.all([api.patrols.list(token), api.operations.list(token)])
      .then(([p, o]) => { setPatrols(p); setOperations(o); }).catch(() => {});
  }, [token]);

  // Subscription state — persisted so it survives navigation/refresh
  const [ctxType, setCtxType] = useLocalState<Ctx>("monitor:ctxType", "PATROL");
  const [ctxId, setCtxId] = useLocalState<string>("monitor:ctxId", "");
  const [autoConnect, setAutoConnect] = useLocalState<boolean>("monitor:autoConnect", false);
  const [connected, setConnected] = useState(false);

  // Roster = assigned officers; locations get merged in by id
  const [roster, setRoster] = useState<OfficerStatus[]>([]);
  const [feed, setFeed] = useState<Array<LocationUpdate & { officerName?: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const clientRef = useRef<Client | null>(null);

  // Auto-pick first item when source changes
  useEffect(() => {
    const list = ctxType === "PATROL" ? patrols : operations;
    if (list.length > 0 && !list.find((x) => x.id === ctxId)) setCtxId(list[0].id);
  }, [ctxType, patrols, operations, ctxId, setCtxId]);

  // Pull the roster (officers assigned to this context) + their current locations,
  // then merge them into OfficerStatus rows.
  const loadRoster = useCallback(async () => {
    if (!ctxId) return;
    try {
      if (ctxType === "PATROL") {
        const [officers, locations] = await Promise.all([
          api.patrols.officers.list(token, ctxId),
          api.locations.forPatrol(token, ctxId),
        ]);
        const locMap = new Map(locations.map((l) => [l.officerId, l]));
        const rows: OfficerStatus[] = officers.map((o: PatrolOfficer) => ({
          officerId: o.officerId,
          officerName: o.officerName,
          isLeader: o.leader,
          accepted: o.accepted,
          location: locMap.get(o.officerId) ?? null,
        }));
        setRoster(rows);
      } else {
        const [officers, locations] = await Promise.all([
          api.operations.officers.list(token, ctxId),
          api.locations.forOperation(token, ctxId),
        ]);
        const locMap = new Map(locations.map((l) => [l.officerId, l]));
        const rows: OfficerStatus[] = officers.map((o: OperationOfficer) => ({
          officerId: o.officerId,
          officerName: o.officerName,
          isLeader: o.inCharge,
          accepted: o.accepted,
          location: locMap.get(o.officerId) ?? null,
        }));
        setRoster(rows);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    }
  }, [ctxId, ctxType, token]);

  function connect() {
    if (!ctxId) { setError("Pick a patrol or operation first"); return; }
    setError(null); setFeed([]); setAutoConnect(true);
    loadRoster();

    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL),
      reconnectDelay: 4000,
      onConnect: () => {
        setConnected(true);
        const topic = `/topic/locations/${ctxType.toLowerCase()}/${ctxId}`;
        client.subscribe(topic, (msg: IMessage) => {
          try {
            const body = JSON.parse(msg.body) as LocationUpdate;
            // Look up the officer's name from the roster for a friendly feed entry
            setRoster((current) => {
              const named = current.find((r) => r.officerId === body.officerId);
              setFeed((prev) => [{ ...body, officerName: named?.officerName ?? body.officerId.slice(0, 8) },
                                 ...prev].slice(0, 50));
              return current.map((r) =>
                r.officerId === body.officerId ? { ...r, location: body } : r
              );
            });
          } catch { /* ignore parse errors */ }
        });
      },
      onDisconnect: () => setConnected(false),
      onStompError: (frame) => setError(`STOMP error: ${frame.headers.message}`),
      onWebSocketError: (evt) => setError(`WebSocket error — could not reach ${WS_URL}. ${(evt as Event)?.type ?? ""}`),
      onWebSocketClose: (evt) => {
        setConnected(false);
        if (evt && (evt as CloseEvent).code && (evt as CloseEvent).code !== 1000) {
          setError(`WebSocket closed (code ${(evt as CloseEvent).code}). Check backend is running on ${WS_URL}.`);
        }
      },
    });
    client.activate();
    clientRef.current = client;
  }

  function disconnect() {
    clientRef.current?.deactivate();
    clientRef.current = null;
    setConnected(false);
    setAutoConnect(false);
  }

  useEffect(() => () => { clientRef.current?.deactivate(); }, []);

  // Auto-reconnect on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (autoConnect && ctxId && !connected && (patrols.length > 0 || operations.length > 0)) {
      const list = ctxType === "PATROL" ? patrols : operations;
      if (list.find((x) => x.id === ctxId)) connect();
      else setAutoConnect(false);
    }
  }, [patrols, operations]);

  const currentOptions = ctxType === "PATROL" ? patrols : operations;
  const selectedItem = currentOptions.find((x) => x.id === ctxId);

  // Field Officers don't supervise
  if (meCtx && !allowed) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card><CardBody>
          <EmptyState
            title="Live Monitor is for supervisors"
            description="As a Field Officer, you push your own location from the Dashboard. Live Monitor is for Station Officers and Supervisors who oversee operations."
          />
        </CardBody></Card>
      </div>
    );
  }

  // Summary numbers shown at the top
  const total = roster.length;
  const accepted = roster.filter((r) => r.accepted).length;
  const reporting = roster.filter((r) => r.location !== null).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Live Monitor</h1>
        <p className="text-slate-600 mt-1">
          Real-time view of all officers on a patrol or operation — who&apos;s on duty, where they are, and when they last reported.
        </p>
      </div>

      {/* Subscription controls */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Subscribe to feed</h2>
            <Badge tone={connected ? "ACTIVE" : "CANCELLED"}>
              {connected ? "● Connected" : "○ Disconnected"}
            </Badge>
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-44">
              <Label htmlFor="ctxType">Type</Label>
              <Select id="ctxType" value={ctxType} onChange={(e) => setCtxType(e.target.value as Ctx)} disabled={connected}>
                <option value="PATROL">Patrols</option>
                <option value="OPERATION">Operations</option>
              </Select>
            </div>
            <div className="flex-1 min-w-72">
              <Label htmlFor="ctxId">{ctxType === "PATROL" ? "Patrol" : "Operation"}</Label>
              <Select
                id="ctxId"
                value={ctxId}
                onChange={(e) => setCtxId(e.target.value)}
                disabled={connected || currentOptions.length === 0}
              >
                {currentOptions.length === 0 ? (
                  <option value="">No {ctxType.toLowerCase()}s available — create one first</option>
                ) : (
                  currentOptions.map((x) => (
                    <option key={x.id} value={x.id}>{x.name} · {x.status}</option>
                  ))
                )}
              </Select>
            </div>
            {!connected ? (
              <Button onClick={connect} disabled={!ctxId}>Subscribe</Button>
            ) : (
              <Button variant="danger" onClick={disconnect}>Disconnect</Button>
            )}
          </div>
          {selectedItem && (
            <p className="text-xs text-slate-500">
              Monitoring <span className="font-medium text-slate-700">{selectedItem.name}</span>{" "}
              · status <Badge tone={selectedItem.status}>{selectedItem.status}</Badge>
            </p>
          )}
          {error && <ErrorBanner message={error} />}
        </CardBody>
      </Card>

      {connected && (
        <>
          {/* Summary numbers */}
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Assigned"  value={total}    accent="bg-slate-100 text-slate-700" />
            <Stat label="Accepted"  value={accepted} accent="bg-blue-50 text-blue-700" />
            <Stat label="Reporting" value={reporting} accent="bg-green-50 text-green-700" />
          </div>

          {/* Roster — the main view */}
          <Card>
            <CardHeader>
              <h2 className="font-semibold">Duty roster ({total})</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every officer assigned to this {ctxType.toLowerCase()}. Locations update live as officers push.
              </p>
            </CardHeader>
            <CardBody>
              {roster.length === 0 ? (
                <EmptyState
                  title="No officers assigned"
                  description={`Assign field officers to this ${ctxType.toLowerCase()} for them to appear here.`}
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {roster.map((r) => <OfficerRow key={r.officerId} r={r} />)}
                </ul>
              )}
            </CardBody>
          </Card>

          {/* Live feed (newest pushes) */}
          <Card>
            <CardHeader>
              <h2 className="font-semibold">Live feed</h2>
              <p className="text-xs text-slate-500 mt-0.5">Pushes arriving via WebSocket — newest first.</p>
            </CardHeader>
            <CardBody>
              {feed.length === 0 ? (
                <p className="text-sm text-slate-500">Connected. Waiting for officers to push location…</p>
              ) : (
                <ol className="space-y-2 max-h-96 overflow-y-auto">
                  {feed.map((u, idx) => (
                    <li key={idx} className="border-l-2 border-green-400 pl-3 py-1">
                      <div className="text-sm font-medium">{u.officerName ?? u.officerId.slice(0, 8)}</div>
                      <div className="text-xs text-slate-600">
                        📍 {u.latitude.toFixed(4)}, {u.longitude.toFixed(4)}
                        {u.accuracy != null && ` (±${u.accuracy}m)`}
                      </div>
                      <div className="text-xs text-slate-400">{fmtRelative(u.recordedAt)}</div>
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <Card>
      <CardBody className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold ${accent}`}>{value}</div>
        <div className="text-sm font-medium text-slate-700">{label}</div>
      </CardBody>
    </Card>
  );
}

function OfficerRow({ r }: { r: OfficerStatus }) {
  // Visual classification for the right-hand status
  const status = !r.accepted
    ? { label: "Pending acceptance", tone: "PLANNED" as const }
    : r.location === null
      ? { label: "Accepted · no GPS yet", tone: "MEMBER" as const }
      : { label: "Reporting live", tone: "ACTIVE" as const };

  return (
    <li className="py-3 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="font-medium text-sm flex items-center gap-2 flex-wrap">
          {r.officerName}
          {r.isLeader && <Badge tone="LEADER">LEADER</Badge>}
        </div>
        {r.location ? (
          <div className="text-xs text-slate-600 mt-0.5">
            📍 {r.location.latitude.toFixed(4)}, {r.location.longitude.toFixed(4)}
            {r.location.accuracy != null && ` (±${r.location.accuracy}m)`}
            <span className="text-slate-400"> · last update {fmtRelative(r.location.recordedAt)}</span>
          </div>
        ) : (
          <div className="text-xs text-slate-500 mt-0.5">No GPS reported yet</div>
        )}
      </div>
      <Badge tone={status.tone}>{status.label}</Badge>
    </li>
  );
}
