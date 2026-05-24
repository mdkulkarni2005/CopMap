"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Role } from "@/lib/types";
import { Button, ErrorBanner } from "@/components/ui";

interface RoleCard {
  role: Role;
  title: string;
  emoji: string;
  tagline: string;
  bullets: string[];
  accent: string;
}

const CARDS: RoleCard[] = [
  {
    role: "FIELD_OFFICER",
    emoji: "🛡️",
    title: "Field Officer",
    tagline: "Boots-on-the-ground beat officer",
    bullets: [
      "Receive patrol & operation assignments",
      "Push your live location while on duty",
      "View patrols and operations you're part of",
    ],
    accent: "from-blue-500 to-blue-700",
  },
  {
    role: "STATION_OFFICER",
    emoji: "📋",
    title: "Station Officer",
    tagline: "Station-in-charge — plans the duty",
    bullets: [
      "Create patrols, Bandobast, Nakabandi",
      "Assign officers and define checkpoints",
      "Start, complete, cancel operations",
      "Generate plan & report PDFs",
    ],
    accent: "from-purple-500 to-purple-700",
  },
  {
    role: "SUPERVISOR",
    emoji: "🎖️",
    title: "Supervisor",
    tagline: "Senior officer overseeing operations",
    bullets: [
      "Everything a Station Officer can do",
      "View live monitor across all operations",
      "Read every audit trail in the system",
      "(Future) promote / demote officers",
    ],
    accent: "from-orange-500 to-red-600",
  },
];

export default function OnboardingPage() {
  const { getToken } = useAuth();
  const router = useRouter();
  const token = useCallback(() => getToken(), [getToken]);

  const [name, setName] = useState<string>("");
  const [selected, setSelected] = useState<Role | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.me(token).then((m) => { setName(m.fullName); }).catch(() => {});
  }, [token]);

  async function confirm() {
    if (!selected) return;
    setSubmitting(true); setError(null);
    try {
      await api.updateMyRole(token, selected);
      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-purple-50 flex items-center justify-center p-6">
      <div className="max-w-5xl w-full">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-slate-900">Welcome to CopMap{name && `, ${name.split(" ")[0]}`}</h1>
          <p className="text-slate-600 mt-3 text-lg">
            Pick the role that matches your duty. You can change this later from your profile.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {CARDS.map((card) => {
            const isSelected = selected === card.role;
            return (
              <button
                key={card.role}
                type="button"
                onClick={() => setSelected(card.role)}
                className={`text-left bg-white rounded-2xl border-2 transition shadow-sm hover:shadow-md ${
                  isSelected ? "border-purple-500 ring-4 ring-purple-100" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className={`h-24 rounded-t-2xl bg-gradient-to-br ${card.accent} flex items-center justify-center text-5xl`}>
                  {card.emoji}
                </div>
                <div className="p-6">
                  <div className="flex items-start justify-between mb-2">
                    <h2 className="text-xl font-bold text-slate-900">{card.title}</h2>
                    {isSelected && (
                      <span className="inline-flex w-6 h-6 rounded-full bg-purple-600 text-white items-center justify-center text-xs">✓</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-500 mb-4">{card.tagline}</p>
                  <ul className="space-y-2 text-sm text-slate-700">
                    {card.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <span className="text-purple-600 mt-0.5">•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </button>
            );
          })}
        </div>

        {error && <div className="mt-6"><ErrorBanner message={error} /></div>}

        <div className="mt-10 flex items-center justify-center gap-3">
          <Button onClick={confirm} disabled={!selected || submitting} loading={submitting}>
            {selected ? `Continue as ${CARDS.find((c) => c.role === selected)!.title}` : "Pick a role to continue"}
          </Button>
        </div>
      </div>
    </div>
  );
}
