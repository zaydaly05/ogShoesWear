import Link from "next/link";
import { notFound } from "next/navigation";
import ProductEditor, { type EditorColorway } from "@/components/admin/ProductEditor";
import { createClient } from "@/lib/supabase/server";
import { PALETTE_KEYS, type Silhouette } from "@/lib/products";

export const metadata = { title: "Edit shoe" };

interface Row {
  id: string; name: string; slug: string; status: "active" | "archived" | "draft"; first_activated_at: string | null;
  gender: string; silhouette: Silhouette; base_price: number; compare_at_price: number | null; badge: string | null;
  description: string; features: string[]; name_ar: string | null; description_ar: string | null; features_ar: string[] | null; sizes: number[]; category: { slug: string } | null;
  colorways: { id: string; color_name: string; color_name_ar: string | null; palette: Record<string, string> | null; sort_order: number; is_active: boolean;
    images: { image_url: string; alt_text: string; sort_order: number }[];
    variants: { size_eu: number; stock_qty: number; reserved_qty: number; low_stock_threshold: number }[] }[];
}

const sizeKey = (n: number) => String(Number(n));

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("products")
    .select("id, name, slug, status, first_activated_at, gender, silhouette, base_price, compare_at_price, badge, description, features, name_ar, description_ar, features_ar, sizes, category:categories(slug), colorways:product_colorways(id, color_name, color_name_ar, palette, sort_order, is_active, images:product_images(image_url, alt_text, sort_order), variants:product_variants(size_eu, stock_qty, reserved_qty, low_stock_threshold))")
    .eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = data as unknown as Row;
  const cws = p.colorways.filter(c => c.is_active).sort((a, b) => a.sort_order - b.sort_order);
  const colorways: EditorColorway[] = cws.map(c => ({
    id: c.id, key: c.id, name: c.color_name, nameAr: c.color_name_ar ?? "",
    palette: Object.fromEntries(PALETTE_KEYS.map(k => [k, (c.palette?.[k] ?? "#FFFFFF").toUpperCase()])) as EditorColorway["palette"],
    images: [...c.images].sort((a, b) => a.sort_order - b.sort_order).map(i => ({ url: i.image_url, alt: i.alt_text })),
    stock: Object.fromEntries(c.variants.map(v => [sizeKey(v.size_eu), v.stock_qty])),
    reserved: Object.fromEntries(c.variants.map(v => [sizeKey(v.size_eu), v.reserved_qty]))
  }));
  const lowStock = cws[0]?.variants[0]?.low_stock_threshold ?? 2;
  const { saved } = await searchParams;

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb"><ol><li><Link href="/admin/products">Products</Link></li><li aria-current="page">{p.name}</li></ol></nav>
      <header className="page-head">
        <h1>{p.name}</h1>
        <Link className="btn btn-ghost btn-small" href={`/shoes/${p.slug}`} target="_blank">View in shop</Link>
      </header>
      {saved && <p className="notice" role="status">Shoe created. It&apos;s in the shop now if its status is On sale.</p>}
      <ProductEditor key={p.id} initial={{
        id: p.id, name: p.name, slug: p.slug, slugLocked: !!p.first_activated_at, category: p.category?.slug ?? "lifestyle",
        gender: p.gender, silhouette: p.silhouette, price: Number(p.base_price), compareAt: p.compare_at_price ? Number(p.compare_at_price) : "",
        badge: p.badge ?? "", description: p.description, features: p.features.join("\n"),
        nameAr: p.name_ar ?? "", descriptionAr: p.description_ar ?? "", featuresAr: (p.features_ar ?? []).join("\n"),
        sizes: p.sizes.map(Number), status: p.status, lowStock, colorways
      }} />
    </>
  );
}
