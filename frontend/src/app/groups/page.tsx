"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

type Group = {
  id: number;
  name: string;
  is_leader: boolean;
  is_member: boolean;
  member_count: number;
};
type Row = { id: number; topic: string; session_time: string; my_confirmed: boolean };

const PAGE_SIZE = 9;
const colors = ["bg-emerald-500", "bg-pink-500", "bg-indigo-500", "bg-cyan-500", "bg-amber-500", "bg-violet-500"];
const gradeColors: Record<string, string> = {
  A: "bg-emerald-500/20 text-emerald-300",
  B: "bg-blue-500/20 text-blue-300",
  C: "bg-amber-500/20 text-amber-300",
  D: "bg-red-500/20 text-red-300",
  "-": "bg-slate-800 text-slate-400",
};

function letter(done: number, total: number) {
  if (total === 0) return "-";
  const pct = (done / total) * 100;
  return pct >= 90 ? "A" : pct >= 75 ? "B" : pct >= 60 ? "C" : "D";
}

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
  const [sess, setSess] = useState<Record<number, Row[]>>({});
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
      const list: Group[] = d.results ?? [];
      setGroups(list);
      setCount(d.count ?? 0);
      const entries = await Promise.all(
        list
          .filter((g) => g.is_member || g.is_leader)
          .map(async (g) => {
            const s = await api("/groups/" + g.id + "/sessions/");
            const rows: Row[] = Array.isArray(s) ? s : s?.results ?? [];
            return [g.id, rows] as [number, Row[]];
          })
      );
      setSess(Object.fromEntries(entries) as Record<number, Row[]>);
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

  async function participate(s: Row) {
    setBusy(s.id);
    setActionError("");
    try {
      await api("/sessions/" + s.id + "/attendance/", { method: s.my_confirmed ? "DELETE" : "POST" });
      await load(page);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not save");
    }
    setBusy(null);
  }

  const now = Date.now();
  const pastOf = (id: number) => (sess[id] ?? []).filter((r) => Date.parse(r.session_time) < now);
  const nextOf = (id: number) =>
    (sess[id] ?? [])
      .filter((r) => Date.parse(r.session_time) >= now)
      .sort((a, b) => Date.parse(a.session_time) - Date.parse(b.session_time))[0];
  const allPast = groups.flatMap((g) => pastOf(g.id));
  const allDone = allPast.filter((r) => r.my_confirmed).length;
  const overall = letter(allDone, allPast.length);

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
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-[#050b1c] px-4 py-2">
              <span className={"rounded-md px-2 py-1 text-lg font-bold " + gradeColors[overall]}>{overall}</span>
              <div className="text-xs text-slate-400">
                <div className="font-medium text-slate-200">Overall grade</div>
                <div>{allDone}/{allPast.length} past sessions attended</div>
              </div>
            </div>
            {me.role === "leader" && (
              <a href="/leader" className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-medium hover:bg-blue-600">+ Create group</a>
            )}
          </div>
        </div>

        {actionError && <p className="mb-4 text-red-400">{actionError}</p>}
        {!loaded && <p>Loading groups...</p>}
        {error && <p className="text-red-400">{error}</p>}
        {loaded && !error && groups.length === 0 && <p className="text-slate-400">No groups yet.</p>}

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => {
            const joined = g.is_member || g.is_leader;
            const past = pastOf(g.id);
            const done = past.filter((r) => r.my_confirmed).length;
            const grade = letter(done, past.length);
            const next = nextOf(g.id);
            return (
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

                {joined ? (
                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-sm text-slate-400">Grade</span>
                      <span className={"rounded-md px-2 py-0.5 text-sm font-bold " + gradeColors[grade]}>{grade}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800">
                      <div className="h-2 rounded-full bg-emerald-500" style={{ width: (past.length ? (done / past.length) * 100 : 0) + "%" }} />
                    </div>
                    <div className="mt-1 text-xs text-slate-400">{done}/{past.length} past sessions attended</div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-slate-400">Join this group to see its sessions and your grade.</p>
                )}

                <p className="mt-3 min-h-[2.5rem] text-sm text-slate-300">
                  {joined ? (next ? "Next: " + next.topic + " · " + fmt(next.session_time) : "No upcoming session yet.") : ""}
                </p>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-slate-400">Members:</span>
                  <span className="font-semibold">{g.member_count}</span>
                </div>

                <div className="mt-auto flex gap-2 pt-5">
                  {g.is_member ? (
                    <>
                      {next && (
                        <button
                          onClick={() => participate(next)}
                          disabled={busy === next.id}
                          className={"flex-1 rounded-lg py-2 text-sm font-medium disabled:opacity-50 " + (next.my_confirmed ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-500 hover:bg-blue-600")}
                        >
                          {busy === next.id ? "Saving..." : next.my_confirmed ? "Participating" : "Participate"}
                        </button>
                      )}
                      <a href={"/groups/" + g.id} className="flex-1 rounded-lg bg-slate-700 py-2 text-center text-sm font-medium hover:bg-slate-600">Open group</a>
                    </>
                  ) : g.is_leader ? (
                    <a href={"/groups/" + g.id} className="flex-1 rounded-lg bg-slate-700 py-2 text-center text-sm font-medium hover:bg-slate-600">Open group</a>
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
            );
          })}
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
