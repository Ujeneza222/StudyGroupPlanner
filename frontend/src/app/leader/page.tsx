"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Member = { user_id: string; name: string | null; is_you: boolean };
type Sess = { id: number; topic: string; session_time: string; confirmed_user_ids: string[] };
type G = { id: number; name: string; members: Member[]; sessions: Sess[] };

const label = (m: Member) => m.name || "Member " + m.user_id.slice(0, 8);
const initials = (s: string) => s.split(" ").filter(Boolean).slice(0, 2).map((w) => w.charAt(0)).join("").toUpperCase();
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
function inDays(iso: string) {
  const ms = Date.parse(iso) - Date.now();
  if (ms < 3600000) return "starting soon";
  if (ms < 86400000) return "in " + Math.round(ms / 3600000) + " hours";
  const d = Math.round(ms / 86400000);
  return "in " + d + (d === 1 ? " day" : " days");
}
const tones: Record<string, string> = { red: "bg-red-100 text-red-700", amber: "bg-amber-100 text-amber-700" };
const box = "rounded-xl border border-slate-200 bg-white shadow-sm";
const outline = "rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50";
const solid = "rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50";
const field = "mb-3 block w-full rounded-lg border border-slate-300 bg-white p-2";
const links = [
  { href: "/my-groups", label: "Dashboard" },
  { href: "/groups", label: "Find Groups" },
  { href: "/sessions", label: "Sessions" },
  { href: "/members", label: "Members" },
  { href: "/analytics", label: "Attendance" },
  { href: "/leader", label: "Leader" },
];

export default function LeaderPage() {
  const [me, setMe] = useState({ email: "", role: "" });
  const [groups, setGroups] = useState<G[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [panel, setPanel] = useState<"" | "session" | "group">("");
  const [gName, setGName] = useState("");
  const [sGroup, setSGroup] = useState("");
  const [topic, setTopic] = useState("");
  const [at, setAt] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const [m, o] = await Promise.all([api("/me/"), api("/leader/overview/")]);
      setMe({ email: m.email, role: m.role });
      setGroups(o.groups ?? []);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function run(fn: () => Promise<unknown>, fail: string) {
    setSaving(true);
    setMsg("");
    try {
      await fn();
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : fail);
    }
    setSaving(false);
  }

  async function addGroup() {
    if (!gName.trim()) return setMsg("Enter a group name.");
    await run(() => api("/groups/", { method: "POST", body: JSON.stringify({ name: gName.trim() }) }), "Could not create group");
    setGName("");
    setPanel("");
  }

  async function addSession() {
    const gid = sGroup || (groups[0] ? String(groups[0].id) : "");
    if (!gid || !topic.trim() || !at) return setMsg("Choose a group, enter a topic and a full date and time.");
    await run(
      () => api("/groups/" + gid + "/sessions/", { method: "POST", body: JSON.stringify({ topic: topic.trim(), session_time: new Date(at).toISOString() }) }),
      "Could not create session"
    );
    setTopic("");
    setAt("");
    setPanel("");
  }

  async function editSession(s: Sess) {
    const t = window.prompt("New topic for this session:", s.topic);
    if (t === null || !t.trim() || t.trim() === s.topic) return;
    await run(() => api("/sessions/" + s.id + "/", { method: "PATCH", body: JSON.stringify({ topic: t.trim() }) }), "Could not edit session");
  }

  async function removeSession(s: Sess) {
    if (!window.confirm("Delete " + s.topic + "?")) return;
    await run(() => api("/sessions/" + s.id + "/", { method: "DELETE" }), "Could not delete session");
  }

  const now = Date.now();
  const upc = (g: G) => g.sessions.filter((s) => Date.parse(s.session_time) >= now);
  const past = (g: G) => g.sessions.filter((s) => Date.parse(s.session_time) < now);
  const others = (g: G) => g.members.filter((m) => !m.is_you);
  const all = groups
    .flatMap((g) => upc(g).map((s) => ({ g, s })))
    .sort((a, b) => Date.parse(a.s.session_time) - Date.parse(b.s.session_time));
  const next = all[0];
  const ids = new Set(next ? next.s.confirmed_user_ids : []);
  const yes = next ? next.g.members.filter((m) => ids.has(m.user_id)) : [];
  const no = next ? next.g.members.filter((m) => !ids.has(m.user_id)) : [];

  let got = 0;
  let poss = 0;
  for (const g of groups) {
    for (const s of upc(g)) {
      got += Math.min(s.confirmed_user_ids.length, g.members.length);
      poss += g.members.length;
    }
  }

  const people = new Map<string, { m: Member; got: number; tot: number }>();
  for (const g of groups) {
    const p = past(g);
    for (const m of others(g)) {
      const e = people.get(m.user_id) ?? { m, got: 0, tot: 0 };
      e.tot += p.length;
      e.got += p.filter((s) => s.confirmed_user_ids.includes(m.user_id)).length;
      if (!e.m.name && m.name) e.m = m;
      people.set(m.user_id, e);
    }
  }
  const roster = Array.from(people.values()).sort((a, b) => label(a.m).localeCompare(label(b.m)));

  const flags: { key: string; title: string; sub: string; tag: string; tone: string }[] = [];
  for (const g of groups) {
    const u = upc(g);
    if (u.length === 0) flags.push({ key: "e" + g.id, title: g.name, sub: "No session scheduled", tag: "Empty", tone: "red" });
    for (const s of u) {
      const soon = Date.parse(s.session_time) - now < 14 * 86400000;
      if (soon && g.members.length > 0 && s.confirmed_user_ids.length / g.members.length < 0.5) {
        flags.push({ key: "l" + s.id, title: s.topic, sub: when(s.session_time) + " · " + s.confirmed_user_ids.length + "/" + g.members.length + " confirmed", tag: "Low RSVP", tone: "amber" });
      }
    }
    const p = past(g);
    if (p.length > 0) {
      for (const m of others(g)) {
        const c = p.filter((s) => s.confirmed_user_ids.includes(m.user_id)).length;
        if (c === 0) flags.push({ key: "i" + g.id + m.user_id, title: label(m), sub: "Confirmed 0 of " + p.length + " past sessions in " + g.name, tag: "Inactive", tone: "amber" });
      }
    }
  }

  const youName = groups.flatMap((g) => g.members).find((m) => m.is_you && m.name)?.name || me.email.split("@")[0];
  const stats = [
    { v: groups.length, l: "Groups you lead", c: "text-blue-600" },
    { v: roster.length, l: "Members", c: "text-green-600" },
    { v: all.length, l: "Upcoming sessions", c: "text-purple-600" },
    { v: poss > 0 ? pct(got, poss) + "%" : "-", l: "RSVP rate", c: "text-orange-600" },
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
            {links.map((l) => (
              <a key={l.href} href={l.href} className={l.href === "/leader" ? "font-semibold text-blue-600" : "text-slate-600 hover:text-slate-900"}>{l.label}</a>
            ))}
          </div>
          <a href="/logout" className="rounded-lg border border-blue-600 px-3 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50">Logout</a>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        {loading && <p>Loading your dashboard...</p>}
        {error && <p className="text-red-600">{error}</p>}
        {!loading && !error && me.role !== "leader" && (
          <p>This page is for leaders. <a href="/my-groups" className="underline">Go to your dashboard</a></p>
        )}

        {!loading && !error && me.role === "leader" && (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-3xl font-bold">Leader dashboard</h1>
                <p className="mt-1 text-sm text-slate-500">Welcome back, {youName}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setPanel(panel === "session" ? "" : "session")} className={solid}>+ Create session</button>
                <button onClick={() => setPanel(panel === "group" ? "" : "group")} className={outline}>+ Create group</button>
              </div>
            </div>
            {msg && <p className="mb-4 text-red-600">{msg}</p>}

            {panel === "group" && (
              <div className={box + " mb-6 p-4"}>
                <input value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Group name" maxLength={100} className={field} />
                <button onClick={addGroup} disabled={saving} className={solid}>{saving ? "Saving..." : "Create group"}</button>
              </div>
            )}
            {panel === "session" && (
              <div className={box + " mb-6 p-4"}>
                {groups.length === 0 ? (
                  <p>Create a group first.</p>
                ) : (
                  <>
                    <select value={sGroup || String(groups[0].id)} onChange={(e) => setSGroup(e.target.value)} className={field}>
                      {groups.map((g) => (<option key={g.id} value={g.id}>{g.name}</option>))}
                    </select>
                    <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Topic" maxLength={200} className={field} />
                    <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className={field} />
                    <button onClick={addSession} disabled={saving} className={solid}>{saving ? "Saving..." : "Add session"}</button>
                  </>
                )}
              </div>
            )}

            <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {stats.map((s) => (
                <div key={s.l} className={box + " p-4 text-center"}>
                  <div className={"text-2xl font-bold " + s.c}>{s.v}</div>
                  <div className="text-xs text-slate-500">{s.l}</div>
                </div>
              ))}
            </div>

            <div className="mb-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
              <section className={box + " p-5"}>
                {next ? (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-medium text-blue-600">Next session · {inDays(next.s.session_time)}</div>
                        <div className="text-xl font-semibold">{next.s.topic}</div>
                        <div className="text-sm text-slate-500">{next.g.name} · {when(next.s.session_time)}</div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => editSession(next.s)} disabled={saving} className={outline}>Edit</button>
                        <button onClick={() => removeSession(next.s)} disabled={saving} className={outline + " text-red-600"}>Delete</button>
                      </div>
                    </div>
                    <div className="mb-1 mt-4 flex justify-between text-xs text-slate-500">
                      <span>{yes.length}/{next.g.members.length} confirmed</span>
                      <span>{pct(yes.length, next.g.members.length)}%</span>
                    </div>
                    <div className="mb-4 h-2 rounded-full bg-slate-100">
                      <div className="h-2 rounded-full bg-green-500" style={{ width: pct(yes.length, next.g.members.length) + "%" }} />
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {yes.map((m) => (<span key={m.user_id} className="rounded-full bg-green-100 px-3 py-1 text-green-700">{label(m)}</span>))}
                      {no.map((m) => (<span key={m.user_id} className="rounded-full bg-slate-100 px-3 py-1 text-slate-500">{label(m)} (not yet)</span>))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">No upcoming sessions. Use + Create session to schedule one.</p>
                )}
              </section>

              <section className={box + " p-5"}>
                <h2 className="mb-3 font-semibold">Needs attention</h2>
                {flags.length === 0 && <p className="text-sm text-slate-500">Everything looks good.</p>}
                {flags.slice(0, 6).map((f) => (
                  <div key={f.key} className="mb-3 flex items-start justify-between gap-3 text-sm">
                    <div>
                      <div className="font-medium">{f.title}</div>
                      <div className="text-xs text-slate-500">{f.sub}</div>
                    </div>
                    <span className={"shrink-0 rounded-md px-2 py-0.5 text-xs font-medium " + tones[f.tone]}>{f.tag}</span>
                  </div>
                ))}
              </section>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <section className={box + " p-5"}>
                <h2 className="mb-3 font-semibold">Group health</h2>
                {groups.length === 0 && <p className="text-sm text-slate-500">You do not lead a group yet.</p>}
                {groups.map((g) => {
                  const u = upc(g);
                  const have = u.reduce((n, s) => n + Math.min(s.confirmed_user_ids.length, g.members.length), 0);
                  const rate = pct(have, u.length * g.members.length);
                  return (
                    <a key={g.id} href={"/groups/" + g.id} className="mb-4 block text-sm">
                      <div className="flex justify-between">
                        <span className="font-medium">{g.name}</span>
                        <span className="text-slate-500">{g.members.length} members · {u.length ? rate + "%" : "no upcoming session"}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100">
                        <div className={"h-2 rounded-full " + (rate >= 60 ? "bg-green-500" : "bg-amber-400")} style={{ width: (u.length ? rate : 0) + "%" }} />
                      </div>
                    </a>
                  );
                })}
              </section>

              <section className={box + " p-5"}>
                <h2 className="mb-3 font-semibold">Members</h2>
                {roster.length === 0 && <p className="text-sm text-slate-500">No members have joined yet.</p>}
                {roster.map((r) => (
                  <div key={r.m.user_id} className="mb-3 flex items-center gap-3 text-sm">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">{initials(label(r.m))}</span>
                    <span className="flex-1">{label(r.m)}</span>
                    <span className="text-xs text-slate-500">{r.tot ? r.got + "/" + r.tot : "-"}</span>
                  </div>
                ))}
                <p className="mt-2 text-xs text-slate-400">Numbers show confirmed past sessions.</p>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
