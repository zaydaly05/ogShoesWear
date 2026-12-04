import "server-only";
import { timingSafeEqual } from "node:crypto";

/*
 * Shared by the routes the database calls (through pg_net) to send notifications.
 * They're protected by a shared secret: PUSH_SECRET here, push_secret in the Supabase vault.
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const PUSH_SECRET = process.env.PUSH_SECRET ?? "";

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** The alert id from a database call, or a Response to send back when the call isn't valid. */
export async function readAlert(req: Request): Promise<number | Response> {
  if (PUSH_SECRET.length < 32 || !same(req.headers.get("x-og-secret") ?? "", PUSH_SECRET)) {
    return Response.json({ ok: false }, { status: 401 });
  }
  if (!URL || !KEY) return Response.json({ ok: false, reason: "not configured" }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const alert = Number(body?.alert);
  if (!Number.isSafeInteger(alert) || alert < 1) return Response.json({ ok: false, reason: "bad alert" }, { status: 400 });
  return alert;
}

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(6000)
  });
  if (!res.ok) throw new Error(`${fn} HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

/** Removes phones the push service says no longer exist. */
export const forget = (endpoints: string[]) =>
  Promise.all(endpoints.map(endpoint => rpc("push_forget", { p_secret: PUSH_SECRET, p_endpoint: endpoint }).catch(() => {})));
