import Link from "next/link";
import Hero from "@/components/Hero";
import CategoryTiles from "@/components/CategoryTiles";
import ProductCard from "@/components/ProductCard";
import Newsletter from "@/components/Newsletter";
import { Promises } from "@/components/Sections";
import { getCatalog } from "@/lib/catalog";
import { SITE_URL, STORE } from "@/lib/config";

export default async function Home() {
  const products = await getCatalog();
  const featured = [...products.filter(p => p.badge), ...products.filter(p => !p.badge)].slice(0, 4);
  const listLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/shoes/${p.id}`, name: p.name }))
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(listLd) }} />
      <Hero />
      <CategoryTiles products={products} />
      {featured.length > 0 && (
        <section className="shop featured" aria-labelledby="featured-title">
          <div className="section-head">
            <h2 id="featured-title">Popular right now</h2>
            <Link className="btn btn-ghost btn-small" href="/shop">See all {products.length} styles</Link>
          </div>
          <ul className="product-grid">{featured.map(p => <ProductCard key={p.id} p={p} />)}</ul>
        </section>
      )}
      <Promises />
      <Newsletter />
    </>
  );
}

export const metadata = { alternates: { canonical: "/" }, title: { absolute: `OG Shoeswear by Osama Ghanem | Sneakers and everyday shoes online` }, description: `Shop sneakers and everyday shoes from ${STORE.name}.` };
