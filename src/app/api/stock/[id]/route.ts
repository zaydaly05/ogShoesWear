import { getStock } from "@/lib/db";
import { getCatalogProduct } from "@/lib/catalog";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await getCatalogProduct((await params).id);
  if (!p) return Response.json({ error: "Not found" }, { status: 404 });
  const stock = await getStock(p);
  return Response.json({ stock }, {
    headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" }
  });
}
