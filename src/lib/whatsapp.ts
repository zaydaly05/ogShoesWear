import { SITE_URL, STORE } from "./config";

/** 01xxxxxxxxx → 201xxxxxxxxx, the form wa.me needs. */
export const waNumber = (phone: string) => phone.replace(/[^\d]/g, "").replace(/^0(?=1)/, "20");

export const waLink = (phone: string, text: string) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;

/** Arabic name or address: write to the customer in Arabic. */
export const looksArabic = (...s: (string | null | undefined)[]) => /[؀-ۿ]/.test(s.filter(Boolean).join(" "));

const egp = (n: number, ar: boolean) => {
  const v = Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return ar ? `${v} جنيه` : `EGP ${v}`;
};
const first = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export interface ConfirmInput {
  name: string; number: string; lines: string[]; total: number; credit: number; address: string;
}

/** "Please confirm your order" for a new cash order. */
export function confirmMessage(o: ConfirmInput, ar: boolean) {
  if (ar) return [
    `أهلًا ${first(o.name)}، معاك ${STORE.shortName} 👟`,
    `وصلنا طلبك رقم ${o.number}:`,
    ...o.lines.map(l => `• ${l}`),
    o.total > 0 ? `المطلوب عند الاستلام: ${egp(o.total, true)} نقدًا.` : `الطلب مدفوع بالكامل برصيد المتجر، مفيش حاجة تدفعها للمندوب.`,
    `العنوان: ${o.address}`,
    ``,
    `ابعت 1 لتأكيد الطلب، أو 2 لو عايز تلغيه.`
  ].join("\n");
  return [
    `Hi ${first(o.name)}, this is ${STORE.shortName} 👟`,
    `We got your order ${o.number}:`,
    ...o.lines.map(l => `• ${l}`),
    o.total > 0 ? `To pay the courier in cash: ${egp(o.total, false)}.` : `It's fully paid with store credit, so there's nothing to pay the courier.`,
    `Address: ${o.address}`,
    ``,
    `Reply 1 to confirm, or 2 to cancel.`
  ].join("\n");
}

/** "Your order is on the way". */
export function shippedMessage(o: { name: string; number: string; carrier?: string | null; tracking?: string | null; total: number; cod: boolean }, ar: boolean) {
  const track = `${SITE_URL}/account/orders/${o.number}`;
  if (ar) return [
    `أهلًا ${first(o.name)}، طلبك ${o.number} اتشحن وفي الطريق ليك 🚚`,
    o.carrier || o.tracking ? `شركة الشحن: ${o.carrier ?? "-"}${o.tracking ? `، رقم التتبع: ${o.tracking}` : ""}` : "",
    o.cod && o.total > 0 ? `جهّز ${egp(o.total, true)} نقدًا للمندوب.` : "",
    `تابع طلبك: ${track}`
  ].filter(Boolean).join("\n");
  return [
    `Hi ${first(o.name)}, your order ${o.number} is on its way 🚚`,
    o.carrier || o.tracking ? `Courier: ${o.carrier ?? "-"}${o.tracking ? `, tracking number ${o.tracking}` : ""}` : "",
    o.cod && o.total > 0 ? `Please have ${egp(o.total, false)} in cash ready for the courier.` : "",
    `Track it: ${track}`
  ].filter(Boolean).join("\n");
}

/** Sends a gift card or refund credit code. */
export function creditMessage(c: { name?: string | null; code: string; amount: number; expires?: string | null; gift: boolean }, ar: boolean) {
  const shop = `${SITE_URL}/shop`;
  if (ar) return [
    c.name ? `أهلًا ${first(c.name)}،` : `أهلًا،`,
    c.gift ? `ده كارت هدية من ${STORE.shortName} بقيمة ${egp(c.amount, true)} 🎁` : `ده رصيد في ${STORE.shortName} بقيمة ${egp(c.amount, true)} بدل المبلغ المسترد.`,
    `الكود: ${c.code}`,
    `اكتبه في صفحة الدفع تحت "كارت هدية أو رصيد المتجر".${c.expires ? ` صالح لحد ${c.expires}.` : ""}`,
    shop
  ].join("\n");
  return [
    c.name ? `Hi ${first(c.name)},` : `Hi,`,
    c.gift ? `Here's a ${STORE.shortName} gift card worth ${egp(c.amount, false)} 🎁` : `Here's your ${STORE.shortName} store credit of ${egp(c.amount, false)} for your refund.`,
    `Code: ${c.code}`,
    `Enter it at checkout under "Gift card or store credit".${c.expires ? ` Valid until ${c.expires}.` : ""}`,
    shop
  ].join("\n");
}
