import "server-only";
import type { Locale } from "./i18n";
import { FALLBACK_PRODUCTS, PALETTE_KEYS, type Category, type Gender, type Palette, type Product, type Silhouette } from "./products";

/*
 * The catalogue lives in Supabase. Pages read it through Next's data cache
 * (tag "catalog"), so shop pages stay fast and an admin save refreshes them
 * at once with updateTag("catalog").
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

interface Row {
  id: string; slug: string; name: string; description: string; name_ar: string | null; description_ar: string | null; features_ar: string[] | null; gender: Gender; silhouette: Silhouette;
  features: string[]; base_price: number; compare_at_price: number | null; badge: string | null;
  status: string; sizes: number[]; category: { slug: Category } | null;
  colorways: { id: string; color_name: string; color_name_ar: string | null; palette: Record<string, string> | null; sort_order: number; is_active: boolean;
    images: { image_url: string; sort_order: number }[] }[];
}

const SELECT = "id,slug,name,description,name_ar,description_ar,features_ar,gender,silhouette,features,base_price,compare_at_price,badge,status,sizes,sort_order,created_at," +
  "category:categories(slug),colorways:product_colorways(id,color_name,color_name_ar,palette,sort_order,is_active,images:product_images(image_url,sort_order))";

function toProduct(r: Row, locale: Locale): Product | null {
  const ar = locale === "ar";
  const colorways = r.colorways
    .filter(c => c.is_active && c.palette)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(c => {
      const images = [...c.images].sort((a, b) => a.sort_order - b.sort_order).map(i => i.image_url);
      return { id: c.id, name: (ar && c.color_name_ar) || c.color_name, colors: PALETTE_KEYS.map(k => c.palette![k] ?? "#FFFFFF") as Palette, image: images[0], images };
    });
  if (!colorways.length || !r.category) return null;
  return {
    id: r.slug, uuid: r.id, name: (ar && r.name_ar) || r.name, category: r.category.slug, gender: r.gender, silhouette: r.silhouette,
    price: Number(r.base_price), compareAt: r.compare_at_price ? Number(r.compare_at_price) : undefined,
    badge: r.badge ?? undefined,
    description: (ar && r.description_ar) || r.description,
    features: ar && r.features_ar?.length ? r.features_ar : r.features,
    sizes: r.sizes.map(Number), colorways, hidden: r.status !== "active"
  };
}

/** Star ratings from approved reviews, by product id. Refreshed when the admin approves or hides a review (tag "reviews"). */
async function getRatings(): Promise<Record<string, { average: number; count: number }>> {
  try {
    const res = await fetch(`${URL}/rest/v1/product_ratings?select=product_id,average,count`, {
      headers: { apikey: KEY!, Authorization: `Bearer ${KEY}` },
      next: { revalidate: 300, tags: ["reviews"] },
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) throw new Error(`ratings HTTP ${res.status}`);
    const rows = (await res.json()) as { product_id: string; average: number; count: number }[];
    return Object.fromEntries(rows.map(r => [r.product_id, { average: Number(r.average), count: r.count }]));
  } catch (e) {
    console.error("Ratings fetch failed", e instanceof Error ? e.message : e);
    return {};
  }
}

export interface Review { id: string; rating: number; fit: string | null; comment: string | null; name: string | null; reply: string | null; date: string }

/** Approved reviews for one shoe, newest first. */
export async function getReviews(productUuid: string): Promise<Review[]> {
  if (!URL || !KEY) return [];
  try {
    const res = await fetch(`${URL}/rest/v1/reviews?select=id,rating,fit_feedback,comment,display_name,admin_response,created_at` +
      `&product_id=eq.${encodeURIComponent(productUuid)}&is_approved=is.true&order=created_at.desc&limit=60`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      next: { revalidate: 300, tags: ["reviews"] },
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) throw new Error(`reviews HTTP ${res.status}`);
    const rows = (await res.json()) as { id: string; rating: number; fit_feedback: string | null; comment: string | null; display_name: string | null; admin_response: string | null; created_at: string }[];
    return rows.map(r => ({ id: r.id, rating: r.rating, fit: r.fit_feedback, comment: r.comment, name: r.display_name, reply: r.admin_response, date: r.created_at }));
  } catch (e) {
    console.error("Reviews fetch failed", e instanceof Error ? e.message : e);
    return [];
  }
}

/** Every shoe customers can reach: listed ones plus hidden ones (so old links and bags still render). */
export async function getAllProducts(locale: Locale = "en"): Promise<Product[]> {
  if (!URL || !KEY) return FALLBACK_PRODUCTS;
  try {
    const res = await fetch(`${URL}/rest/v1/products?select=${SELECT}&status=in.(active,archived)&order=sort_order,created_at`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      next: { revalidate: 300, tags: ["catalog"] },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error(`catalog HTTP ${res.status}`);
    const rows = (await res.json()) as Row[];
    const ratings = await getRatings();
    return rows.map(r => toProduct(r, locale)).filter((p): p is Product => p !== null)
      .map(p => (ratings[p.uuid!] ? { ...p, rating: ratings[p.uuid!] } : p));
  } catch (e) {
    console.error("Catalogue fetch failed, using the built-in list", e instanceof Error ? e.message : e);
    return FALLBACK_PRODUCTS;
  }
}

/** Shoes on sale in the shop. */
export const getCatalog = async (locale: Locale = "en") => (await getAllProducts(locale)).filter(p => !p.hidden);

export const getCatalogProduct = async (slug: string, locale: Locale = "en") => (await getAllProducts(locale)).find(p => p.id === slug);
