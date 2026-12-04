import { sendPush, type PushSub } from "@/lib/push";
import { PUSH_SECRET, forget, readAlert, rpc } from "@/lib/push-route";

/*
 * Called by the database (pg_net) when a size's stock changes in a way worth knowing:
 * down to its low-stock level or sold out (to the admin's phones), or back on sale
 * (to customers who asked to be told).
 */
interface Item { id: string; name: string; nameAr: string | null; colour: string; colourAr: string | null; size: number; slug: string; available: number; kind: "low" | "out" | "back"; ci: number }

const eu = (n: number) => String(Number(n));

export async function POST(req: Request) {
  const alert = await readAlert(req);
  if (alert instanceof Response) return alert;
  try {
    const data = await rpc<{ item: Item; subs: (PushSub & { locale?: "en" | "ar" })[] } | null>(
      "push_stock_payload", { p_secret: PUSH_SECRET, p_alert: alert });
    if (!data || data.subs.length === 0) return Response.json({ ok: true, sent: 0 });
    const it = data.item;
    const label = `${it.name}, ${it.colour}, EU ${eu(it.size)}`;
    const tag = `stock-${it.slug}-${it.ci}-${eu(it.size)}`;
    let sent = 0;
    const gone: string[] = [];

    if (it.kind === "back") {
      const url = `/shoes/${it.slug}?${it.ci ? `c=${it.ci}&` : ""}size=${eu(it.size)}`;
      for (const locale of ["en", "ar"] as const) {
        const subs = data.subs.filter(s => (s.locale ?? "en") === locale);
        const r = await sendPush(subs, locale === "ar"
          ? { title: `${it.nameAr || it.name} متوفر من جديد`, body: `مقاس ${eu(it.size)} باللون ${it.colourAr || it.colour} رجع. اطلب جوزك قبل ما يخلص.`, url, tag }
          : { title: `${it.name} is back`, body: `${it.colour}, EU ${eu(it.size)} is back in stock. Get your pair before it goes again.`, url, tag });
        sent += r.sent; gone.push(...r.gone);
      }
    } else {
      const r = await sendPush(data.subs, it.kind === "out"
        ? { title: "Sold out", body: `${label}: sold out. Tap to restock it.`, url: `/admin/products/${it.id}`, tag }
        : { title: "Running low", body: `${label}: ${it.available} left.`, url: `/admin/products/${it.id}`, tag });
      sent = r.sent; gone.push(...r.gone);
    }
    await forget(gone);
    return Response.json({ ok: true, sent });
  } catch (e) {
    console.error("Stock push failed", e instanceof Error ? e.message : e);
    return Response.json({ ok: false }, { status: 502 });
  }
}
