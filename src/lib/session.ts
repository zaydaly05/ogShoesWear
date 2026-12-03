import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "./supabase/server";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  phone: string;
  defaultSize: number | null;
  role: string;
  isAdmin: boolean;
}

/** The signed-in visitor, checked with Supabase Auth. Null when signed out. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  await connection(); // always per request, never prerendered
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles")
    .select("full_name, phone, default_size, role, is_active").eq("id", user.id).maybeSingle();
  const meta = user.user_metadata ?? {};
  const role = profile?.role ?? "customer";
  return {
    id: user.id,
    email: user.email ?? "",
    name: profile?.full_name || meta.full_name || meta.name || "",
    phone: profile?.phone ?? "",
    defaultSize: profile?.default_size != null ? Number(profile.default_size) : null,
    role,
    isAdmin: (role === "admin" || role === "owner") && profile?.is_active !== false
  };
});

/** Sends signed-out visitors to the sign-in page, then back here. */
export async function requireUser(next: string) {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Admin pages answer 404 to everyone else. The database checks again on every write. */
export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user?.isAdmin) notFound();
  return user;
}

/** Only same-site paths, so the sign-in link can't send people elsewhere. */
export function safeNext(raw: string | null | undefined, fallback = "/account") {
  return raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") ? raw : fallback;
}
