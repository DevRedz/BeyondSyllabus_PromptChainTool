"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useState } from "react";
import { supabaseKey, supabaseUrl } from "@/lib/env";

export default function SignInButton() {
  const [error, setError] = useState("");

  async function signIn() {
    const supabase = createBrowserClient(supabaseUrl(), supabaseKey());
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setError(error.message);
  }

  return (
    <>
      <button className="primary" onClick={signIn}>Sign in with Google</button>
      {error && <p className="alert error">{error}</p>}
    </>
  );
}
