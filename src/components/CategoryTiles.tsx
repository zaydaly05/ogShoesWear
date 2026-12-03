import Link from "next/link";
import ShoeArt from "./ShoeArt";
import { categoryLabel, type Category, type Product } from "@/lib/products";

const TILES: [Category, string][] = [
  ["lifestyle", "#FFF6E0"],
  ["running", "#CFF0FA"],
  ["basketball", "#FFF200"],
  ["kids", "#FFD6DC"]
];

/** Preferred cover shoe per style; falls back to the first shoe in that style. */
const COVER: Record<string, string> = { lifestyle: "og-street-low", running: "og-runner-x", basketball: "og-court-pro", kids: "og-mini-high" };

export default function CategoryTiles({ products }: { products: Product[] }) {
  const tiles = TILES.map(([cat, bg]) => {
    const list = products.filter(p => p.category === cat);
    return { cat, bg, count: list.length, cover: list.find(p => p.id === COVER[cat]) ?? list[0] };
  }).filter(t => t.count > 0);
  if (!tiles.length) return null;
  return (
    <section className="categories" aria-labelledby="cat-title">
      <div className="section-head"><h2 id="cat-title">Shop by style</h2></div>
      <div className="cat-grid">
        {tiles.map(t => (
          <Link key={t.cat} className="cat-tile" href={`/shop?style=${t.cat}`} style={{ "--tile": t.bg } as React.CSSProperties}>
            <div>
              <h3>{categoryLabel(t.cat)}</h3>
              <p>{t.count} {t.count === 1 ? "style" : "styles"}</p>
            </div>
            {t.cover && <ShoeArt product={t.cover} />}
          </Link>
        ))}
      </div>
    </section>
  );
}
