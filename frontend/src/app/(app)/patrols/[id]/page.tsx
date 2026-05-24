"use client";

import { useAuth } from "@clerk/nextjs";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Patrol, PatrolOfficer, AuditEvent } from "@/lib/types";
import {
  Badge, Button, Card, CardBody, CardHeader, CenteredSpinner, EmptyState,
  ErrorBanner, fmtDateTime, fmtRelative, Label, Modal, Textarea,
} from "@/components/ui";
import { OfficerPicker } from "@/components/officer-picker";
import { useMe } from "@/lib/me-context";

export default function PatrolDetail() {
  const { getToken } = useAuth();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const token = useCallback(() => getToken(), [getToken]);
  const { me, canActOnAssignments } = useMe();

  const [patrol, setPatrol] = useState<Patrol | null>(null);
  const [officers, setOfficers] = useState<PatrolOfficer[]>([]);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modals
  const [assignOpen, setAssignOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState<"complete" | "cancel" | null>(null);

  // Form state for modals
  const [officerIdField, setOfficerIdField] = useState("");
  const [leaderField, setLeaderField] = useState(false);
  const [closureNotes, setClosureNotes] = useState("");

  const reload = useCallback(async () => {
    setActionError(null);
    try {
      const [p, ofs, ev] = await Promise.all([
        api.patrols.get(token, id),
        api.patrols.officers.list(token, id),
        api.audit.forEntity(token, "PATROL", id),
      ]);
      setPatrol(p);
      setOfficers(ofs);
      setAudit(ev);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => { reload(); }, [reload]);

  async function doStart() {
    setActionError(null);
    try { await api.patrols.start(token, id); await reload(); }
    catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doClose() {
    if (!closeOpen) return;
    setActionError(null);
    try {
      if (closeOpen === "complete") await api.patrols.complete(token, id, closureNotes);
      else await api.patrols.cancel(token, id, closureNotes);
      setCloseOpen(null); setClosureNotes("");
      await reload();
    } catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doAssign(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    try {
      await api.patrols.officers.assign(token, id, { officerId: officerIdField.trim(), leader: leaderField });
      setAssignOpen(false); setOfficerIdField(""); setLeaderField(false);
      await reload();
    } catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doRemove(officerId: string) {
    if (!confirm("Remove this officer from the patrol?")) return;
    try { await api.patrols.officers.remove(token, id, officerId); await reload(); }
    catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }
  async function doDownload(kind: "plan" | "report") {
    try { await api.patrols.downloadPdf(token, id, kind); }
    catch (e) { setActionError(e instanceof ApiError ? e.message : String(e)); }
  }

  if (loading) return <CenteredSpinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!patrol) return null;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Link href="/patrols" className="text-sm text-purple-600 hover:underline">← Patrols</Link>
          <h1 className="text-3xl font-bold mt-1">{patrol.name}</h1>
          <div className="flex items-center gap-2 mt-2">
            <Badge tone={patrol.status}>{patrol.status}</Badge>
            <span className="text-sm text-gray-600">at {patrol.stationName}</span>
          </div>
        </div>

        {/* Action toolbar — start/complete/cancel restricted to Station Officer+ */}
        <div className="flex flex-wrap gap-2">
          {canActOnAssignments && patrol.status === "PLANNED" && (
            <>
              <Button onClick={doStart}>▶ Start Patrol</Button>
              <Button variant="danger" onClick={() => { setCloseOpen("cancel"); setClosureNotes(""); }}>Cancel</Button>
            </>
          )}
          {canActOnAssignments && patrol.status === "ACTIVE" && (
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
        {/* Left column: timeline + details */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader><h2 className="font-semibold">Timeline</h2></CardHeader>
            <CardBody>
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <dt className="text-gray-500">Scheduled start</dt>
                <dd>{fmtDateTime(patrol.scheduledStart)}</dd>
                <dt className="text-gray-500">Scheduled end</dt>
                <dd>{fmtDateTime(patrol.scheduledEnd)}</dd>
                <dt className="text-gray-500">Actual start</dt>
                <dd>{fmtDateTime(patrol.actualStart)}</dd>
                <dt className="text-gray-500">Actual end</dt>
                <dd>{fmtDateTime(patrol.actualEnd)}</dd>
                <dt className="text-gray-500">Created at</dt>
                <dd>{fmtDateTime(patrol.createdAt)}</dd>
              </dl>
              {patrol.notes && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="text-xs font-medium uppercase tracking-wide text-gray-500 mb-1">Notes</div>
                  <p className="text-sm whitespace-pre-wrap">{patrol.notes}</p>
                </div>
              )}
              {patrol.closureNotes && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="text-xs font-medium uppercase tracking-wide text-gray-500 mb-1">Closure notes</div>
                  <p className="text-sm whitespace-pre-wrap">{patrol.closureNotes}</p>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader className="flex items-center justify-between">
              <h2 className="font-semibold">Assigned officers ({officers.length})</h2>
              {canActOnAssignments && patrol.status !== "COMPLETED" && patrol.status !== "CANCELLED" && (
                <Button size="sm" onClick={() => setAssignOpen(true)}>+ Assign officer</Button>
              )}
            </CardHeader>
            <CardBody>
              {officers.length === 0 ? (
                <EmptyState
                  title="No officers assigned"
                  description={canActOnAssignments ? "Assign at least one officer before starting the patrol." : "No officers have been added yet."}
                  action={canActOnAssignments && patrol.status !== "COMPLETED" && patrol.status !== "CANCELLED"
                    ? <Button onClick={() => setAssignOpen(true)}>+ Assign officer</Button>
                    : undefined}
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {officers.map((o) => (
                    <li key={o.id} className="flex items-center justify-between py-3">
                      <div>
                        <div className="font-medium text-sm">{o.officerName}</div>
                        <div className="text-xs text-slate-500">Assigned {fmtRelative(o.assignedAt)}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        {o.leader ? <Badge tone="LEADER">LEADER</Badge> : <Badge tone="MEMBER">MEMBER</Badge>}
                        {o.accepted ? (
                          <Badge tone="ACTIVE">ACCEPTED</Badge>
                        ) : (
                          <Badge tone="PLANNED">PENDING</Badge>
                        )}
                        {canActOnAssignments && (
                          <Button size="sm" variant="ghost" onClick={() => doRemove(o.officerId)}>Remove</Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Right column: audit trail */}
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

      {/* Assign officer modal — uses searchable picker, no UUID copying */}
      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign officer">
        <form onSubmit={doAssign} className="space-y-4">
          <OfficerPicker
            value={officerIdField}
            onChange={setOfficerIdField}
            excludeIds={officers.map((o) => o.officerId)}
          />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={leaderField} onChange={(e) => setLeaderField(e.target.checked)} />
            <span className="text-sm">Make this officer the patrol leader</span>
          </label>
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={!officerIdField}>Assign</Button>
            <Button type="button" variant="secondary" onClick={() => setAssignOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      {/* Closure modal */}
      <Modal
        open={closeOpen !== null}
        onClose={() => setCloseOpen(null)}
        title={closeOpen === "complete" ? "Complete patrol" : "Cancel patrol"}
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            {closeOpen === "complete"
              ? "Record a closure note summarising what happened."
              : "Provide a reason for cancellation. This will be visible in the audit trail."}
          </p>
          <div>
            <Label htmlFor="notes">Closure notes</Label>
            <Textarea id="notes" rows={3} value={closureNotes} onChange={(e) => setClosureNotes(e.target.value)}
              placeholder="e.g. Patrol ran smoothly, 3 vehicles inspected, no incidents." />
          </div>
          <div className="flex gap-2 pt-2">
            <Button onClick={doClose} variant={closeOpen === "cancel" ? "danger" : "primary"}>
              {closeOpen === "complete" ? "Mark Complete" : "Confirm Cancel"}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setCloseOpen(null)}>Back</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
