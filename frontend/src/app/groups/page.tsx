"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

type Group = {
  id: number;
  name: string;
  is_leader: boolean;
  is_member: boolean;
  member_count: number;
  next_topic: string | null;
  next_time: string | null;
};

const PAGE_SIZE = 9;
const colors = ["bg-emerald-500", "bg-pink-500", "bg-indigo-500", "bg-cyan-500", "bg-amber-500", "bg-violet-500"];

function Icon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    grid: (<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>),
    search: (<><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>),
    calendar: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
    chart: <path d="M18 20V10M12 20V4M6 20v-6" />,
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    out: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  };
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function GroupsPage() {
  const [me, setMe] = useState({ email: "", role: "" });
  const [groups, setGroups] = useState<Group[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  async function load(p: number) {
    try {
      const [m, d] = await Promise.all([api("/me/"), api("/groups/?page=" + p + "&page_size=" + PAGE_SIZE)]);
      setMe({ email: m.email, role: m.role });
      setGroups(d.results ?? []);
      setCount(d.count ?? 0);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
    setLoaded(true);
  }

  useEffect(() => {
    load(page);
  }, [page]);

  async function join(id: number) {
    setBusy(id);
    setActionError("");
    try {
      await api("/groups/" + id + "/join/", { method: "POST" });
      await load(page);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not join");
    }
    setBusy(null);
  }

  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const nav = [
    { href: "/my-groups", label: "Dashboard", icon: "grid" },
    { href: "/groups", label: "Find groups", icon: "search" },
    { href: "/sessions", label: "My sessions", icon: "calendar" },
    { href: "/analytics", label: "Attendance", icon: "chart" },
    ...(me.role === "leader" ? [{ href: "/leader", label: "Leader page", icon: "shield" }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#0b1220] text-slate-100 md:flex">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-800 bg-[#070d1a] p-4 md:flex">
        <div className="mb-6 border-b border-slate-800 pb-4">
          <div className="text-lg font-bold text-indigo-400">Study Group Planner</div>
          <div className="text-xs text-slate-400">Study platform</div>
        </div>
        <div className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Overview</div>
        {nav.map((l) => (
          <a
            key={l.href}
            href={l.href}
            className={"mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm " + (l.href === "/groups" ? "bg-slate-800 font-medium" : "text-slate-300 hover:bg-slate-800/60")}
          >
            <Icon name={l.icon} /> {l.label}
          </a>
        ))}
        <a href="/logout" className="mt-auto flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800/60">
          <Icon name="out" /> Log out
        </a>
      </aside>

      <main className="flex-1 p-5 sm:p-8">
        <div className="mb-5 flex flex-wrap gap-4 text-sm md:hidden">
          {nav.map((l) => (<a key={l.href} href={l.href} className="underline">{l.label}</a>))}
          <a href="/logout" className="underline">Log out</a>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Find study groups</h1>
            <p className="text-sm text-slate-400">{count} {count === 1 ? "group" : "groups"} available</p>
          </div>
          {me.role === "leader" && (
            <a href="/leader" className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-medium hover:bg-blue-600">+ Create group</a>
          )}
        </div>

        {actionError && <p className="mb-4 text-red-400">{actionError}</p>}
        {!loaded && <p>Loading groups...</p>}
        {error && <p className="text-red-400">{error}</p>}
        {loaded && !error && groups.length === 0 && <p className="text-slate-400">No groups yet.</p>}

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => (
            <div key={g.id} className="flex flex-col rounded-xl border border-slate-700 bg-[#050b1c] p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-semibold text-white " + colors[g.id % colors.length]}>
                    {g.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="truncate text-lg font-semibold">{g.name}</span>
                </div>
                <span className="shrink-0 rounded-md bg-slate-800 px-2 py-1 text-xs font-medium">
                  {g.is_leader ? "Leader" : g.is_member ? "Joined" : "Open"}
                </span>
              </div>
              <p className="mt-4 min-h-[3rem] text-sm text-slate-400">
                {g.next_time ? "Next: " + g.next_topic + " · " + fmt(g.next_time) : "No upcoming session yet. Join to see this group's sessions."}
              </p>
              <div className="mt-3 flex justify-between text-sm">
                <span className="text-slate-400">Members:</span>
                <span className="font-semibold">{g.member_count}</span>
              </div>
              <div className="mt-auto pt-5">
                {g.is_member ? (
                  <a href={"/groups/" + g.id} className="block rounded-lg bg-slate-700 py-2 text-center text-sm font-medium hover:bg-slate-600">Open group</a>
                ) : (
                  <button
                    onClick={() => join(g.id)}
                    disabled={busy === g.id}
                    className="w-full rounded-lg bg-blue-500 py-2 text-sm font-medium hover:bg-blue-600 disabled:opacity-50"
                  >
                    {busy === g.id ? "Joining..." : "Join group"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {pages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-4 text-sm">
            <button onClick={() => setPage(page - 1)} disabled={page <= 1} className="rounded-lg border border-slate-600 px-4 py-2 disabled:opacity-40">Previous</button>
            <span>Page {page} of {pages}</span>
            <button onClick={() => setPage(page + 1)} disabled={page >= pages} className="rounded-lg border border-slate-600 px-4 py-2 disabled:opacity-40">Next</button>
          </div>
        )}
      </main>
    </div>
  );
}
