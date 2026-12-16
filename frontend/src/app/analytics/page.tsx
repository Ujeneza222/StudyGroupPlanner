"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

type Group = { id: number; name: string; is_leader: boolean; is_member: boolean; member_count: number };
type Row = { id: number; group_id: number; session_time: string; confirmed_count: number };
type Mode = "all" | "past" | "upcoming";

const BLUE = "#3b63ff";
const LIGHT = "#8fa6ff";
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

function Icon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    grid: (<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>),
    search: (<><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>),
    calendar: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
    users: (<><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M17 14a4 4 0 0 1 4 4v2" /></>),
    chart: <path d="M18 20V10M12 20V4M6 20v-6" />,
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    power: <path d="M18.4 6.6a9 9 0 1 1-12.8 0M12 2v10" />,
  };
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function Donut({ value }: { value: number | null }) {
  const r = 80;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 200 200" className="mx-auto h-52 w-52">
      <circle cx="100" cy="100" r={r} fill="none" stroke={value === null ? "#e2e8f0" : LIGHT} strokeWidth="28" />
      {value !== null && (
        <circle cx="100" cy="100" r={r} fill="none" stroke={BLUE} strokeWidth="28"
          strokeDasharray={((value / 100) * c) + " " + c} transform="rotate(-90 100 100)" />
      )}
      <text x="100" y="110" textAnchor="middle" fontSize="32" fill={value === null ? "#94a3b8" : BLUE}>
        {value === null ? "-" : value + "%"}
      </text>
    </svg>
  );
}

export default function AttendancePage() {
  const [me, setMe] = useState({ email: "", role: "" });
  const [groups, setGroups] = useState<Group[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [sel, setSel] = useState<"all" | number>("all");
  const [mode, setMode] = useState<Mode>("all");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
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
    load();
  }, []);

  const now = Date.now();
  const members = new Map(groups.map((g) => [g.id, g.member_count] as [number, number]));
  const chosen = groups.filter((g) => sel === "all" || g.id === sel);
  const ids = new Set(chosen.map((g) => g.id));
  const used = rows.filter(
    (r) => ids.has(r.group_id) && (mode === "all" || (mode === "past") === (Date.parse(r.session_time) < now))
  );

  function tally(list: Row[]) {
    let pres = 0;
    let poss = 0;
    for (const r of list) {
      const m = members.get(r.group_id) ?? 0;
      poss += m;
      pres += Math.min(r.confirmed_count, m);
    }
    return { pres, poss, n: list.length };
  }

  const total = tally(used);
  const overall = total.poss > 0 ? pct(total.pres, total.poss) : null;

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
  const week = days.map((d) => {
    const t = tally(used.filter((r) => new Date(r.session_time).toDateString() === d.toDateString()));
    return { d, n: t.n, p: pct(t.pres, t.poss) };
  });

  const table = chosen
    .map((g) => {
      const t = tally(used.filter((r) => r.group_id === g.id));
      return { g, n: t.n, pres: t.pres, poss: t.poss };
    })
    .sort((a, b) => (a.n === 0 ? 1 : 0) - (b.n === 0 ? 1 : 0) || pct(a.pres, a.poss) - pct(b.pres, b.poss))
    .slice(0, 10);

  const name = me.email.split("@")[0];
  const side = [
    { href: "/my-groups", label: "Dashboard", icon: "grid" },
    { href: "/groups", label: "Find groups", icon: "search" },
    { href: "/sessions", label: "Sessions", icon: "calendar" },
    { href: "/members", label: "Members", icon: "users" },
    { href: "/analytics", label: "Attendance", icon: "chart" },
    ...(me.role === "leader" ? [{ href: "/leader", label: "Leader", icon: "shield" }] : []),
  ];
  const select = "rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700";
  const card = "rounded-lg bg-white p-5 shadow-sm";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex items-center justify-between bg-[#f7662f] px-6 py-3 text-white">
        <a href="/my-groups" className="text-lg font-bold">Study Group Planner</a>
        <div className="flex items-center gap-4 text-sm">
          <span>Hello, <span className="font-semibold">{name}</span></span>
          <a href="/logout" aria-label="Log out" className="rounded p-2 hover:bg-white/20"><Icon name="power" /></a>
        </div>
      </header>

      <div className="md:flex">
        <aside className="hidden w-52 shrink-0 border-r border-slate-200 bg-white p-3 md:block">
          {side.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={"mb-1 flex items-center gap-3 rounded-md px-3 py-2 text-sm " + (l.href === "/analytics" ? "bg-orange-50 font-semibold" : "hover:bg-slate-100")}
            >
              <span className="text-[#f7662f]"><Icon name={l.icon} /></span>
              {l.label}
            </a>
          ))}
        </aside>

        <main className="min-w-0 flex-1 p-6">
          <div className="mb-4 flex flex-wrap gap-4 text-sm md:hidden">
            {side.map((l) => (<a key={l.href} href={l.href} className="underline">{l.label}</a>))}
          </div>
          <h1 className="mb-4 border-b border-slate-200 pb-3 text-xl">Attendance dashboard</h1>

          <div className="mb-5 flex flex-wrap gap-3">
            <select className={select} value={sel} onChange={(e) => setSel(e.target.value === "all" ? "all" : Number(e.target.value))}>
              <option value="all">All groups</option>
              {groups.map((g) => (<option key={g.id} value={g.id}>{g.name}</option>))}
            </select>
            <select className={select} value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              <option value="all">All sessions</option>
              <option value="past">Past sessions</option>
              <option value="upcoming">Upcoming sessions</option>
            </select>
          </div>

          {loading && <p>Loading attendance...</p>}
          {error && <p className="text-red-600">{error}</p>}
          {!loading && !error && groups.length === 0 && (
            <p>You have not joined a group yet. <a href="/groups" className="underline">Find groups</a></p>
          )}

          {!loading && !error && groups.length > 0 && (
            <>
              <div className="grid gap-5 lg:grid-cols-[1fr_1.7fr]">
                <section className={card}>
                  <h2 className="mb-2 text-sm font-semibold">Overall attendance</h2>
                  <Donut value={overall} />
                  <div className="mt-3 flex justify-center gap-5 text-xs text-slate-600">
                    <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: BLUE }} />Present</span>
                    <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: LIGHT }} />Absent</span>
                  </div>
                </section>

                <section className={card}>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">Comparison: weekly attendance</h2>
                    <div className="flex gap-2 text-xs">
                      <button onClick={() => setOffset(offset - 1)} className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">Previous week</button>
                      <button onClick={() => setOffset(0)} className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">This week</button>
                      <button onClick={() => setOffset(offset + 1)} className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">Next week</button>
                    </div>
                  </div>
                  <div className="relative ml-8 h-52">
                    {[0, 25, 50, 75, 100].map((v) => (
                      <div key={v} className="absolute left-0 right-0 border-t border-slate-200" style={{ bottom: v + "%" }}>
                        <span className="absolute -left-8 -top-2 text-[11px] text-slate-500">{v}</span>
                      </div>
                    ))}
                    <div className="absolute inset-0 flex justify-around gap-2 px-1">
                      {week.map((w) => (
                        <div key={w.d.getTime()} className="flex h-full w-full max-w-[44px] flex-col" title={w.n === 0 ? "No sessions" : w.p + "% present"}>
                          {w.n === 0 ? (
                            <div className="h-full bg-slate-100" />
                          ) : (
                            <>
                              <div style={{ height: (100 - w.p) + "%", background: LIGHT }} />
                              <div style={{ height: w.p + "%", background: BLUE }} />
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="ml-8 mt-2 flex justify-around gap-2 px-1 text-[11px] text-slate-600">
                    {week.map((w) => (
                      <span key={w.d.getTime()} className="w-full max-w-[44px] text-center">
                        {w.d.toLocaleDateString(undefined, { weekday: "short", day: "2-digit" })}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 flex justify-center gap-5 text-xs text-slate-600">
                    <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: BLUE }} />Present</span>
                    <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: LIGHT }} />Absent</span>
                  </div>
                </section>
              </div>

              <section className={card + " mt-5 overflow-x-auto"}>
                <h2 className="mb-3 text-sm font-semibold">Groups with the lowest attendance</h2>
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-600">
                      <th className="py-2 pr-3">S.No</th>
                      <th className="py-2 pr-3">Group</th>
                      <th className="py-2 pr-3">Members</th>
                      <th className="py-2 pr-3">Sessions</th>
                      <th className="py-2 pr-3">Present</th>
                      <th className="py-2">Absent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((t, i) => (
                      <tr key={t.g.id} className={i % 2 === 0 ? "bg-slate-50" : ""}>
                        <td className="py-2 pr-3">{String(i + 1).padStart(2, "0")}</td>
                        <td className="py-2 pr-3"><a href={"/groups/" + t.g.id} className="underline">{t.g.name}</a></td>
                        <td className="py-2 pr-3">{t.g.member_count}</td>
                        <td className="py-2 pr-3">{t.n}</td>
                        <td className="py-2 pr-3">{t.poss > 0 ? pct(t.pres, t.poss) + "%" : "-"}</td>
                        <td className="py-2">{t.poss > 0 ? 100 - pct(t.pres, t.poss) + "%" : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-slate-500">Present means a member confirmed attendance. Absent means they did not.</p>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
