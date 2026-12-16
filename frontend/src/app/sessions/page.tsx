"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

type Group = { id: number; name: string; is_leader: boolean; is_member: boolean; member_count: number };
type Row = { id: number; group_id: number; topic: string; session_time: string; confirmed_count: number; my_confirmed: boolean };
type Mode = "all" | "joined" | "available";

const tones = [
  { bg: "bg-sky-50", text: "text-sky-600", btn: "bg-sky-600" },
  { bg: "bg-teal-50", text: "text-teal-700", btn: "bg-teal-600" },
  { bg: "bg-orange-50", text: "text-orange-600", btn: "bg-orange-600" },
  { bg: "bg-purple-50", text: "text-purple-700", btn: "bg-purple-700" },
];

function Icon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  const paths: Record<string, ReactNode> = {
    userCheck: (<><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 6-6h2M16 17l2 2 4-4" /></>),
    user: (<><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" /></>),
    grid: (<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>),
    users: (<><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M17 14a4 4 0 0 1 4 4v2" /></>),
    calendar: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
    chart: <path d="M18 20V10M12 20V4M6 20v-6" />,
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    out: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
    doc: (<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>),
    check: <path d="M5 13l4 4L19 7" />,
  };
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

export default function SessionsPage() {
  const [me, setMe] = useState({ email: "", role: "" });
  const [groups, setGroups] = useState<Group[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("all");
  const [offset, setOffset] = useState(0);

  async function load() {
    try {
      const [m, g] = await Promise.all([api("/me/"), api("/groups/?page_size=50")]);
      setMe({ email: m.email, role: m.role });
      const mine: Group[] = (g.results ?? []).filter((x: Group) => x.is_member || x.is_leader);
      setGroups(mine);
      const lists = await Promise.all(
        mine.map(async (grp) => {
          const s = await api("/groups/" + grp.id + "/sessions/");
          return (Array.isArray(s) ? s : s?.results ?? []) as Row[];
        })
      );
      setRows(lists.flat());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function toggle(s: Row) {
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

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset * 7 + i);
    return d;
  });
  const range = days[0].toLocaleDateString(undefined, { day: "numeric", month: "short" }) + " to " + days[6].toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const shown = rows.filter((r) => (mode === "all" ? true : mode === "joined" ? r.my_confirmed : !r.my_confirmed));
  const cell = (gid: number, d: Date) =>
    shown
      .filter((r) => r.group_id === gid && new Date(r.session_time).toDateString() === d.toDateString())
      .sort((a, b) => Date.parse(a.session_time) - Date.parse(b.session_time));

  const side = [
    { href: "/my-groups", label: "Dashboard", icon: "grid" },
    { href: "/groups", label: "Groups", icon: "users" },
    { href: "/sessions", label: "Sessions", icon: "calendar" },
    { href: "/members", label: "Members", icon: "users" },
    { href: "/analytics", label: "Attendance", icon: "chart" },
    ...(me.role === "leader" ? [{ href: "/leader", label: "Leader", icon: "shield" }] : []),
  ];
  const tabs: { key: Mode; label: string; icon: string }[] = [
    { key: "all", label: "Calendar", icon: "calendar" },
    { key: "joined", label: "Joined sessions", icon: "userCheck" },
    { key: "available", label: "Available sessions", icon: "user" },
  ];
  const cols = { gridTemplateColumns: "repeat(" + Math.max(1, groups.length) + ", minmax(210px, 1fr))" };

  return (
    <div className="min-h-screen bg-white text-slate-900 md:flex">
      <aside className="hidden w-20 shrink-0 flex-col items-center gap-5 bg-[#3d4f5f] py-5 text-white md:flex">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-300 text-lg font-semibold text-slate-700">
          {me.email.charAt(0).toUpperCase() || "?"}
        </div>
        {side.map((l) => (
          <a key={l.href} href={l.href} className={"flex flex-col items-center gap-1 text-[11px] " + (l.href === "/sessions" ? "text-white" : "text-slate-300 hover:text-white")}>
            <Icon name={l.icon} className="h-6 w-6" />
            {l.label}
          </a>
        ))}
        <a href="/logout" className="mt-auto flex flex-col items-center gap-1 text-[11px] text-slate-300 hover:text-white">
          <Icon name="out" className="h-6 w-6" />
          Log out
        </a>
      </aside>

      <main className="min-w-0 flex-1 p-5 sm:p-8">
        <div className="mb-4 flex flex-wrap gap-4 text-sm md:hidden">
          {side.map((l) => (<a key={l.href} href={l.href} className="underline">{l.label}</a>))}
          <a href="/logout" className="underline">Log out</a>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <h1 className="text-3xl font-bold text-blue-500">Study Group Planner</h1>
          <div className="flex flex-wrap gap-5 text-sm">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setMode(t.key)}
                className={"flex items-center gap-2 border-b-2 pb-1 " + (mode === t.key ? "border-blue-500 font-semibold" : "border-transparent text-slate-600")}
              >
                <Icon name={t.icon} className="h-5 w-5" />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-5 flex flex-wrap items-center gap-3 text-sm">
          <button onClick={() => setOffset(offset - 1)} className="rounded-lg border border-slate-300 px-3 py-1 hover:bg-slate-50">Previous week</button>
          <button onClick={() => setOffset(0)} className="rounded-lg border border-slate-300 px-3 py-1 hover:bg-slate-50">This week</button>
          <button onClick={() => setOffset(offset + 1)} className="rounded-lg border border-slate-300 px-3 py-1 hover:bg-slate-50">Next week</button>
          <span className="text-slate-500">{range}</span>
        </div>

        {actionError && <p className="mb-3 text-red-600">{actionError}</p>}
        {loading && <p>Loading sessions...</p>}
        {error && <p className="text-red-600">{error}</p>}
        {!loading && !error && groups.length === 0 && (
          <p>You have not joined a group yet. <a href="/groups" className="underline">Find groups</a></p>
        )}

        {!loading && !error && groups.length > 0 && (
          <div className="overflow-x-auto pb-4">
            <div className="grid gap-4" style={cols}>
              {groups.map((g, i) => {
                const t = tones[i % tones.length];
                return (
                  <a key={"h" + g.id} href={"/groups/" + g.id} className={"relative rounded-3xl p-4 text-center " + t.bg}>
                    {g.is_member && (
                      <span className={"absolute left-3 top-3 flex h-5 w-5 items-center justify-center rounded-full text-white " + t.btn}>
                        <Icon name="check" className="h-3 w-3" />
                      </span>
                    )}
                    <Icon name="doc" className={"mx-auto mb-1 h-9 w-9 " + t.text} />
                    <div className="font-semibold">{g.name}</div>
                    <div className="text-sm text-slate-600">{g.member_count} members</div>
                  </a>
                );
              })}

              {days.map((d) =>
                groups.map((g, i) => {
                  const t = tones[i % tones.length];
                  const list = cell(g.id, d);
                  const isToday = d.toDateString() === new Date().toDateString();
                  return (
                    <div key={"d" + d.getTime() + "-" + g.id} className={"flex min-h-[9rem] flex-col rounded-3xl p-4 " + t.bg + (isToday ? " ring-2 ring-blue-300" : "")}>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-semibold">{d.toLocaleDateString(undefined, { weekday: "short" })} {d.getDate()}</span>
                        {g.is_leader && (<a href={"/groups/" + g.id} className={"text-lg leading-none " + t.text} aria-label="Add a session">+</a>)}
                      </div>
                      {list.length === 0 ? (
                        <div className="my-auto text-center text-sm text-slate-600">
                          No current sessions
                          {g.is_leader && (
                            <a href={"/groups/" + g.id} className={"mx-auto mt-2 block w-fit rounded px-3 py-1 text-xs font-medium text-white " + t.btn}>Create a session</a>
                          )}
                        </div>
                      ) : (
                        list.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => g.is_member && toggle(s)}
                            disabled={busy === s.id}
                            title={g.is_member ? (s.my_confirmed ? "Click to cancel" : "Click to confirm") : "Join the group to confirm"}
                            className="mb-1 flex w-full items-center gap-2 text-left text-sm disabled:opacity-50"
                          >
                            <Icon name={s.my_confirmed ? "userCheck" : "user"} className={"h-4 w-4 shrink-0 " + (s.my_confirmed ? t.text : "text-slate-500")} />
                            <span className={"min-w-0 flex-1 truncate " + (s.my_confirmed ? "font-semibold " + t.text : "text-slate-600")}>{s.topic}</span>
                            <span className="shrink-0 text-[11px] text-slate-500">{timeOf(s.session_time)}</span>
                          </button>
                        ))
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

