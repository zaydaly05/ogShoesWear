import { sendPush, type PushSub } from "@/lib/push";
import { formatMoney } from "@/lib/format";
import { PUSH_SECRET, forget, readAlert, rpc } from "@/lib/push-route";

/*
 * Called by the database (pg_net) when an order is ready to pack: a cash order
 * is placed, or a card order is paid. Sends a notification to the admin's phones.
 */
export async function POST(req: Request) {
  const alert = await readAlert(req);
  if (alert instanceof Response) return alert;
  try {
    const data = await rpc<{ order: { number: string; name: string; governorate: string | null; total: number; method: string; pairs: number; refused?: number }; subs: PushSub[] } | null>(
      "push_alert_payload", { p_secret: PUSH_SECRET, p_alert: alert });
    if (!data) return Response.json({ ok: true, sent: 0 });
    const o = data.order;
    const pairs = `${o.pairs} ${o.pairs === 1 ? "pair" : "pairs"}`;
    const pay = o.method === "cod" ? "cash on delivery" : "paid by card";
    const { sent, gone } = await sendPush(data.subs, {
      title: `New order ${o.number}`,
      body: `${o.name}${o.governorate ? `, ${o.governorate}` : ""}. ${pairs}, ${formatMoney(Number(o.total))}, ${pay}.${o.refused ? ` Refused ${o.refused} ${o.refused === 1 ? "order" : "orders"} before: call to confirm.` : ""}`,
      url: `/admin/orders/${o.number}`,
      tag: o.number
    });
    await forget(gone);
    return Response.json({ ok: true, sent });
  } catch (e) {
    console.error("New-order push failed", e instanceof Error ? e.message : e);
    return Response.json({ ok: false }, { status: 502 });
  }
}
