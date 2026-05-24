"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { OperationType, Station } from "@/lib/types";
import { Button, Card, CardBody, CardHeader, EmptyState, ErrorBanner, Input, Label, Select, Textarea } from "@/components/ui";
import { clearLocalState, useLocalState } from "@/lib/use-local-state";

const DRAFT = "draft:newOperation";

export default function NewOperationPage() {
  const { getToken } = useAuth();
  const router = useRouter();
  const token = useCallback(() => getToken(), [getToken]);

  const [stations, setStations] = useState<Station[]>([]);
  const [loadingStations, setLoadingStations] = useState(true);

  const [type, setType] = useLocalState<OperationType>(`${DRAFT}:type`, "BANDOBAST");
  const [name, setName] = useLocalState(`${DRAFT}:name`, "Election Duty – Ward 7");
  const [description, setDescription] = useLocalState(`${DRAFT}:desc`, "");
  const [stationId, setStationId] = useLocalState(`${DRAFT}:stationId`, "");
  const [scheduledStart, setScheduledStart] = useLocalState(`${DRAFT}:start`, toLocal(new Date(Date.now() + 60_000 * 60)));
  const [scheduledEnd, setScheduledEnd] = useLocalState(`${DRAFT}:end`, toLocal(new Date(Date.now() + 60_000 * 60 * 8)));
  const [area, setArea] = useLocalState(`${DRAFT}:area`, "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.stations.list(token)
      .then((s) => { setStations(s); if (s.length > 0) setStationId(s[0].id); })
      .catch(() => {})
      .finally(() => setLoadingStations(false));
  }, [token]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setSubmitting(true);
    try {
      const op = await api.operations.create(token, {
        type, name, description: description || undefined, stationId,
        scheduledStart: new Date(scheduledStart).toISOString(),
        scheduledEnd: new Date(scheduledEnd).toISOString(),
        area: area || undefined,
      });
      [`${DRAFT}:type`, `${DRAFT}:name`, `${DRAFT}:desc`, `${DRAFT}:stationId`,
       `${DRAFT}:start`, `${DRAFT}:end`, `${DRAFT}:area`].forEach(clearLocalState);
      router.push(`/operations/${op.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
      setSubmitting(false);
    }
  }

  if (!loadingStations && stations.length === 0) {
    return (
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Create Operation</h1>
        <Card>
          <CardBody>
            <EmptyState
              title="No stations exist yet"
              description="An operation has to belong to a station. Create one first."
              action={<Link href="/stations"><Button>Go to Stations</Button></Link>}
            />
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Create Operation</h1>
      <Card>
        <CardHeader><h2 className="font-semibold">Operation details</h2></CardHeader>
        <CardBody>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <Label htmlFor="type">Type *</Label>
              <Select id="type" value={type} onChange={(e) => setType(e.target.value as OperationType)}>
                <option value="BANDOBAST">BANDOBAST — Large planned deployment</option>
                <option value="NAKABANDI">NAKABANDI — Roadblock / checkpost</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="name">Name *</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief objective of the operation." />
            </div>

            <div>
              <Label htmlFor="stationId">Station *</Label>
              <Select id="stationId" value={stationId} onChange={(e) => setStationId(e.target.value)} required>
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                ))}
              </Select>
              <p className="text-xs text-slate-500 mt-1">
                Need a different one? <Link href="/stations" className="text-purple-600 hover:underline">Manage stations →</Link>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="start">Scheduled start *</Label>
                <Input id="start" type="datetime-local"
                  value={scheduledStart} onChange={(e) => setScheduledStart(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="end">Scheduled end *</Label>
                <Input id="end" type="datetime-local"
                  value={scheduledEnd} onChange={(e) => setScheduledEnd(e.target.value)} required />
              </div>
            </div>

            <div>
              <Label htmlFor="area">Area</Label>
              <Input id="area" value={area} onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. PMC area, NH4 stretch" />
            </div>

            {error && <ErrorBanner message={error} />}

            <div className="flex gap-2 pt-2">
              <Button type="submit" loading={submitting}>Create Operation</Button>
              <Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}

function toLocal(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
