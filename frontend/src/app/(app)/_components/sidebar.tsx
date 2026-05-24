"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMe } from "@/lib/me-context";

type NavItem = {
  href: string;
  label: string;
  icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactElement;
  visible: (role: string | undefined) => boolean;
};

const NAV: NavItem[] = [
  { href: "/dashboard",  label: "Dashboard",     icon: HomeIcon,      visible: () => true },
  { href: "/stations",   label: "Stations",      icon: BuildingIcon,  visible: (r) => r === "SUPERVISOR" },
  { href: "/patrols",    label: "Patrols",       icon: ShieldIcon,    visible: () => true },
  { href: "/operations", label: "Operations",    icon: CrosshairIcon, visible: () => true },
  // Live Monitor is a supervision tool — field officers don't need it
  { href: "/monitor",    label: "Live Monitor",  icon: MapIcon,       visible: (r) => r === "STATION_OFFICER" || r === "SUPERVISOR" },
  { href: "/me",         label: "My Profile",    icon: UserIcon,      visible: () => true },
];

export function Sidebar() {
  const pathname = usePathname();
  const { me } = useMe();

  const visibleNav = NAV.filter((n) => n.visible(me?.role));

  return (
    <aside className="hidden md:flex md:w-64 lg:w-72 bg-white border-r border-slate-200 flex-col sticky top-0 h-screen">
      <div className="h-16 flex items-center px-6 border-b border-slate-200">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-purple-600 text-white font-bold">C</span>
          <span className="text-xl font-bold text-slate-900">CopMap</span>
        </Link>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                active
                  ? "bg-purple-50 text-purple-700"
                  : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? "text-purple-600" : "text-slate-400"}`} />
              {item.label}
              {active && <span className="ml-auto w-1.5 h-1.5 bg-purple-600 rounded-full" />}
            </Link>
          );
        })}
      </nav>
      <div className="px-6 py-4 border-t border-slate-200">
        <div className="text-xs text-slate-500">{me?.role.replace("_", " ") ?? "Police Operations"}</div>
        <div className="text-xs text-slate-400 mt-0.5">v1.0 · Screening build</div>
      </div>
    </aside>
  );
}

function HomeIcon(props: React.SVGProps<SVGSVGElement>) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5L12 2l9 7.5V21a1 1 0 01-1 1h-5v-7h-6v7H4a1 1 0 01-1-1V9.5z"/></svg>; }
function ShieldIcon(props: React.SVGProps<SVGSVGElement>) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>; }
function CrosshairIcon(props: React.SVGProps<SVGSVGElement>) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="22" y1="12" x2="18" y2="12"/><line x1="6" y1="12" x2="2" y2="12"/><line x1="12" y1="6" x2="12" y2="2"/><line x1="12" y1="22" x2="12" y2="18"/></svg>; }
function MapIcon(props: React.SVGProps<SVGSVGElement>) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>; }
function UserIcon(props: React.SVGProps<SVGSVGElement>) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>; }
function BuildingIcon(props: React.SVGProps<SVGSVGElement>) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-7h6v7"/><path d="M9 11h.01M15 11h.01M9 7h.01M15 7h.01"/></svg>; }
