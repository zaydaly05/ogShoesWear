import { getCatalog } from "@/lib/catalog";
import { getShippingRates } from "@/lib/shipping";
import { sizesFor } from "@/lib/products";
import { SITE_URL, STORE } from "@/lib/config";

/*
 * Product feed for Google Merchant Center (free listings on the Shopping tab).
 * One item per shoe, colour and size, with live price and stock. Google fetches it once a day.
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

interface Variant { sku: string; colorway_id: string; size_eu: number; stock_qty: number; reserved_qty: number; price_override: number | null }

const esc = (s: string) => s.replace(/[<>&'"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!)
  // Characters XML 1.0 doesn't allow
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
const money = (n: number) => `${n.toFixed(2)} ${STORE.currency.toUpperCase()}`;
const abs = (u: string) => (u.startsWith("http") ? u : `${SITE_URL}${u.startsWith("/") ? "" : "/"}${u}`);
const tag = (name: string, value: string | number | undefined | null) => (value === undefined || value === null || value === "" ? "" : `<g:${name}>${esc(String(value))}</g:${name}>`);

const GENDER: Record<string, string> = { men: "male", women: "female", unisex: "unisex", kids: "unisex" };

export async function GET() {
  const [products, rates] = await Promise.all([getCatalog("en"), getShippingRates()]);
  let variants: Variant[] = [];
  if (URL && KEY) {
    const res = await fetch(`${URL}/rest/v1/product_variants?select=sku,colorway_id,size_eu,stock_qty,reserved_qty,price_override`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      next: { revalidate: 600, tags: ["stock"] },
      signal: AbortSignal.timeout(8000)
    }).catch(() => null);
    // Better no answer than a feed that says everything is sold out: Google retries later.
    if (!res?.ok) return new Response("Stock couldn't load", { status: 503, headers: { "Retry-After": "600" } });
    variants = await res.json();
  }
  const maxFee = Math.max(STORE.shippingFee, ...Object.values(rates));

  const items: string[] = [];
  for (const p of products) {
    p.colorways.forEach((cw, ci) => {
      for (const size of sizesFor(p)) {
        const v = variants.find(x => x.colorway_id === cw.id && Number(x.size_eu) === size);
        if (!v) continue;
        const available = Math.max(0, v.stock_qty - v.reserved_qty);
        const price = v.price_override != null ? Number(v.price_override) : p.price;
        const onSale = v.price_override == null && p.compareAt && p.compareAt > p.price;
        const images: string[] = cw.images?.length ? cw.images : [`/shoes/${p.id}/image/${ci}`];
        const q = new URLSearchParams({ ...(ci ? { c: String(ci) } : {}), size: String(size) });
        items.push([
          "<item>",
          tag("id", v.sku),
          tag("item_group_id", p.id),
          `<title>${esc(`${p.name}, ${cw.name}, EU ${size}`)}</title>`,
          `<description>${esc([p.description, ...p.features.map(f => `${f}.`)].join(" "))}</description>`,
          `<link>${esc(`${SITE_URL}/shoes/${p.id}?${q}`)}</link>`,
          tag("image_link", abs(images[0])),
          ...images.slice(1, 10).map(u => tag("additional_image_link", abs(u))),
          tag("availability", available > 0 ? "in_stock" : "out_of_stock"),
          tag("price", money(onSale ? p.compareAt! : price)),
          onSale ? tag("sale_price", money(p.price)) : "",
          tag("brand", STORE.shortName),
          tag("condition", "new"),
          tag("identifier_exists", "no"),
          tag("google_product_category", "187"),
          tag("product_type", `Shoes > ${p.category[0].toUpperCase()}${p.category.slice(1)}`),
          tag("gender", GENDER[p.gender] ?? "unisex"),
          tag("age_group", p.gender === "kids" || p.category === "kids" ? "kids" : "adult"),
          tag("color", cw.name),
          tag("size", size),
          tag("size_system", "EU"),
          `<g:shipping><g:country>EG</g:country><g:price>${money(price >= STORE.freeShippingOver ? 0 : maxFee)}</g:price></g:shipping>`,
          "</item>"
        ].filter(Boolean).join(""));
      }
    });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${esc(STORE.name)}</title>
<link>${SITE_URL}</link>
<description>${esc(`${STORE.name}: shoes delivered across Egypt`)}</description>
${items.join("\n")}
</channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
