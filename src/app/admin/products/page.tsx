import Link from "next/link";
import Sneaker from "@/components/Sneaker";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { PALETTE_KEYS, categoryLabel, type Palette, type Silhouette } from "@/lib/products";

export const metadata = { title: "Products" };

interface Row {
  id: string; name: string; slug: string; status: string; base_price: number; compare_at_price: number | null; silhouette: Silhouette; sizes: number[];
  category: { slug: string } | null;
  colorways: { color_name: string; palette: Record<string, string> | null; is_active: boolean; sort_order: number;
    images: { image_url: string }[]; variants: { size_eu: number; stock_qty: number; reserved_qty: number; low_stock_threshold: number }[] }[];
}

const STATUS: Record<string, string> = { active: "On sale", archived: "Hidden", draft: "Draft" };

export default async function AdminProducts() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("products")
    .select("id, name, slug, status, base_price, compare_at_price, silhouette, sizes, category:categories(slug), colorways:product_colorways(color_name, palette, is_active, sort_order, images:product_images(image_url), variants:product_variants(size_eu, stock_qty, reserved_qty, low_stock_threshold))")
    .order("sort_order").order("created_at");
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <header className="page-head">
        <h1>Products</h1>
        <Link className="btn btn-primary btn-small" href="/admin/products/new">Add a shoe</Link>
      </header>
      {error && <p className="notice notice-error">Products couldn&apos;t load. Refresh the page.</p>}
      <ul className="admin-products">
        {rows.map(p => {
          const cws = p.colorways.filter(c => c.is_active).sort((a, b) => a.sort_order - b.sort_order);
          const sizes = p.sizes.map(Number);
          const vars = cws.flatMap(c => c.variants.filter(v => sizes.includes(Number(v.size_eu))));
          const shelf = vars.reduce((s, v) => s + v.stock_qty, 0);
          const avail = vars.reduce((s, v) => s + v.stock_qty - v.reserved_qty, 0);
          const low = vars.filter(v => v.stock_qty - v.reserved_qty <= v.low_stock_threshold).length;
          const first = cws[0];
          return (
            <li key={p.id}>
              <Link href={`/admin/products/${p.id}`} className="admin-product">
                <span className="thumb">
                  {first?.images[0] ? <img src={first.images[0].image_url} alt="" loading="lazy" /> :
                    first?.palette ? <Sneaker colors={PALETTE_KEYS.map(k => first.palette![k]) as Palette} silhouette={p.silhouette} /> : null}
                </span>
                <span><strong>{p.name}</strong><br /><small>{categoryLabel(p.category?.slug ?? "")}, {cws.length} {cws.length === 1 ? "colour" : "colours"}</small></span>
                <span>{formatMoney(Number(p.base_price))}{p.compare_at_price && <><br /><small><s>{formatMoney(Number(p.compare_at_price))}</s></small></>}</span>
                <span>{shelf} on shelf<br /><small>{avail} available</small></span>
                <span>
                  <span className="status-pill" data-status={p.status === "active" ? "confirmed" : "cancelled"}>{STATUS[p.status] ?? p.status}</span>
                  {low > 0 && <><br /><small className="text-warn">{low} {low === 1 ? "size" : "sizes"} low</small></>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
