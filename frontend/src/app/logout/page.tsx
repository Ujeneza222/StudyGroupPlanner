"use client";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

export default function LogoutPage() {
  useEffect(() => {
    supabase.auth.signOut().finally(() => {
      window.location.href = "/login";
    });
  }, []);
  return <p className="p-8">Logging out...</p>;
}
