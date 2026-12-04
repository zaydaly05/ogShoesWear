import { sendPush, type PushSub, type PushMessage } from "@/lib/push";
import { PUSH_SECRET, forget, readAlert, rpc } from "@/lib/push-route";
import { i18n } from "@/lib/i18n";

/*
 * Called by the database (pg_net) when a signed-in customer's order is confirmed,
 * shipped, delivered or cancelled. Tells their phones, in the language they use.
 */
interface Order { number: string; status: string; firstName: string; total: number; method: string; paid: boolean; carrier: string | null; tracking: string | null }

function message(o: Order, locale: "en" | "ar"): PushMessage | null {
  const url = `/account/orders/${o.number}`;
  const tag = `order-${o.number}`;
  const cash = o.method === "cod" && !o.paid;
  const money = i18n(locale).money(Number(o.total));
  if (locale === "ar") {
    switch (o.status) {
      case "confirmed": return { title: `تم تأكيد طلبك ${o.number}`, body: `شكرًا يا ${o.firstName}. بنجهّز طلبك وهنبلّغك أول ما يتشحن.`, url, tag };
      case "shipped": return { title: "طلبك في الطريق", body: `طلب ${o.number} اتشحن${o.carrier ? ` مع ${o.carrier}` : ""}${o.tracking ? `، رقم التتبع ${o.tracking}` : ""}.${cash ? ` جهّز ${money} للمندوب.` : ""}`, url, tag };
      case "delivered": return { title: "تم التوصيل", body: `طلب ${o.number} وصل. استمتع بالجوز الجديد! محتاج مقاس تاني؟ عندك 14 يوم للاستبدال.`, url, tag };
      case "cancelled": return { title: `تم إلغاء طلب ${o.number}`, body: o.paid ? "هنرجّع فلوسك على الكارت، وممكن تاخد كام يوم علشان تظهر." : "لو ده حصل بالغلط، كلّمنا على واتساب.", url, tag };
    }
    return null;
  }
  switch (o.status) {
    case "confirmed": return { title: `Order ${o.number} confirmed`, body: `Thanks, ${o.firstName}. We're packing your pairs and will tell you when they ship.`, url, tag };
    case "shipped": return { title: "Your order is on its way", body: `${o.number} has shipped${o.carrier ? ` with ${o.carrier}` : ""}${o.tracking ? `, tracking ${o.tracking}` : ""}.${cash ? ` Have ${money} ready for the courier.` : ""}`, url, tag };
    case "delivered": return { title: "Delivered", body: `${o.number} has arrived. Enjoy your new pairs! Need another size? You have 14 days to exchange.`, url, tag };
    case "cancelled": return { title: `Order ${o.number} cancelled`, body: o.paid ? "We'll refund your card. It can take a few days to show." : "If this is a mistake, message us on WhatsApp.", url, tag };
  }
  return null;
}

export async function POST(req: Request) {
  const alert = await readAlert(req);
  if (alert instanceof Response) return alert;
  try {
    const data = await rpc<{ order: Order; subs: (PushSub & { locale: "en" | "ar" })[] } | null>(
      "push_order_payload", { p_secret: PUSH_SECRET, p_alert: alert });
    if (!data || data.subs.length === 0) return Response.json({ ok: true, sent: 0 });
    let sent = 0;
    const gone: string[] = [];
    for (const locale of ["en", "ar"] as const) {
      const msg = message(data.order, locale);
      const subs = data.subs.filter(s => (s.locale === "ar" ? "ar" : "en") === locale);
      if (!msg || !subs.length) continue;
      const r = await sendPush(subs, msg);
      sent += r.sent; gone.push(...r.gone);
    }
    await forget(gone);
    return Response.json({ ok: true, sent });
  } catch (e) {
    console.error("Order-update push failed", e instanceof Error ? e.message : e);
    return Response.json({ ok: false }, { status: 502 });
  }
}
