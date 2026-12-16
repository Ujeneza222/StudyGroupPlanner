"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

type Group = {
  id: number;
  name: string;
  is_leader: boolean;
  is_member: boolean;
  member_count: number;
  next_time: string | null;
};
type Row = { id: number; group_id: number; topic: string; session_time: string; confirmed_count: number; my_confirmed: boolean };
type Item = Row & { group_name: string };

function Icon({ name, className = "h-6 w-6" }: { name: string; className?: string }) {
  const paths: Record<string, ReactNode> = {
    search: (<><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>),
    calendar: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
    chart: <path d="M18 20V10M12 20V4M6 20v-6" />,
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    clock: (<><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>),
    out: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  };
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((new Date(iso).setHours(0, 0, 0, 0) - today.getTime()) / 86400000);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (diff === 0) return "Today, " + time;
  if (diff === 1) return "Tomorrow, " + time;
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) + ", " + time;
}

const box = "rounded-xl border border-slate-200 bg-white shadow-sm";
const outline = "rounded-lg border border-blue-600 px-3 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50";
const solid = "rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700";

export default function Dashboard() {
  const [me, setMe] = useState({ email: "", role: "" });
  const [groups, setGroups] = useState<Group[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);

  async function load() {
    try {
      const [m, g] = await Promise.all([api("/me/"), api("/groups/?page_size=50")]);
      setMe({ email: m.email, role: m.role });
      const mine: Group[] = (g.results ?? []).filter((x: Group) => x.is_member);
      setGroups(mine);
      const lists = await Promise.all(
        mine.map(async (grp) => {
          const s = await api("/groups/" + grp.id + "/sessions/");
          const rows: Row[] = Array.isArray(s) ? s : s?.results ?? [];
          return rows.map((r) => ({ ...r, group_name: grp.name }));
        })
      );
      setItems(lists.flat());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function rsvp(s: Item) {
    setBusy(s.id);
    setActionError("");
    try {
      await api("/sessions/" + s.id + "/attendance/", { method: s.my_confirmed ? "DELETE" : "POST" });
      await load();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not save");
    }
    setBusy(null);
  }

  const upcoming = items
    .filter((s) => Date.parse(s.session_time) >= Date.now())
    .sort((a, b) => Date.parse(a.session_time) - Date.parse(b.session_time));
  const next = upcoming[0];
  const confirmed = upcoming.filter((s) => s.my_confirmed).length;
  const members = groups.reduce((n, g) => n + g.member_count, 0);
  const isLeader = me.role === "leader";
  const name = me.email.split("@")[0];
  const nav = [
    { href: "/my-groups", label: "Dashboard" },
    { href: "/groups", label: "Find Groups" },
    { href: "/sessions", label: "Sessions" },
    { href: "/members", label: "Members" },
    { href: "/analytics", label: "Attendance" },
    ...(isLeader ? [{ href: "/leader", label: "Leader" }] : []),
  ];
  const tiles = [
    { href: "/groups", label: "Find Groups", icon: "search", color: "text-green-600" },
    { href: "/sessions", label: "My Sessions", icon: "calendar", color: "text-blue-600" },
    { href: "/analytics", label: "Attendance", icon: "chart", color: "text-orange-600" },
    isLeader
      ? { href: "/leader", label: "Leader Page", icon: "shield", color: "text-purple-600" }
      : { href: "/logout", label: "Log out", icon: "out", color: "text-slate-600" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <a href="/my-groups" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">SG</span>
            Study Group Planner
          </a>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            {nav.map((l) => (
              <a key={l.href} href={l.href} className={l.href === "/my-groups" ? "font-semibold text-blue-600" : "text-slate-600 hover:text-slate-900"}>{l.label}</a>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700">{name.charAt(0).toUpperCase()}</span>
            <span>{name}</span>
            <a href="/logout" className={outline}>Logout</a>
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        {loading && <p>Loading your dashboard...</p>}
        {error && <p className="text-red-600">{error}</p>}
        {!loading && !error && (
          <>
            <h1 className="text-3xl font-bold">Welcome back, {name}!</h1>
            <p className="mb-5 mt-1 text-sm text-slate-500">Here is what is happening with your study groups.</p>
            {actionError && <p className="mb-3 text-red-600">{actionError}</p>}

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700">
              <span className="flex items-center gap-2">
                <Icon name="clock" className="h-4 w-4" />
                {next ? "Next session: " + next.topic + " · " + next.group_name + " · " + dayLabel(next.session_time) : "No upcoming sessions yet. Join a group to see its sessions."}
              </span>
              {next ? (
                <button disabled={busy === next.id} onClick={() => rsvp(next)} className={solid + " disabled:opacity-50"}>
                  {next.my_confirmed ? "Going (cancel)" : "Confirm"}
                </button>
              ) : (
                <a href="/groups" className={solid}>Find Groups</a>
              )}
            </div>

            <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { v: groups.length, l: "Active Groups", c: "text-blue-600" },
                { v: upcoming.length, l: "Upcoming Sessions", c: "text-green-600" },
                { v: members, l: "Total Members", c: "text-purple-600" },
                { v: upcoming.length ? Math.round((confirmed / upcoming.length) * 100) + "%" : "-", l: "Sessions Confirmed", c: "text-orange-600" },
              ].map((s) => (
                <div key={s.l} className={box + " p-4 text-center"}>
                  <div className={"text-2xl font-bold " + s.c}>{s.v}</div>
                  <div className="text-xs text-slate-500">{s.l}</div>
                </div>
              ))}
            </div>

            <div className="mb-6 grid gap-5 lg:grid-cols-2">
              <section className={box + " p-5"}>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-semibold">My Study Groups</h2>
                  <a href="/groups" className={solid}>View All</a>
                </div>
                {groups.length === 0 && <p className="text-sm text-slate-500">You have not joined a group yet.</p>}
                {groups.map((g) => (
                  <div key={g.id} className="mb-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <div>
                      <div className="text-sm font-medium">{g.name}{g.is_leader ? " (leader)" : ""}</div>
                      <div className="text-xs text-slate-500">
                        {g.member_count} members · {g.next_time ? dayLabel(g.next_time) : "No upcoming session"}
                      </div>
                    </div>
                    <a href={"/groups/" + g.id} className={outline}>Open</a>
                  </div>
                ))}
              </section>

              <section className={box + " p-5"}>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-semibold">Upcoming Sessions</h2>
                  <a href={isLeader ? "/leader" : "/sessions"} className={solid}>{isLeader ? "Schedule New" : "View All"}</a>
                </div>
                {upcoming.length === 0 && <p className="text-sm text-slate-500">Nothing scheduled.</p>}
                {upcoming.slice(0, 4).map((s) => (
                  <div key={s.id} className="mb-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <div>
                      <div className="text-sm font-medium">{s.topic}</div>
                      <div className="text-xs text-slate-500">{dayLabel(s.session_time)}</div>
                      <div className="text-xs text-slate-400">{s.group_name}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button disabled={busy === s.id} onClick={() => rsvp(s)} className={outline + " disabled:opacity-50"}>
                        {s.my_confirmed ? "Going" : "Confirm"}
                      </button>
                      <span className={"h-2.5 w-2.5 rounded-full " + (s.my_confirmed ? "bg-green-500" : "bg-slate-300")} />
                    </div>
                  </div>
                ))}
              </section>
            </div>

            <section className={box + " p-5"}>
              <h2 className="mb-4 font-semibold">Quick Actions</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {tiles.map((t) => (
                  <a key={t.label} href={t.href} className="flex flex-col items-center gap-2 rounded-lg border border-blue-600 py-4 text-xs font-medium text-blue-700 hover:bg-blue-50">
                    <Icon name={t.icon} className={"h-6 w-6 " + t.color} />
                    {t.label}
                  </a>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

