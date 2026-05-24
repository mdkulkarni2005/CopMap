"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Station } from "@/lib/types";
import { Button, Card, CardBody, CardHeader, EmptyState, ErrorBanner, Input, Label, Select, Textarea } from "@/components/ui";
import { clearLocalState, useLocalState } from "@/lib/use-local-state";

const DRAFT_KEY = "draft:newPatrol";

export default function NewPatrolPage() {
  const { getToken } = useAuth();
  const router = useRouter();
  const token = useCallback(() => getToken(), [getToken]);

  const [stations, setStations] = useState<Station[]>([]);
  const [loadingStations, setLoadingStations] = useState(true);

  // Form fields persist in localStorage so navigating away doesn't lose work
  const [name, setName] = useLocalState(`${DRAFT_KEY}:name`, "Night Patrol – Sector 4");
  const [stationId, setStationId] = useLocalState(`${DRAFT_KEY}:stationId`, "");
  const [scheduledStart, setScheduledStart] = useLocalState(`${DRAFT_KEY}:start`, toLocal(new Date(Date.now() + 60_000 * 30)));
  const [scheduledEnd, setScheduledEnd] = useLocalState(`${DRAFT_KEY}:end`, toLocal(new Date(Date.now() + 60_000 * 60 * 6)));
  const [notes, setNotes] = useLocalState(`${DRAFT_KEY}:notes`, "");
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
      const patrol = await api.patrols.create(token, {
        name, stationId,
        scheduledStart: new Date(scheduledStart).toISOString(),
        scheduledEnd: new Date(scheduledEnd).toISOString(),
        notes: notes || undefined,
      });
      // Clear the draft once the patrol is safely created
      [`${DRAFT_KEY}:name`, `${DRAFT_KEY}:stationId`, `${DRAFT_KEY}:start`, `${DRAFT_KEY}:end`, `${DRAFT_KEY}:notes`]
        .forEach(clearLocalState);
      router.push(`/patrols/${patrol.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
      setSubmitting(false);
    }
  }

  if (!loadingStations && stations.length === 0) {
    return (
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Create Patrol</h1>
        <Card>
          <CardBody>
            <EmptyState
              title="No stations exist yet"
              description="A patrol has to belong to a station. Create one first."
              action={<Link href="/stations"><Button>Go to Stations</Button></Link>}
            />
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Create Patrol</h1>

      <Card>
        <CardHeader><h2 className="font-semibold">Patrol details</h2></CardHeader>
        <CardBody>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <Label htmlFor="name">Patrol name *</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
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
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
                placeholder="Route, special instructions, etc." />
            </div>

            {error && <ErrorBanner message={error} />}

            <div className="flex gap-2 pt-2">
              <Button type="submit" loading={submitting}>Create Patrol</Button>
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
