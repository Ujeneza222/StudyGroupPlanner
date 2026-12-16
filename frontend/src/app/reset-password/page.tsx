"use client";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    supabase.auth.getSession().then(({ data: s }) => {
      if (s.session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== again) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    setMsg("Password updated. Taking you to the login page...");
    await supabase.auth.signOut();
    setTimeout(() => {
      window.location.href = "/login";
    }, 1500);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <h1 className="mb-1 text-center text-2xl font-semibold text-[#1b2a5e]">Choose a new password</h1>
        {!ready && !msg && (
          <p className="mt-4 text-center text-slate-600">
            Open this page from the link in your reset email. <a href="/login" className="font-semibold text-blue-600 underline">Back to login</a>
          </p>
        )}
        {ready && (
          <form onSubmit={submit} className="mt-6">
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password (8+ characters)"
              className="mb-3 block w-full rounded-xl border border-slate-300 p-4 placeholder:text-slate-400"
            />
            <input
              type="password"
              required
              value={again}
              onChange={(e) => setAgain(e.target.value)}
              placeholder="Repeat the new password"
              className="mb-4 block w-full rounded-xl border border-slate-300 p-4 placeholder:text-slate-400"
            />
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-blue-600 p-4 text-lg font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {busy ? "Saving..." : "Save password"}
            </button>
          </form>
        )}
        {error && <p className="mt-4 text-center text-red-600">{error}</p>}
        {msg && <p className="mt-4 text-center text-slate-700">{msg}</p>}
      </div>
    </div>
  );
}
