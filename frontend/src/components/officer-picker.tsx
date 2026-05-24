"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { UserSummary, Role } from "@/lib/types";
import { useMe } from "@/lib/me-context";
import { Badge, Input, Label } from "./ui";

/**
 * Searchable officer picker. Only Field Officers are selectable —
 * Station Officers and Supervisors plan and supervise, they aren't deployed
 * on patrols themselves.
 */
export function OfficerPicker({
  value,
  onChange,
  excludeIds = [],
  label = "Pick a field officer *",
  allowedRoles = ["FIELD_OFFICER"],
}: {
  value: string;
  onChange: (id: string) => void;
  excludeIds?: string[];
  label?: string;
  allowedRoles?: Role[];
}) {
  const { getToken } = useAuth();
  const token = useCallback(() => getToken(), [getToken]);
  const { me } = useMe();

  const [users, setUsers] = useState<UserSummary[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    api.users.list(token)
      .then(setUsers)
      .catch((e) => setLoadError(e.message ?? "Failed to load officers"))
      .finally(() => setLoading(false));
  }, [token]);

  const exclude = new Set(excludeIds);
  const lower = search.toLowerCase().trim();
  const allowedSet = new Set(allowedRoles);

  // Restrict to allowed roles, then apply search filter
  const eligible = users.filter((u) => allowedSet.has(u.role) && !exclude.has(u.id));
  const visible = eligible.filter((u) =>
    lower === "" ||
    u.fullName?.toLowerCase().includes(lower) ||
    u.email?.toLowerCase().includes(lower) ||
    u.role.toLowerCase().includes(lower)
  );

  // Is the current user eligible to assign themselves?
  const meIsEligible = me && allowedSet.has(me.role) && !exclude.has(me.id);

  return (
    <div>
      <Label>{label}</Label>
      <p className="text-xs text-slate-500 mb-2">
        Only Field Officers can be assigned to duty. Station Officers plan; Supervisors oversee.
      </p>

      {meIsEligible && (
        <button
          type="button"
          onClick={() => onChange(me.id)}
          className={`w-full text-left mb-2 px-3 py-2 rounded-lg border transition ${
            value === me.id
              ? "bg-purple-50 border-purple-400 ring-2 ring-purple-200"
              : "bg-slate-50 border-slate-200 hover:bg-purple-50 hover:border-purple-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">👤 {me.fullName} (You)</div>
              <div className="text-xs text-slate-500">{me.email}</div>
            </div>
            <Badge>{me.role}</Badge>
          </div>
        </button>
      )}

      <Input
        placeholder="Search by name, email, or rank…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-2"
      />

      <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg bg-white">
        {loading ? (
          <div className="p-4 text-sm text-slate-500">Loading officers…</div>
        ) : loadError ? (
          <div className="p-4 text-sm text-red-700">Failed to load officer list. {loadError}</div>
        ) : eligible.length === 0 ? (
          <div className="p-4 text-sm text-slate-500">
            No Field Officers exist yet. New users default to Field Officer role.
          </div>
        ) : visible.length === 0 ? (
          <div className="p-4 text-sm text-slate-500">No officers match &quot;{search}&quot;.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((u) => {
              const selected = value === u.id;
              return (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => onChange(u.id)}
                    className={`w-full text-left px-3 py-2 transition ${
                      selected ? "bg-purple-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium">{u.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {u.email ?? "—"}
                          {u.rank && ` · ${u.rank}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge>{u.role}</Badge>
                        {selected && <span className="text-purple-600 text-sm">✓</span>}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
