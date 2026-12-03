"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";

interface Auth {
  ready: boolean;
  user: { id: string; email: string; name: string } | null;
  isAdmin: boolean;
}

const Ctx = createContext<Auth>({ ready: false, user: null, isAdmin: false });

/** Signed-in state for the browser. Read on the client so shop pages can stay cached. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ ready: false, user: null, isAdmin: false });

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) { setAuth(a => ({ ...a, ready: true })); return; }
    const sb = supabaseBrowser();
    let current = "";
    const apply = async (u: { id: string; email?: string; user_metadata?: Record<string, string> } | null) => {
      if (!u) { current = ""; setAuth({ ready: true, user: null, isAdmin: false }); return; }
      const user = { id: u.id, email: u.email ?? "", name: u.user_metadata?.full_name || u.user_metadata?.name || "" };
      if (current === u.id) return;
      current = u.id;
      setAuth({ ready: true, user, isAdmin: false });
      const { data } = await sb.rpc("is_admin");
      if (current === u.id) setAuth({ ready: true, user, isAdmin: data === true });
    };
    sb.auth.getSession().then(({ data }) => apply(data.session?.user ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => { void apply(session?.user ?? null); });
    return () => sub.subscription.unsubscribe();
  }, []);

  return <Ctx.Provider value={auth}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
