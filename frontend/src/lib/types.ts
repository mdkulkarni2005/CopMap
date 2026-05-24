// ─────────────────────────────────────────────────────────────────────
// Shared TypeScript types — mirror the backend's response shapes.
// Keeping these in one place means changing the backend = changing one file.
// ─────────────────────────────────────────────────────────────────────

export type Role = "FIELD_OFFICER" | "STATION_OFFICER" | "SUPERVISOR";

export type PatrolStatus = "PLANNED" | "ACTIVE" | "COMPLETED" | "CANCELLED";

export type OperationStatus = "PLANNED" | "ACTIVE" | "COMPLETED" | "CANCELLED";

export type OperationType = "BANDOBAST" | "NAKABANDI";

// ── /api/stations ────────────────────────────────────────────────────
export interface Station {
  id: string;
  name: string;
  code: string;
  address: string | null;
  createdAt: string;
}

// ── /api/users ───────────────────────────────────────────────────────
export interface UserSummary {
  id: string;
  fullName: string;
  email: string | null;
  role: Role;
  rank: string | null;
  active: boolean;
}

// ── /api/me ──────────────────────────────────────────────────────────
export interface Me {
  id: string;
  clerkUserId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  rank: string | null;
  role: Role;
  active: boolean;
  onboarded: boolean;
  createdAt: string;
}

// ── /api/patrols ─────────────────────────────────────────────────────
export interface Patrol {
  id: string;
  name: string;
  stationId: string;
  stationName: string;
  createdById: string;
  status: PatrolStatus;
  scheduledStart: string;
  scheduledEnd: string;
  actualStart: string | null;
  actualEnd: string | null;
  notes: string | null;
  closureNotes: string | null;
  closedByUserId: string | null;
  createdAt: string;
}

export interface PatrolOfficer {
  id: string;
  patrolId: string;
  officerId: string;
  officerName: string;
  leader: boolean;
  accepted: boolean;
  acceptedAt: string | null;
  assignedAt: string;
}

// ── /api/operations ──────────────────────────────────────────────────
export interface Operation {
  id: string;
  type: OperationType;
  name: string;
  description: string | null;
  stationId: string;
  stationName: string;
  createdById: string;
  status: OperationStatus;
  scheduledStart: string;
  scheduledEnd: string;
  actualStart: string | null;
  actualEnd: string | null;
  area: string | null;
  closureNotes: string | null;
  closedByUserId: string | null;
  createdAt: string;
}

export interface OperationCheckpoint {
  id: string;
  operationId: string;
  name: string;
  location: string | null;
  createdAt: string;
}

export interface OperationOfficer {
  id: string;
  operationId: string;
  officerId: string;
  officerName: string;
  inCharge: boolean;
  accepted: boolean;
  acceptedAt: string | null;
  assignedAt: string;
}

export interface CheckpointOfficer {
  id: string;
  checkpointId: string;
  officerId: string;
  officerName: string;
  assignedAt: string;
}

// ── /api/locations ───────────────────────────────────────────────────
export interface LocationUpdate {
  officerId: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  contextType: "PATROL" | "OPERATION";
  contextId: string;
  recordedAt: string;
}

// ── /api/audit ───────────────────────────────────────────────────────
export type AuditAction =
  | "PATROL_CREATED" | "PATROL_OFFICER_ASSIGNED" | "PATROL_OFFICER_REMOVED" | "PATROL_OFFICER_ACCEPTED"
  | "PATROL_STARTED" | "PATROL_COMPLETED" | "PATROL_CANCELLED"
  | "OPERATION_CREATED" | "OPERATION_OFFICER_ASSIGNED" | "OPERATION_OFFICER_REMOVED" | "OPERATION_OFFICER_ACCEPTED"
  | "OPERATION_CHECKPOINT_ADDED" | "OPERATION_CHECKPOINT_REMOVED"
  | "OPERATION_STARTED" | "OPERATION_COMPLETED" | "OPERATION_CANCELLED";

export interface AuditEvent {
  id: string;
  actorUserId: string;
  actorName: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  details: string | null;
  createdAt: string;
}
