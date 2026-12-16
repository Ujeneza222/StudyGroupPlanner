"use client";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("spg_email");
      if (saved) {
        setEmail(saved);
        setRemember(true);
      }
    } catch {}
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    try {
      if (remember) localStorage.setItem("spg_email", email.trim());
      else localStorage.removeItem("spg_email");
    } catch {}
    try {
      const me = await api("/me/");
      setMsg("Logged in as " + me.email);
      window.location.href = me.role === "leader" ? "/leader" : "/my-groups";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your profile");
      setBusy(false);
    }
  }

  async function forgot() {
    setError("");
    setMsg("");
    if (!email.trim()) {
      setError("Enter your email first, then click Forgot password.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + "/reset-password",
    });
    if (error) setError(error.message);
    else setMsg("If that email has an account, a reset link is on its way.");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-black p-6 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0f1115] p-8 shadow-lg">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
          </svg>
        </div>
        <h1 className="text-center text-2xl font-semibold text-white">Study Group Planner</h1>
        <p className="mb-6 mt-1 text-center text-slate-400">Welcome back! Sign in to continue.</p>

        <form onSubmit={submit}>
          <label htmlFor="email" className="mb-1 block font-medium">Email Address</label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            className="mb-4 block w-full rounded-xl border border-slate-700 bg-[#1a1d24] p-4 text-white placeholder:text-slate-500"
          />
          <label htmlFor="password" className="mb-1 block font-medium">Password</label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="mb-3 block w-full rounded-xl border border-slate-700 bg-[#1a1d24] p-4 text-white placeholder:text-slate-500"
          />
          <div className="mb-5 flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 text-slate-400">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Remember me
            </label>
            <button type="button" onClick={forgot} className="font-semibold text-blue-400 hover:underline">Forgot password?</button>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-blue-600 p-4 text-lg font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Logging in..." : "Login"}
          </button>
        </form>

        {error && <p className="mt-4 text-center text-red-400">{error}</p>}
        {msg && <p className="mt-4 text-center text-slate-300">{msg}</p>}
        <p className="mt-6 text-center text-sm text-slate-400">
          No account yet? <a href="/signup" className="font-semibold text-blue-400 hover:underline">Create account</a>
        </p>
      </div>
    </div>
  );
}
