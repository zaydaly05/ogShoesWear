import { ImageResponse } from "next/og";
import { SneakerSvg } from "@/components/Sneaker";
import { getAllProducts } from "@/lib/catalog";
import { tint } from "@/lib/products";

/*
 * A square picture of one colour of a shoe, for Google Shopping and link previews.
 * A colour with an uploaded photo sends its photo instead.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; ci: string }> }) {
  const { id, ci } = await params;
  const p = (await getAllProducts("en")).find(x => x.id === id);
  const i = Number(ci.replace(/\.png$/, ""));
  const cw = p && Number.isInteger(i) ? p.colorways[i] : undefined;
  if (!p || !cw) return new Response("Not found", { status: 404 });
  if (cw.image) return Response.redirect(cw.image, 302);


  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFFFFF" }}>
        <div style={{ position: "absolute", width: 980, height: 980, borderRadius: 490, background: tint(cw.colors[0]), display: "flex" }} />
        {SneakerSvg({ colors: cw.colors, silhouette: p.silhouette, sticker: false, clipId: "shoe", width: 1080, height: 637 })}
      </div>
    ),
    { width: 1200, height: 1200, headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } }
  );
}
