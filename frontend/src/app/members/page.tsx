"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

type Group = { id: number; name: string; is_leader: boolean; is_member: boolean };
type Mem = { user_id: string; name?: string | null; is_leader: boolean; is_you: boolean };
type Row = { session_time: string };
type Person = { id: string; name: string; you: boolean; groups: Group[]; leads: Group[]; upcoming: number };

const palette = ["bg-purple-500", "bg-orange-400", "bg-teal-400", "bg-sky-500", "bg-pink-500", "bg-emerald-500"];
const colorOf = (id: string) => palette[id.split("").reduce((n, c) => n + c.charCodeAt(0), 0) % palette.length];

function Icon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    grid: (<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>),
    search: (<><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>),
    calendar: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
    users: (<><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M17 14a4 4 0 0 1 4 4v2" /></>),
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

export default function MembersPage() {
  const [me, setMe] = useState({ email: "", role: "" });
  const [groups, setGroups] = useState<Group[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [tab, setTab] = useState<"all" | number>("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [m, g] = await Promise.all([api("/me/"), api("/groups/?page_size=50")]);
        setMe({ email: m.email, role: m.role });
        const mine: Group[] = (g.results ?? []).filter((x: Group) => x.is_member || x.is_leader);
        setGroups(mine);
        const details = await Promise.all(
          mine.map(async (grp) => {
            const [d, s] = await Promise.all([api("/groups/" + grp.id + "/"), api("/groups/" + grp.id + "/sessions/")]);
            const rows: Row[] = Array.isArray(s) ? s : s?.results ?? [];
            const up = rows.filter((r) => Date.parse(r.session_time) >= Date.now()).length;
            return { grp, members: (d.members ?? []) as Mem[], up };
          })
        );
        const map = new Map<string, Person>();
        for (const { grp, members, up } of details) {
          for (const mm of members) {
            const p = map.get(mm.user_id) ?? { id: mm.user_id, name: "", you: false, groups: [], leads: [], upcoming: 0 };
            p.groups.push(grp);
            if (mm.name) p.name = mm.name;
            if (mm.is_leader) p.leads.push(grp);
            if (mm.is_you) p.you = true;
            p.upcoming += up;
            map.set(mm.user_id, p);
          }
        }
        setPeople(Array.from(map.values()).sort((a, b) => Number(b.you) - Number(a.you) || a.id.localeCompare(b.id)));
        setError("");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
      setLoading(false);
    }
    load();
  }, []);

  async function invite() {
    try {
      await navigator.clipboard.writeText(window.location.origin + "/signup");
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Could not copy the link.");
    }
  }

  const needle = q.trim().toLowerCase();
  const shown = people.filter(
    (p) =>
      (tab === "all" || p.groups.some((g) => g.id === tab)) &&
      (needle === "" || p.id.toLowerCase().includes(needle) || p.name.toLowerCase().includes(needle) || (p.you && "you".includes(needle)))
  );
  const name = me.email.split("@")[0];
  const side = [
    { href: "/my-groups", label: "Dashboard", icon: "grid" },
    { href: "/groups", label: "Find groups", icon: "search" },
    { href: "/sessions", label: "Sessions", icon: "calendar" },
    { href: "/members", label: "Members", icon: "users" },
    { href: "/analytics", label: "Attendance", icon: "chart" },
    ...(me.role === "leader" ? [{ href: "/leader", label: "Leader", icon: "shield" }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <div className="mb-6 text-sm font-bold uppercase tracking-wide text-blue-600">Study Group Planner</div>
        {side.map((l) => (
          <a
            key={l.href}
            href={l.href}
            className={"mb-1 flex items-center gap-3 rounded-md px-3 py-2 text-xs font-medium " + (l.href === "/members" ? "bg-[#1b2a5e] text-white" : "text-slate-700 hover:bg-slate-100")}
          >
            <Icon name={l.icon} /> {l.label}
          </a>
        ))}
        <a href="/logout" className="mt-auto flex items-center gap-3 rounded-md px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
          <Icon name="out" /> Log out
        </a>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3">
          <div className="flex gap-4 text-xs md:hidden">
            {side.map((l) => (<a key={l.href} href={l.href} className="underline">{l.label}</a>))}
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name"
            className="w-full max-w-xs border-b border-blue-400 bg-transparent px-1 py-1 text-xs outline-none"
          />
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-blue-700">{name.charAt(0).toUpperCase()}</span>
            {name}
          </div>
        </div>

        <div className="p-6">
          <h1 className="mb-4 text-xl text-[#1b2a5e]">Members</h1>

          <div className="mb-5 flex flex-wrap gap-2 text-xs">
            <button onClick={() => setTab("all")} className={"rounded-md px-4 py-2 font-medium " + (tab === "all" ? "bg-[#1b2a5e] text-white" : "text-slate-600 hover:bg-slate-200")}>All members</button>
            {groups.map((g) => (
              <button key={g.id} onClick={() => setTab(g.id)} className={"rounded-md px-4 py-2 font-medium " + (tab === g.id ? "bg-[#1b2a5e] text-white" : "text-slate-600 hover:bg-slate-200")}>{g.name}</button>
            ))}
          </div>

          {loading && <p>Loading members...</p>}
          {error && <p className="text-red-600">{error}</p>}
          {!loading && !error && people.length === 0 && <p className="text-slate-500">No members yet. Join a group to see its members.</p>}

          {!loading && (
            <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}>
              {shown.map((p) => (
                <div key={p.id} className="rounded-lg bg-white p-5 text-center shadow-sm">
                  <div className={"mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full text-lg font-medium text-white " + colorOf(p.id)}>
                    {p.name ? p.name.split(" ").filter(Boolean).slice(0, 2).map((w) => w.charAt(0)).join("").toUpperCase() : p.you ? "YOU" : p.id.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="text-sm font-semibold text-[#1b2a5e]">{p.name ? p.name + (p.you ? " (you)" : "") : p.you ? "You" : "Member " + p.id.slice(0, 8)}</div>
                  <span className="mt-2 inline-block rounded-full bg-slate-100 px-3 py-0.5 text-[11px] text-slate-600">
                    {p.leads.length > 0 ? "Leader" : "Member"}
                  </span>
                  <div className="mt-4 grid grid-cols-2 rounded bg-slate-50 py-2">
                    <div><div className="text-sm font-bold text-[#1b2a5e]">{p.groups.length}</div><div className="text-[11px] text-slate-500">Groups</div></div>
                    <div><div className="text-sm font-bold text-[#1b2a5e]">{p.upcoming}</div><div className="text-[11px] text-slate-500">Upcoming</div></div>
                  </div>
                  <div className="mt-2 min-h-[1rem] text-[11px] font-medium text-pink-600">
                    {p.leads.length > 0 ? "Leads: " + p.leads.map((g) => g.name).join(", ") : ""}
                  </div>
                </div>
              ))}
              <button onClick={invite} className="flex min-h-[12rem] items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold uppercase tracking-wide text-blue-600 hover:bg-slate-200">
                {copied ? "Link copied" : "+ Invite"}
              </button>
            </div>
          )}
          {!loading && !error && shown.length === 0 && people.length > 0 && <p className="mt-4 text-slate-500">No members match that search.</p>}
        </div>
      </main>
    </div>
  );
}
