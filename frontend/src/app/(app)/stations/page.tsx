"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Station } from "@/lib/types";
import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, ErrorBanner,
  fmtDateTime, Input, Label, Modal, PageSkeleton,
} from "@/components/ui";
import { useMe } from "@/lib/me-context";

export default function StationsPage() {
  const { getToken } = useAuth();
  const token = useCallback(() => getToken(), [getToken]);
  const { canManageStations } = useMe();

  const [items, setItems] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create modal state
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.stations.list(token);
      setItems(data);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { reload(); }, [reload]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null); setSubmitting(true);
    try {
      await api.stations.create(token, { name: name.trim(), code: code.trim(), address: address.trim() || undefined });
      setName(""); setCode(""); setAddress(""); setOpen(false);
      await reload();
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }

  async function copyId(id: string) {
    await navigator.clipboard.writeText(id);
  }

  if (loading) return <PageSkeleton />;

  if (!canManageStations) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardBody>
            <EmptyState
              title="Supervisors only"
              description="Stations are managed by supervisors. Switch your role on the My Profile page to explore this view."
            />
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Stations</h1>
          <p className="text-slate-600 mt-1">Police stations that own patrols and operations.</p>
        </div>
        <Button onClick={() => setOpen(true)}>+ New Station</Button>
      </div>

      {error && <ErrorBanner message={error} />}

      {items.length === 0 ? (
        <EmptyState
          title="No stations yet"
          description="Create your first station — every patrol and operation belongs to one."
          action={<Button onClick={() => setOpen(true)}>+ New Station</Button>}
        />
      ) : (
        <Card>
          <table className="w-full">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Code</th>
                <th className="px-6 py-3">Address</th>
                <th className="px-6 py-3">Created</th>
                <th className="px-6 py-3">ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4 text-sm font-medium">{s.name}</td>
                  <td className="px-6 py-4"><Badge>{s.code}</Badge></td>
                  <td className="px-6 py-4 text-sm text-slate-600">{s.address ?? "—"}</td>
                  <td className="px-6 py-4 text-sm text-slate-600">{fmtDateTime(s.createdAt)}</td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => copyId(s.id)}
                      className="text-xs font-mono text-slate-500 hover:text-purple-600 hover:bg-purple-50 px-2 py-1 rounded transition"
                      title="Click to copy"
                    >
                      {s.id.slice(0, 8)}… 📋
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create station">
        <form onSubmit={onCreate} className="space-y-4">
          <div>
            <Label htmlFor="name">Name *</Label>
            <Input id="name" placeholder="Shivajinagar Police Station"
              value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="code">Code *</Label>
            <Input id="code" placeholder="SHV-01"
              value={code} onChange={(e) => setCode(e.target.value)} required />
            <p className="text-xs text-slate-500 mt-1">Short unique identifier (e.g. SHV-01, PUN-MGRD).</p>
          </div>
          <div>
            <Label htmlFor="address">Address</Label>
            <Input id="address" placeholder="Shivajinagar, Pune, Maharashtra"
              value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          {formError && <ErrorBanner message={formError} />}
          <div className="flex gap-2 pt-2">
            <Button type="submit" loading={submitting}>Create</Button>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
