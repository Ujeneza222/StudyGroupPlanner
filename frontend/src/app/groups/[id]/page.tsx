"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";

type Member = { user_id: string; name?: string | null; is_leader: boolean; is_you: boolean };
type Group = {
  id: number;
  name: string;
  leader_id: string;
  is_leader: boolean;
  is_member: boolean;
  members: Member[];
};
type Session = {
  id: number;
  topic: string;
  session_time: string;
  confirmed_count: number;
  my_confirmed: boolean;
};

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const [group, setGroup] = useState<Group | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState("");
  const [sessionsError, setSessionsError] = useState("");
  const [actionError, setActionError] = useState("");
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [topic, setTopic] = useState("");
  const [when, setWhen] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadSessions() {
    try {
      const s = await api("/groups/" + id + "/sessions/");
      setSessions(Array.isArray(s) ? s : s?.results ?? []);
      setSessionsError("");
    } catch (e) {
      setSessionsError(e instanceof Error ? e.message : "Could not load sessions");
    }
  }

  async function load() {
    try {
      setGroup(await api("/groups/" + id + "/"));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setLoading(false);
      return;
    }
    await loadSessions();
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [id]);

  async function join() {
    setJoining(true);
    setActionError("");
    try {
      await api("/groups/" + id + "/join/", { method: "POST" });
      await load();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not join");
    }
    setJoining(false);
  }

  async function toggleAttendance(s: Session) {
    setBusyId(s.id);
    setActionError("");
    try {
      await api("/sessions/" + s.id + "/attendance/", {
        method: s.my_confirmed ? "DELETE" : "POST",
      });
      await loadSessions();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not update attendance");
    }
    setBusyId(null);
  }

  async function deleteSession(s: Session) {
    if (!confirm("Delete " + s.topic + "?")) return;
    setBusyId(s.id);
    setActionError("");
    try {
      await api("/sessions/" + s.id + "/", { method: "DELETE" });
      await loadSessions();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not delete session");
    }
    setBusyId(null);
  }
  async function editSession(s: Session) {
    const t = window.prompt("New topic for this session:", s.topic);
    if (t === null || !t.trim() || t.trim() === s.topic) return;
    setBusyId(s.id);
    setActionError("");
    try {
      await api("/sessions/" + s.id + "/", { method: "PATCH", body: JSON.stringify({ topic: t.trim() }) });
      await loadSessions();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not edit session");
    }
    setBusyId(null);
  }
  async function schedule() {
    if (!topic.trim() || !when) {
      setActionError("Enter a topic and a date and time.");
      return;
    }
    setSaving(true);
    setActionError("");
    try {
      await api("/groups/" + id + "/sessions/", {
        method: "POST",
        body: JSON.stringify({
          topic: topic.trim(),
          session_time: new Date(when).toISOString(),
        }),
      });
      setTopic("");
      setWhen("");
      await loadSessions();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not schedule session");
    }
    setSaving(false);
  }

  if (loading) return <p className="p-8">Loading group...</p>;
  if (error) return <p className="p-8 text-red-500">{error}</p>;
  if (!group) return <p className="p-8">Group not found.</p>;

  return (
    <main className="mx-auto max-w-2xl p-8">
      <a href="/groups" className="text-sm underline">← All groups</a>
      <h1 className="mb-2 mt-4 text-2xl font-bold">{group.name}</h1>
      <p className="mb-4 text-sm opacity-70">
        {group.is_leader ? "You lead this group" : group.is_member ? "You are a member" : "You are not a member yet"}
      </p>

      {actionError && <p className="mb-4 text-red-500">{actionError}</p>}

      {!group.is_member && (
        <button
          onClick={join}
          disabled={joining}
          className="mb-6 rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {joining ? "Joining..." : "Join this group"}
        </button>
      )}

      <h2 className="mb-2 mt-6 text-xl font-semibold">Study sessions</h2>
      {sessionsError && <p className="text-red-500">{sessionsError}</p>}
      {!sessionsError && sessions.length === 0 && <p>No sessions scheduled yet.</p>}
      {sessions.map((s) => (
        <div key={s.id} className="mb-2 rounded border p-4">
          {group.is_leader && (<button onClick={() => editSession(s)} className="float-right ml-3 text-sm underline">Edit</button>)}{group.is_leader && (<button onClick={() => deleteSession(s)} className="float-right text-sm text-red-500 underline">Delete</button>)}
          <div className="font-medium">{s.topic}</div>
          <div className="text-sm opacity-70">
            {new Date(s.session_time).toLocaleString()} · {s.confirmed_count} confirmed
            {s.my_confirmed ? " · you confirmed" : ""}
          </div>
          {group.is_member && (
            <button
              onClick={() => toggleAttendance(s)}
              disabled={busyId === s.id}
              className="mt-2 rounded border px-3 py-1 text-sm disabled:opacity-50"
            >
              {busyId === s.id ? "Saving..." : s.my_confirmed ? "Cancel attendance" : "Confirm attendance"}
            </button>
          )}
        </div>
      ))}

      {group.is_leader && (
        <div className="mt-4 rounded border p-4">
          <h3 className="mb-2 font-semibold">Schedule a session</h3>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic"
            maxLength={200}
            className="mb-2 block w-full rounded border bg-transparent p-2"
          />
          <input
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className="mb-2 block w-full rounded border bg-transparent p-2"
          />
          <button
            onClick={schedule}
            disabled={saving}
            className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Add session"}
          </button>
        </div>
      )}

      <h2 className="mb-2 mt-6 text-xl font-semibold">Members ({group.members.length})</h2>
      {group.members.map((m) => (
        <div key={m.user_id} className="mb-1 text-sm">
          {m.is_you ? "You" : (m.name || "Member " + m.user_id.slice(0, 8))}
          {m.is_leader ? " (leader)" : ""}
        </div>
      ))}
    </main>
  );
}


