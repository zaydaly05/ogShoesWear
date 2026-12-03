import { getStock } from "@/lib/db";
import { getProduct } from "@/lib/products";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getProduct(id)) return Response.json({ error: "Not found" }, { status: 404 });
  const stock = await getStock(id);
  return Response.json({ stock }, {
    headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" }
  });
}
