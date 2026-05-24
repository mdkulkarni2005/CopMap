// ─────────────────────────────────────────────────────────────────────
// Typed API client for the Spring Boot backend.
// Every backend endpoint has one function here. Each function:
//   • takes a getToken() callback (from Clerk's useAuth())
//   • attaches the JWT as a Bearer token
//   • parses JSON or throws a typed ApiError on non-2xx
// ─────────────────────────────────────────────────────────────────────

import type {
  Me, Patrol, PatrolOfficer, PatrolStatus, Station, UserSummary,
  Operation, OperationCheckpoint, OperationOfficer, CheckpointOfficer,
  OperationStatus, OperationType, LocationUpdate, AuditEvent,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

// What every caller passes us — Clerk's useAuth().getToken
export type GetToken = () => Promise<string | null>;

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message);
  }
}

// Core fetch — handles auth header + error normalisation
async function request<T>(
  path: string,
  init: RequestInit,
  getToken: GetToken,
  expect: "json" | "blob" | "void" = "json",
): Promise<T> {
  const token = await getToken();
  if (!token) throw new ApiError(401, "Not signed in");

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    let body: unknown;
    try { body = await res.json(); } catch { body = await res.text(); }
    const msg = typeof body === "object" && body && "message" in body
      ? String((body as { message: unknown }).message)
      : `${res.status} ${res.statusText}`;
    throw new ApiError(res.status, msg, body);
  }

  if (expect === "blob") return (await res.blob()) as unknown as T;
  if (expect === "void") return undefined as T;
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// ── USERS ─────────────────────────────────────────────────────────────
export const api = {
  me: (getToken: GetToken) =>
    request<Me>("/api/me", { method: "GET" }, getToken),

  // Change my own role (used by onboarding + role switcher)
  updateMyRole: (getToken: GetToken, role: Me["role"]) =>
    request<Me>("/api/me/role", { method: "PATCH", body: JSON.stringify({ role }) }, getToken),

  // ── USERS (for officer picker dropdowns) ────────────────────────────
  users: {
    list: (getToken: GetToken) =>
      request<UserSummary[]>(`/api/users`, { method: "GET" }, getToken),
  },

  // ── STATIONS ────────────────────────────────────────────────────────
  stations: {
    list: (getToken: GetToken) =>
      request<Station[]>(`/api/stations`, { method: "GET" }, getToken),
    create: (getToken: GetToken, body: { name: string; code: string; address?: string }) =>
      request<Station>(`/api/stations`, { method: "POST", body: JSON.stringify(body) }, getToken),
  },

  // ── PATROLS ─────────────────────────────────────────────────────────
  patrols: {
    list: (getToken: GetToken, params: { stationId?: string; status?: PatrolStatus } = {}) => {
      const qs = new URLSearchParams();
      if (params.stationId) qs.set("stationId", params.stationId);
      if (params.status) qs.set("status", params.status);
      const q = qs.toString() ? `?${qs.toString()}` : "";
      return request<Patrol[]>(`/api/patrols${q}`, { method: "GET" }, getToken);
    },
    get: (getToken: GetToken, id: string) =>
      request<Patrol>(`/api/patrols/${id}`, { method: "GET" }, getToken),
    create: (getToken: GetToken, body: {
      name: string; stationId: string;
      scheduledStart: string; scheduledEnd: string; notes?: string;
    }) =>
      request<Patrol>(`/api/patrols`, { method: "POST", body: JSON.stringify(body) }, getToken),
    start: (getToken: GetToken, id: string) =>
      request<Patrol>(`/api/patrols/${id}/start`, { method: "POST" }, getToken),
    complete: (getToken: GetToken, id: string, closureNotes?: string) =>
      request<Patrol>(`/api/patrols/${id}/complete`, {
        method: "POST", body: JSON.stringify({ closureNotes: closureNotes ?? null }),
      }, getToken),
    cancel: (getToken: GetToken, id: string, closureNotes?: string) =>
      request<Patrol>(`/api/patrols/${id}/cancel`, {
        method: "POST", body: JSON.stringify({ closureNotes: closureNotes ?? null }),
      }, getToken),
    officers: {
      list: (getToken: GetToken, patrolId: string) =>
        request<PatrolOfficer[]>(`/api/patrols/${patrolId}/officers`, { method: "GET" }, getToken),
      assign: (getToken: GetToken, patrolId: string, body: { officerId: string; leader: boolean }) =>
        request<PatrolOfficer>(`/api/patrols/${patrolId}/officers`, {
          method: "POST", body: JSON.stringify(body),
        }, getToken),
      remove: (getToken: GetToken, patrolId: string, officerId: string) =>
        request<void>(`/api/patrols/${patrolId}/officers/${officerId}`, { method: "DELETE" }, getToken, "void"),
      accept: (getToken: GetToken, patrolId: string) =>
        request<PatrolOfficer>(`/api/patrols/${patrolId}/officers/accept`, { method: "POST" }, getToken),
    },
    pdfPlanUrl: (id: string) => `${API_URL}/api/patrols/${id}/plan.pdf`,
    pdfReportUrl: (id: string) => `${API_URL}/api/patrols/${id}/report.pdf`,
    downloadPdf: async (getToken: GetToken, id: string, kind: "plan" | "report") => {
      const blob = await request<Blob>(`/api/patrols/${id}/${kind}.pdf`, { method: "GET" }, getToken, "blob");
      downloadBlob(blob, `patrol-${id}-${kind}.pdf`);
    },
  },

  // ── OPERATIONS ──────────────────────────────────────────────────────
  operations: {
    list: (getToken: GetToken, params: { stationId?: string; type?: OperationType; status?: OperationStatus } = {}) => {
      const qs = new URLSearchParams();
      if (params.stationId) qs.set("stationId", params.stationId);
      if (params.type) qs.set("type", params.type);
      if (params.status) qs.set("status", params.status);
      const q = qs.toString() ? `?${qs.toString()}` : "";
      return request<Operation[]>(`/api/operations${q}`, { method: "GET" }, getToken);
    },
    get: (getToken: GetToken, id: string) =>
      request<Operation>(`/api/operations/${id}`, { method: "GET" }, getToken),
    create: (getToken: GetToken, body: {
      type: OperationType; name: string; description?: string;
      stationId: string; scheduledStart: string; scheduledEnd: string; area?: string;
    }) =>
      request<Operation>(`/api/operations`, { method: "POST", body: JSON.stringify(body) }, getToken),
    start: (getToken: GetToken, id: string) =>
      request<Operation>(`/api/operations/${id}/start`, { method: "POST" }, getToken),
    complete: (getToken: GetToken, id: string, closureNotes?: string) =>
      request<Operation>(`/api/operations/${id}/complete`, {
        method: "POST", body: JSON.stringify({ closureNotes: closureNotes ?? null }),
      }, getToken),
    cancel: (getToken: GetToken, id: string, closureNotes?: string) =>
      request<Operation>(`/api/operations/${id}/cancel`, {
        method: "POST", body: JSON.stringify({ closureNotes: closureNotes ?? null }),
      }, getToken),
    officers: {
      list: (getToken: GetToken, operationId: string) =>
        request<OperationOfficer[]>(`/api/operations/${operationId}/officers`, { method: "GET" }, getToken),
      assign: (getToken: GetToken, operationId: string, body: { officerId: string; inCharge: boolean }) =>
        request<OperationOfficer>(`/api/operations/${operationId}/officers`, {
          method: "POST", body: JSON.stringify(body),
        }, getToken),
      remove: (getToken: GetToken, operationId: string, officerId: string) =>
        request<void>(`/api/operations/${operationId}/officers/${officerId}`, { method: "DELETE" }, getToken, "void"),
      accept: (getToken: GetToken, operationId: string) =>
        request<OperationOfficer>(`/api/operations/${operationId}/officers/accept`, { method: "POST" }, getToken),
    },
    checkpoints: {
      list: (getToken: GetToken, operationId: string) =>
        request<OperationCheckpoint[]>(`/api/operations/${operationId}/checkpoints`, { method: "GET" }, getToken),
      add: (getToken: GetToken, operationId: string, body: { name: string; location?: string }) =>
        request<OperationCheckpoint>(`/api/operations/${operationId}/checkpoints`, {
          method: "POST", body: JSON.stringify(body),
        }, getToken),
      remove: (getToken: GetToken, checkpointId: string) =>
        request<void>(`/api/operations/checkpoints/${checkpointId}`, { method: "DELETE" }, getToken, "void"),
      officers: {
        list: (getToken: GetToken, checkpointId: string) =>
          request<CheckpointOfficer[]>(`/api/operations/checkpoints/${checkpointId}/officers`, { method: "GET" }, getToken),
        assign: (getToken: GetToken, checkpointId: string, body: { officerId: string }) =>
          request<CheckpointOfficer>(`/api/operations/checkpoints/${checkpointId}/officers`, {
            method: "POST", body: JSON.stringify(body),
          }, getToken),
      },
    },
    downloadPdf: async (getToken: GetToken, id: string, kind: "plan" | "report") => {
      const blob = await request<Blob>(`/api/operations/${id}/${kind}.pdf`, { method: "GET" }, getToken, "blob");
      downloadBlob(blob, `operation-${id}-${kind}.pdf`);
    },
  },

  // ── LOCATIONS ───────────────────────────────────────────────────────
  locations: {
    push: (getToken: GetToken, body: LocationUpdate) =>
      request<void>(`/api/locations`, { method: "POST", body: JSON.stringify(body) }, getToken, "void"),
    forOfficer: (getToken: GetToken, officerId: string) =>
      request<LocationUpdate>(`/api/locations/officer/${officerId}`, { method: "GET" }, getToken),
    forPatrol: (getToken: GetToken, patrolId: string) =>
      request<LocationUpdate[]>(`/api/locations/patrol/${patrolId}`, { method: "GET" }, getToken),
    forOperation: (getToken: GetToken, operationId: string) =>
      request<LocationUpdate[]>(`/api/locations/operation/${operationId}`, { method: "GET" }, getToken),
  },

  // ── AUDIT ───────────────────────────────────────────────────────────
  audit: {
    forEntity: (getToken: GetToken, entityType: "PATROL" | "OPERATION", entityId: string) =>
      request<AuditEvent[]>(`/api/audit/entity/${entityType}/${entityId}`, { method: "GET" }, getToken),
    forActor: (getToken: GetToken, userId: string) =>
      request<AuditEvent[]>(`/api/audit/actor/${userId}`, { method: "GET" }, getToken),
  },
};

// Trigger a browser download from a Blob (used for PDFs)
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// SockJS endpoint (HTTP-based, works through proxies and when native WS is blocked).
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "http://localhost:8080/ws-sockjs";
