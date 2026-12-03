import "server-only";
import { FALLBACK_PRODUCTS, PALETTE_KEYS, type Category, type Gender, type Palette, type Product, type Silhouette } from "./products";

/*
 * The catalogue lives in Supabase. Pages read it through Next's data cache
 * (tag "catalog"), so shop pages stay fast and an admin save refreshes them
 * at once with updateTag("catalog").
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

interface Row {
  id: string; slug: string; name: string; description: string; gender: Gender; silhouette: Silhouette;
  features: string[]; base_price: number; compare_at_price: number | null; badge: string | null;
  status: string; sizes: number[]; category: { slug: Category } | null;
  colorways: { id: string; color_name: string; palette: Record<string, string> | null; sort_order: number; is_active: boolean;
    images: { image_url: string; sort_order: number }[] }[];
}

const SELECT = "id,slug,name,description,gender,silhouette,features,base_price,compare_at_price,badge,status,sizes,sort_order,created_at," +
  "category:categories(slug),colorways:product_colorways(id,color_name,palette,sort_order,is_active,images:product_images(image_url,sort_order))";

function toProduct(r: Row): Product | null {
  const colorways = r.colorways
    .filter(c => c.is_active && c.palette)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(c => {
      const images = [...c.images].sort((a, b) => a.sort_order - b.sort_order).map(i => i.image_url);
      return { id: c.id, name: c.color_name, colors: PALETTE_KEYS.map(k => c.palette![k] ?? "#FFFFFF") as Palette, image: images[0], images };
    });
  if (!colorways.length || !r.category) return null;
  return {
    id: r.slug, uuid: r.id, name: r.name, category: r.category.slug, gender: r.gender, silhouette: r.silhouette,
    price: Number(r.base_price), compareAt: r.compare_at_price ? Number(r.compare_at_price) : undefined,
    badge: r.badge ?? undefined, description: r.description, features: r.features,
    sizes: r.sizes.map(Number), colorways, hidden: r.status !== "active"
  };
}

/** Every shoe customers can reach: listed ones plus hidden ones (so old links and bags still render). */
export async function getAllProducts(): Promise<Product[]> {
  if (!URL || !KEY) return FALLBACK_PRODUCTS;
  try {
    const res = await fetch(`${URL}/rest/v1/products?select=${SELECT}&status=in.(active,archived)&order=sort_order,created_at`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      next: { revalidate: 300, tags: ["catalog"] },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error(`catalog HTTP ${res.status}`);
    const rows = (await res.json()) as Row[];
    return rows.map(toProduct).filter((p): p is Product => p !== null);
  } catch (e) {
    console.error("Catalogue fetch failed, using the built-in list", e instanceof Error ? e.message : e);
    return FALLBACK_PRODUCTS;
  }
}

/** Shoes on sale in the shop. */
export const getCatalog = async () => (await getAllProducts()).filter(p => !p.hidden);

export const getCatalogProduct = async (slug: string) => (await getAllProducts()).find(p => p.id === slug);
