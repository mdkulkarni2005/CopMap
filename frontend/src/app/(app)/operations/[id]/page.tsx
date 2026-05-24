"use client";

import { useAuth } from "@clerk/nextjs";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type {
  Operation, OperationOfficer, OperationCheckpoint, CheckpointOfficer, AuditEvent,
} from "@/lib/types";
import {
  Badge, Button, Card, CardBody, CardHeader, CenteredSpinner, EmptyState,
  ErrorBanner, fmtDateTime, fmtRelative, Input, Label, Modal, Textarea,
} from "@/components/ui";
import { OfficerPicker } from "@/components/officer-picker";
import { useMe } from "@/lib/me-context";

export default function OperationDetail() {
  const { getToken } = useAuth();
  const params = useParams<{ id: string }>();
  const id = params.id;
  const token = useCallback(() => getToken(), [getToken]);
  const { canActOnAssignments } = useMe();

  const [op, setOp] = useState<Operation | null>(null);
  const [officers, setOfficers] = useState<OperationOfficer[]>([]);
  const [checkpoints, setCheckpoints] = useState<OperationCheckpoint[]>([]);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modals
  const [assignOpen, setAssignOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState<"complete" | "cancel" | null>(null);
  const [cpOpen, setCpOpen] = useState(false);
  const [cpOfficerFor, setCpOfficerFor] = useState<OperationCheckpoint | null>(null);

  // Form fields
  const [officerIdField, setOfficerIdField] = useState("");
  const [inChargeField, setInChargeField] = useState(false);
  const [closureNotes, setClosureNotes] = useState("");
  const [cpName, setCpName] = useState("");
  const [cpLocation, setCpLocation] = useState("");
  const [cpOfficerId, setCpOfficerId] = useState("");

  const reload = useCallback(async () => {
    setActionError(null);
    try {
      const [o, ofs, cps, ev] = await Promise.all([
        api.operations.get(token, id),
        api.operations.officers.list(token, id),
        api.operations.checkpoints.list(token, id),
        api.audit.forEntity(token, "OPERATION", id),
      ]);
      setOp(o); setOfficers(ofs); setCheckpoints(cps); setAudit(ev);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => { reload(); }, [reload]);

  async function doStart() {
    try { await api.operations.start(token, id); await reload(); }
    catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doClose() {
    if (!closeOpen) return;
    try {
      if (closeOpen === "complete") await api.operations.complete(token, id, closureNotes);
      else await api.operations.cancel(token, id, closureNotes);
      setCloseOpen(null); setClosureNotes("");
      await reload();
    } catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doAssign(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.operations.officers.assign(token, id, { officerId: officerIdField.trim(), inCharge: inChargeField });
      setAssignOpen(false); setOfficerIdField(""); setInChargeField(false);
      await reload();
    } catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doRemoveOfficer(officerId: string) {
    if (!confirm("Remove this officer from the operation?")) return;
    try { await api.operations.officers.remove(token, id, officerId); await reload(); }
    catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doAddCp(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.operations.checkpoints.add(token, id, { name: cpName, location: cpLocation || undefined });
      setCpOpen(false); setCpName(""); setCpLocation("");
      await reload();
    } catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doRemoveCp(checkpointId: string) {
    if (!confirm("Remove this checkpoint?")) return;
    try { await api.operations.checkpoints.remove(token, checkpointId); await reload(); }
    catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doAssignCpOfficer(e: React.FormEvent) {
    e.preventDefault();
    if (!cpOfficerFor) return;
    try {
      await api.operations.checkpoints.officers.assign(token, cpOfficerFor.id, { officerId: cpOfficerId.trim() });
      setCpOfficerFor(null); setCpOfficerId("");
      await reload();
    } catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doDownload(kind: "plan" | "report") {
    try { await api.operations.downloadPdf(token, id, kind); }
    catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }

  if (loading) return <CenteredSpinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!op) return null;

  const closed = op.status === "COMPLETED" || op.status === "CANCELLED";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Link href="/operations" className="text-sm text-purple-600 hover:underline">← Operations</Link>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-3xl font-bold">{op.name}</h1>
            <Badge tone={op.type}>{op.type}</Badge>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <Badge tone={op.status}>{op.status}</Badge>
            <span className="text-sm text-gray-600">at {op.stationName}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canActOnAssignments && op.status === "PLANNED" && (
            <>
              <Button onClick={doStart}>▶ Start Operation</Button>
              <Button variant="danger" onClick={() => { setCloseOpen("cancel"); setClosureNotes(""); }}>Cancel</Button>
            </>
          )}
          {canActOnAssignments && op.status === "ACTIVE" && (
            <>
              <Button onClick={() => { setCloseOpen("complete"); setClosureNotes(""); }}>✓ Complete</Button>
              <Button variant="danger" onClick={() => { setCloseOpen("cancel"); setClosureNotes(""); }}>Cancel</Button>
            </>
          )}
          <Button variant="secondary" onClick={() => doDownload("plan")}>Plan PDF</Button>
          <Button variant="secondary" onClick={() => doDownload("report")}>Report PDF</Button>
        </div>
      </div>

      {actionError && <ErrorBanner message={actionError} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Timeline */}
          <Card>
            <CardHeader><h2 className="font-semibold">Timeline</h2></CardHeader>
            <CardBody>
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <dt className="text-gray-500">Scheduled start</dt><dd>{fmtDateTime(op.scheduledStart)}</dd>
                <dt className="text-gray-500">Scheduled end</dt><dd>{fmtDateTime(op.scheduledEnd)}</dd>
                <dt className="text-gray-500">Actual start</dt><dd>{fmtDateTime(op.actualStart)}</dd>
                <dt className="text-gray-500">Actual end</dt><dd>{fmtDateTime(op.actualEnd)}</dd>
                {op.area && (<><dt className="text-gray-500">Area</dt><dd>{op.area}</dd></>)}
              </dl>
              {op.description && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="text-xs font-medium uppercase tracking-wide text-gray-500 mb-1">Description</div>
                  <p className="text-sm">{op.description}</p>
                </div>
              )}
              {op.closureNotes && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="text-xs font-medium uppercase tracking-wide text-gray-500 mb-1">Closure notes</div>
                  <p className="text-sm whitespace-pre-wrap">{op.closureNotes}</p>
                </div>
              )}
            </CardBody>
          </Card>

          {/* Officers */}
          <Card>
            <CardHeader className="flex items-center justify-between">
              <h2 className="font-semibold">Operation officers ({officers.length})</h2>
              {canActOnAssignments && !closed && <Button size="sm" onClick={() => setAssignOpen(true)}>+ Assign officer</Button>}
            </CardHeader>
            <CardBody>
              {officers.length === 0 ? (
                <EmptyState title="No officers assigned" />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {officers.map((o) => (
                    <li key={o.id} className="flex items-center justify-between py-3">
                      <div>
                        <div className="font-medium text-sm">{o.officerName}</div>
                        <div className="text-xs text-slate-500">Assigned {fmtRelative(o.assignedAt)}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        {o.inCharge ? <Badge tone="IN_CHARGE">IN-CHARGE</Badge> : <Badge tone="MEMBER">OFFICER</Badge>}
                        {o.accepted ? (
                          <Badge tone="ACTIVE">ACCEPTED</Badge>
                        ) : (
                          <Badge tone="PLANNED">PENDING</Badge>
                        )}
                        {canActOnAssignments && (
                          <Button size="sm" variant="ghost" onClick={() => doRemoveOfficer(o.officerId)}>Remove</Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          {/* Checkpoints */}
          <Card>
            <CardHeader className="flex items-center justify-between">
              <h2 className="font-semibold">Checkpoints ({checkpoints.length})</h2>
              {canActOnAssignments && !closed && <Button size="sm" onClick={() => setCpOpen(true)}>+ Add checkpoint</Button>}
            </CardHeader>
            <CardBody>
              {checkpoints.length === 0 ? (
                <EmptyState title="No checkpoints yet" description="Add named posts like 'Gate 1' or 'NH4 Junction'." />
              ) : (
                <div className="space-y-3">
                  {checkpoints.map((cp) => (
                    <CheckpointRow
                      key={cp.id}
                      cp={cp}
                      onAssign={() => { setCpOfficerFor(cp); setCpOfficerId(""); }}
                      onRemove={() => doRemoveCp(cp.id)}
                      getToken={token}
                      closed={closed}
                      canAct={canActOnAssignments}
                    />
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Audit trail */}
        <div>
          <Card>
            <CardHeader><h2 className="font-semibold">Audit trail</h2></CardHeader>
            <CardBody>
              {audit.length === 0 ? (
                <p className="text-sm text-gray-500">No events yet.</p>
              ) : (
                <ol className="space-y-3">
                  {audit.map((e) => (
                    <li key={e.id} className="border-l-2 border-purple-200 pl-3">
                      <div className="text-xs font-medium text-purple-700">{e.action}</div>
                      <div className="text-sm text-gray-900">{e.actorName}</div>
                      <div className="text-xs text-gray-500">{fmtRelative(e.createdAt)}</div>
                      {e.details && <div className="text-xs text-gray-600 mt-0.5">{e.details}</div>}
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Modals */}
      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign officer to operation">
        <form onSubmit={doAssign} className="space-y-4">
          <OfficerPicker
            value={officerIdField}
            onChange={setOfficerIdField}
            excludeIds={officers.map((o) => o.officerId)}
          />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={inChargeField} onChange={(e) => setInChargeField(e.target.checked)} />
            <span className="text-sm">Make this officer the in-charge of the operation</span>
          </label>
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={!officerIdField}>Assign</Button>
            <Button type="button" variant="secondary" onClick={() => setAssignOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      <Modal open={closeOpen !== null} onClose={() => setCloseOpen(null)}
        title={closeOpen === "complete" ? "Complete operation" : "Cancel operation"}>
        <div className="space-y-4">
          <div>
            <Label htmlFor="notes">Closure notes</Label>
            <Textarea id="notes" rows={3} value={closureNotes} onChange={(e) => setClosureNotes(e.target.value)}
              placeholder={closeOpen === "complete" ? "Summary of what happened…" : "Reason for cancellation…"} />
          </div>
          <div className="flex gap-2 pt-2">
            <Button onClick={doClose} variant={closeOpen === "cancel" ? "danger" : "primary"}>
              {closeOpen === "complete" ? "Mark Complete" : "Confirm Cancel"}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setCloseOpen(null)}>Back</Button>
          </div>
        </div>
      </Modal>

      <Modal open={cpOpen} onClose={() => setCpOpen(false)} title="Add checkpoint">
        <form onSubmit={doAddCp} className="space-y-4">
          <div>
            <Label htmlFor="cpName">Checkpoint name *</Label>
            <Input id="cpName" placeholder="e.g. Gate 1, NH4 Junction"
              value={cpName} onChange={(e) => setCpName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="cpLoc">Location description</Label>
            <Input id="cpLoc" placeholder="Free-text address / landmark"
              value={cpLocation} onChange={(e) => setCpLocation(e.target.value)} />
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit">Add</Button>
            <Button type="button" variant="secondary" onClick={() => setCpOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      <Modal open={cpOfficerFor !== null} onClose={() => setCpOfficerFor(null)}
        title={cpOfficerFor ? `Assign to checkpoint: ${cpOfficerFor.name}` : ""}>
        <form onSubmit={doAssignCpOfficer} className="space-y-4">
          <OfficerPicker value={cpOfficerId} onChange={setCpOfficerId} />
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={!cpOfficerId}>Assign</Button>
            <Button type="button" variant="secondary" onClick={() => setCpOfficerFor(null)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// Sub-component for each checkpoint row — fetches its own officers
function CheckpointRow({
  cp, onAssign, onRemove, getToken, closed, canAct,
}: {
  cp: OperationCheckpoint;
  onAssign: () => void;
  onRemove: () => void;
  getToken: () => Promise<string | null>;
  closed: boolean;
  canAct: boolean;
}) {
  const [ofs, setOfs] = useState<CheckpointOfficer[]>([]);
  useEffect(() => {
    api.operations.checkpoints.officers.list(getToken, cp.id).then(setOfs).catch(() => setOfs([]));
  }, [cp.id, getToken]);

  return (
    <div className="border border-slate-200 rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <div className="font-medium text-sm">{cp.name}</div>
          {cp.location && <div className="text-xs text-slate-500">{cp.location}</div>}
        </div>
        <div className="flex gap-1">
          {canAct && !closed && <Button size="sm" variant="ghost" onClick={onAssign}>+ Officer</Button>}
          {canAct && !closed && <Button size="sm" variant="ghost" onClick={onRemove}>Remove</Button>}
        </div>
      </div>
      {ofs.length === 0 ? (
        <p className="text-xs text-slate-500">No officers on this checkpoint.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {ofs.map((o) => (
            <span key={o.id} className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 rounded text-xs">
              {o.officerName}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
