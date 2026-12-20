"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import AppShell, { Panel, StatCard } from "@/components/AppShell";

type Group = { id: number; name: string; is_leader: boolean; is_member: boolean; member_count: number; exam_date?: string | null; exam_title?: string | null };
type Row = { id: number; group_id: number; topic: string; session_time: string; confirmed_count: number; my_confirmed: boolean };
type Item = Row & { group_name: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const th = "pb-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400";

export default function Dashboard() {
  const [me, setMe] = useState({ email: "", role: "" });
  const [groups, setGroups] = useState<Group[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  async function load() {
    try {
      const [m, g] = await Promise.all([api("/me/"), api("/groups/?page_size=50")]);
      setMe({ email: m.email, role: m.role });
      const mine: Group[] = (g.results ?? []).filter((x: Group) => x.is_member || x.is_leader);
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
  const confirmed = upcoming.filter((s) => s.my_confirmed).length;
  const members = groups.reduce((n, g) => n + g.member_count, 0);
  const isLeader = me.role === "leader";
  const name = me.email ? me.email.split("@")[0].replace(/^./, (c) => c.toUpperCase()) : "";
  const nextOf = (id: number) => upcoming.find((s) => s.group_id === id);
  const dayDiff = (d: string) => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return Math.round((new Date(d + "T00:00:00").getTime() - t.getTime()) / 86400000);
  };
  const exams = groups
    .filter((g) => g.exam_date && dayDiff(g.exam_date) >= 0)
    .sort((a, b) => dayDiff(a.exam_date as string) - dayDiff(b.exam_date as string));

  return (
    <AppShell active="home" title="Dashboard">
      {loading && <p>Loading your dashboard...</p>}
      {error && <p className="text-red-400">{error}</p>}
      {!loading && !error && (
        <>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.25em] text-[#d9a441]">Overview</div>
              <h2 className="mt-2 text-4xl font-light">Welcome back, {name}</h2>
              <p className="mt-2 text-slate-400">Here is what is happening in your study groups today.</p>
            </div>
            <a href={isLeader ? "/leader" : "/groups"} className="rounded-xl bg-[#d9a441] px-6 py-3 font-bold text-black shadow-sm hover:bg-[#c8962f]">
              {isLeader ? "+ Create session" : "+ Find groups"}
            </a>
          </div>

          <div className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Groups joined" value={groups.length} caption="Your study groups" icon="users" />
            <StatCard label="Upcoming sessions" value={upcoming.length} caption="Scheduled sessions" icon="calendar" />
            <StatCard label="Sessions confirmed" value={confirmed + "/" + upcoming.length} caption="Your RSVPs" icon="check" />
            <StatCard label="Total members" value={members} caption="Across your groups" icon="home" />
          </div>

          {actionError && <p className="mb-4 text-red-400">{actionError}</p>}

          {exams.length > 0 && (
            <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {exams.map((g) => (
                <a key={g.id} href={"/groups/" + g.id} className="rounded-2xl border border-[#d9a441]/40 bg-[#1a160b] p-5">
                  <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#d9a441]">Exam · {g.name}</div>
                  <div className="mt-1 text-lg font-semibold">{g.exam_title || "Exam"}</div>
                  <div className="text-sm text-slate-300">
                    {new Date((g.exam_date as string) + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#d9a441]">
                    {dayDiff(g.exam_date as string) === 0 ? "Today" : dayDiff(g.exam_date as string) === 1 ? "Tomorrow" : "In " + dayDiff(g.exam_date as string) + " days"}
                  </div>
                </a>
              ))}
            </div>
          )}
          <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <Panel title="My groups">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className={th}>Group</th>
                    <th className={th}>Members</th>
                    <th className={th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => {
                    const n = nextOf(g.id);
                    return (
                      <tr key={g.id} className="border-b border-slate-800 last:border-0">
                        <td className="py-3"><a href={"/groups/" + g.id} className="font-medium hover:underline">{g.name}</a></td>
                        <td className="py-3 text-slate-300">{g.member_count}</td>
                        <td className="py-3">
                          <span className={"rounded-full px-3 py-1 text-xs font-semibold " + (g.is_leader ? "bg-[#2a2415] text-[#d9a441]" : "bg-emerald-500/15 text-emerald-300")}>
                            {g.is_leader ? "Leader" : n ? "Session soon" : "Joined"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {groups.length === 0 && (
                <p className="py-10 text-center text-slate-400">
                  No groups yet. <a href="/groups" className="underline">Join your first group →</a>
                </p>
              )}
            </Panel>

            <Panel title="Upcoming sessions">
              {upcoming.length === 0 && (
                <p className="py-10 text-center text-slate-400">
                  No sessions scheduled yet.{" "}
                  <a href={isLeader ? "/leader" : "/groups"} className="underline">{isLeader ? "Create a session →" : "Find a group →"}</a>
                </p>
              )}
              {upcoming.slice(0, 5).map((s) => (
                <div key={s.id} className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-[#181b22] px-4 py-3">
                  <div>
                    <div className="font-medium">{s.topic}</div>
                    <div className="text-xs text-slate-400">{s.group_name} · {when(s.session_time)}</div>
                  </div>
                  <button
                    onClick={() => rsvp(s)}
                    disabled={busy === s.id}
                    className={"rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 " + (s.my_confirmed ? "bg-emerald-600" : "bg-slate-700 hover:bg-slate-600")}
                  >
                    {s.my_confirmed ? "Going" : "Confirm"}
                  </button>
                </div>
              ))}
            </Panel>
          </div>
        </>
      )}
    </AppShell>
  );
}
