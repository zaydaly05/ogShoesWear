import Link from "next/link";
import ShoeArt from "./ShoeArt";
import { PRODUCTS, categoryLabel, getProduct } from "@/lib/products";

const TILES: [string, string, string][] = [
  ["lifestyle", "og-street-low", "#FFF6E0"],
  ["running", "og-runner-x", "#CFF0FA"],
  ["basketball", "og-court-pro", "#FFF200"],
  ["kids", "og-mini-high", "#FFD6DC"]
];

export default function CategoryTiles() {
  return (
    <section className="categories" aria-labelledby="cat-title">
      <div className="section-head"><h2 id="cat-title">Shop by style</h2></div>
      <div className="cat-grid">
        {TILES.map(([cat, pid, bg]) => (
          <Link key={cat} className="cat-tile" href={`/?style=${cat}#shop`} scroll={false} style={{ "--tile": bg } as React.CSSProperties}>
            <div>
              <h3>{categoryLabel(cat)}</h3>
              <p>{PRODUCTS.filter(p => p.category === cat).length} styles</p>
            </div>
            <ShoeArt product={getProduct(pid)!} />
          </Link>
        ))}
      </div>
    </section>
  );
}
