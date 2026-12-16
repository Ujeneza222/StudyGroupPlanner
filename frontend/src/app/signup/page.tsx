"use client";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() } },
    });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    if (data.session) {
      window.location.href = "/my-groups";
    } else {
      setMsg("Account created. Check your email to confirm it, then log in.");
    }
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900"><main className="mx-auto max-w-sm p-8">
      <h1 className="mb-4 text-2xl font-bold">Create account</h1>
      <form onSubmit={submit}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name"
          className="mb-3 block w-full rounded border bg-transparent p-3" />
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
          className="mb-3 block w-full rounded border bg-transparent p-3" />
        <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (8+ characters)"
          className="mb-3 block w-full rounded border bg-transparent p-3" />
        <button type="submit" disabled={busy} className="w-full rounded bg-blue-600 p-3 text-white disabled:opacity-50">
          {busy ? "Creating..." : "Sign up"}
        </button>
      </form>
      {error && <p className="mt-4 text-red-500">{error}</p>}
      {msg && <p className="mt-4">{msg}</p>}
      <p className="mt-6 text-sm">Already have an account? <a href="/login" className="underline">Log in</a></p>
    </main></div>
  );
}

