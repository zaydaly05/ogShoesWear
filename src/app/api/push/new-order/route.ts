import { timingSafeEqual } from "node:crypto";
import { sendPush, type PushSub } from "@/lib/push";
import { formatMoney } from "@/lib/format";

/*
 * Called by the database (pg_net) when an order is ready to pack: a cash order
 * is placed, or a card order is paid. Sends a notification to the admin's phones.
 * Protected by a shared secret (PUSH_SECRET here, push_secret in the Supabase vault).
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.PUSH_SECRET ?? "";

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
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

export async function POST(req: Request) {
  if (SECRET.length < 32 || !same(req.headers.get("x-og-secret") ?? "", SECRET)) {
    return Response.json({ ok: false }, { status: 401 });
  }
  if (!URL || !KEY) return Response.json({ ok: false, reason: "not configured" }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const alert = Number(body?.alert);
  if (!Number.isSafeInteger(alert) || alert < 1) return Response.json({ ok: false, reason: "bad alert" }, { status: 400 });

  try {
    const data = await rpc<{ order: { number: string; name: string; governorate: string | null; total: number; method: string; pairs: number }; subs: PushSub[] } | null>(
      "push_alert_payload", { p_secret: SECRET, p_alert: alert });
    if (!data) return Response.json({ ok: true, sent: 0 });
    const o = data.order;
    const pairs = `${o.pairs} ${o.pairs === 1 ? "pair" : "pairs"}`;
    const pay = o.method === "cod" ? "cash on delivery" : "paid by card";
    const { sent, gone } = await sendPush(data.subs, {
      title: `New order ${o.number}`,
      body: `${o.name}${o.governorate ? `, ${o.governorate}` : ""}. ${pairs}, ${formatMoney(Number(o.total))}, ${pay}.`,
      url: `/admin/orders/${o.number}`,
      tag: o.number
    });
    await Promise.all(gone.map(endpoint => rpc("push_forget", { p_secret: SECRET, p_endpoint: endpoint }).catch(() => {})));
    return Response.json({ ok: true, sent });
  } catch (e) {
    console.error("New-order push failed", e instanceof Error ? e.message : e);
    return Response.json({ ok: false }, { status: 502 });
  }
}
