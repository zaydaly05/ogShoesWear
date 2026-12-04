import { getSessionUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { STATUS_LABEL, statusLabel } from "@/lib/orders";

/*
 * Orders as a spreadsheet (CSV that opens in Excel or Google Sheets), using the
 * same filters as the Orders page. One row per order.
 */
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PAGE = 1000;

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // Quote everything; neutralise leading = + - @ so a spreadsheet never runs a name or note as a formula.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

const cairo = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false
});
// Spaced like 010 1234 5678 so spreadsheets keep the leading 0 instead of reading a number.
const phone = (p: string) => /^0\d{10}$/.test(p) ? `${p.slice(0, 3)} ${p.slice(3, 7)} ${p.slice(7)}` : p;
const when = (iso: string) => cairo.format(new Date(iso)).replace(",", "");

interface Row {
  order_number: string; created_at: string; status: string; payment_method: string;
  customer_name: string; customer_phone: string; customer_email: string | null;
  shipping_address_snapshot: { governorate?: string; city?: string; address?: string };
  subtotal: number; shipping_cost: number; discount_amount: number; credit_amount: number; total_amount: number;
  promotion: { code: string } | null;
  order_items: { product_name_snapshot: string; size_color_snapshot: string; quantity: number }[];
  payments: { provider: string; status: string }[];
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user?.isAdmin) return new Response("Only the store admin can download orders.", { status: 403 });

  const sp = new URL(req.url).searchParams;
  const status = sp.get("status") ?? "", method = sp.get("method") ?? "";
  const from = DATE.test(sp.get("from") ?? "") ? sp.get("from")! : "";
  const to = DATE.test(sp.get("to") ?? "") ? sp.get("to")! : "";

  const supabase = await createClient();
  const rows: Row[] = [];
  for (let page = 0; page < 20; page++) {
    let q = supabase.from("orders")
      .select("order_number, created_at, status, payment_method, customer_name, customer_phone, customer_email, shipping_address_snapshot, subtotal, shipping_cost, discount_amount, credit_amount, total_amount, promotion:promotions(code), order_items(product_name_snapshot, size_color_snapshot, quantity), payments(provider, status)")
      .order("created_at", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (status in STATUS_LABEL) q = q.eq("status", status);
    else q = q.neq("status", "pending_payment"); // unpaid card checkouts aren't sales
    if (method === "cod" || method === "card") q = q.eq("payment_method", method);
    if (from) q = q.gte("created_at", `${from}T00:00:00+02:00`);
    if (to) q = q.lte("created_at", `${to}T23:59:59+02:00`);
    const { data, error } = await q;
    if (error) return new Response("Orders couldn't load. Try again.", { status: 500 });
    rows.push(...(data as unknown as Row[]));
    if (!data || data.length < PAGE) break;
  }

  const header = ["Order", "Date (Cairo)", "Status", "Payment", "Paid", "Customer", "Phone", "Email", "Governorate", "City", "Address",
    "Items", "Pairs", "Subtotal (EGP)", "Delivery (EGP)", "Discount (EGP)", "Promo code", "Store credit (EGP)", "Total (EGP)"];
  const lines = rows.map(o => [
    o.order_number, when(o.created_at), statusLabel(o.status), o.payment_method === "cod" ? "Cash on delivery" : "Card",
    o.payments.some(p => p.status === "paid") ? "Yes" : "No",
    o.customer_name, phone(o.customer_phone), o.customer_email ?? "",
    o.shipping_address_snapshot?.governorate ?? "", o.shipping_address_snapshot?.city ?? "", o.shipping_address_snapshot?.address ?? "",
    o.order_items.map(i => `${i.quantity} x ${i.product_name_snapshot} (${i.size_color_snapshot})`).join("; "),
    o.order_items.reduce((n, i) => n + i.quantity, 0),
    Number(o.subtotal), Number(o.shipping_cost), Number(o.discount_amount), o.promotion?.code ?? "", Number(o.credit_amount ?? 0), Number(o.total_amount)
  ].map(cell).join(","));

  const name = `og-orders${from ? `-from-${from}` : ""}${to ? `-to-${to}` : ""}.csv`;
  // The byte-order mark makes Excel read Arabic names correctly.
  return new Response("﻿" + [header.map(cell).join(","), ...lines].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store"
    }
  });
}
