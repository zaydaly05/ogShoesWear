import Link from "next/link";
import ShoeArt from "./ShoeArt";
import type { Category, Product } from "@/lib/products";
import { getI18n } from "@/lib/i18n-server";

const TILES: [Category, string][] = [
  ["lifestyle", "#FFF6E0"],
  ["running", "#CFF0FA"],
  ["basketball", "#FFF200"],
  ["kids", "#FFD6DC"]
];

/** Preferred cover shoe per style; falls back to the first shoe in that style. */
const COVER: Record<string, string> = { lifestyle: "og-street-low", running: "og-runner-x", basketball: "og-court-pro", kids: "og-mini-high" };

export default async function CategoryTiles({ products }: { products: Product[] }) {
  const { t, cat } = await getI18n();
  const tiles = TILES.map(([c, bg]) => {
    const list = products.filter(p => p.category === c);
    return { cat: c, bg, count: list.length, cover: list.find(p => p.id === COVER[c]) ?? list[0] };
  }).filter(x => x.count > 0);
  if (!tiles.length) return null;
  return (
    <section className="categories" aria-labelledby="cat-title">
      <div className="section-head"><h2 id="cat-title">{t.home.byStyle}</h2></div>
      <div className="cat-grid">
        {tiles.map(tile => (
          <Link key={tile.cat} className="cat-tile" href={`/shop?style=${tile.cat}`} style={{ "--tile": tile.bg } as React.CSSProperties}>
            <div>
              <h3>{cat(tile.cat)}</h3>
              <p>{t.styles(tile.count)}</p>
            </div>
            {tile.cover && <ShoeArt product={tile.cover} />}
          </Link>
        ))}
      </div>
    </section>
  );
}
