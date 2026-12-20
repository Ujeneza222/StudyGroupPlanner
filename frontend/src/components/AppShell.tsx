"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

export function Icon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  const paths: Record<string, ReactNode> = {
    home: <path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />,
    search: (<><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>),
    calendar: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
    users: (<><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M17 14a4 4 0 0 1 4 4v2" /></>),
    chart: <path d="M18 20V10M12 20V4M6 20v-6" />,
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    check: <path d="M5 13l4 4L19 7" />,
    star: <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />,
  };
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function StatCard({ label, value, caption, icon }: { label: string; value: string | number; caption: string; icon: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0f1115] p-6 shadow-sm">
      <div className="flex items-start justify-between">
        <span className="text-slate-400">{label}</span>
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2a2415] text-[#d9a441]">
          <Icon name={icon} />
        </span>
      </div>
      <div className="mt-4 text-4xl font-bold">{value}</div>
      <div className="mt-4 text-sm text-slate-400">{caption}</div>
    </div>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0f1115] p-6 shadow-sm">
      <h2 className="mb-5 text-xl">{title}</h2>
      {children}
    </section>
  );
}

export default function AppShell({ active, title, children }: { active: string; title: string; children: ReactNode }) {
  const [me, setMe] = useState({ email: "", role: "" });
  useEffect(() => {
    api("/me/").then((m) => setMe({ email: m.email, role: m.role })).catch(() => {});
  }, []);
  const name = me.email ? me.email.split("@")[0].replace(/^./, (c) => c.toUpperCase()) : "Account";
  const items = [
    { key: "home", href: "/my-groups", label: "Dashboard", icon: "home" },
    { key: "groups", href: "/groups", label: "Find groups", icon: "search" },
    { key: "sessions", href: "/sessions", label: "Sessions", icon: "calendar" },
    { key: "members", href: "/members", label: "Members", icon: "users" },
    { key: "attendance", href: "/analytics", label: "Attendance", icon: "chart" },
    ...(me.role === "leader" ? [{ key: "leader", href: "/leader", label: "Leader", icon: "shield" }] : []),
  ];
  return (
    <div className="min-h-screen bg-black text-slate-100 md:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-[#05070d] px-5 py-8 text-white md:flex">
        <div className="mb-10 flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#d9a441] text-black">
            <Icon name="star" className="h-6 w-6" />
          </span>
          <div>
            <div className="text-lg font-bold leading-tight">Study Group Planner</div>
            <div className="text-[11px] uppercase tracking-wide text-slate-400">Study portal</div>
          </div>
        </div>
        <div className="mb-3 px-2 text-xs uppercase tracking-[0.2em] text-slate-400">Workspace</div>
        {items.map((l) => (
          <a
            key={l.key}
            href={l.href}
            className={"mb-1 flex items-center gap-3 rounded-xl px-4 py-3 " + (l.key === active ? "bg-[#1c2230] font-medium" : "text-slate-200 hover:bg-white/10")}
          >
            <Icon name={l.icon} className="h-4 w-4" /> {l.label}
          </a>
        ))}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-slate-800 bg-[#0b0d11] px-6 py-5 md:px-10">
          <h1 className="text-lg font-semibold">{title}</h1>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2a2415] font-semibold text-[#d9a441]">
              {name.charAt(0)}
            </span>
            <span className="hidden text-slate-300 sm:inline">{name}</span>
            <a href="/logout" className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">Sign out</a>
          </div>
        </header>
        <nav className="flex gap-4 overflow-x-auto border-b border-slate-800 bg-[#0b0d11] px-6 py-3 text-sm md:hidden">
          {items.map((l) => (
            <a key={l.key} href={l.href} className={l.key === active ? "font-semibold underline" : "text-slate-400"}>{l.label}</a>
          ))}
        </nav>
        <main className="p-6 md:p-10">{children}</main>
      </div>
    </div>
  );
}
