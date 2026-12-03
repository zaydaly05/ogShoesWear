import Link from "next/link";
import Hero from "@/components/Hero";
import CategoryTiles from "@/components/CategoryTiles";
import ProductCard from "@/components/ProductCard";
import Newsletter from "@/components/Newsletter";
import { Promises } from "@/components/Sections";
import { getCatalog } from "@/lib/catalog";
import { getI18n } from "@/lib/i18n-server";
import { SITE_URL } from "@/lib/config";

export default async function Home() {
  const { t, locale } = await getI18n();
  const products = await getCatalog(locale);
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
            <h2 id="featured-title">{t.home.popular}</h2>
            <Link className="btn btn-ghost btn-small" href="/shop">{t.home.seeAll(products.length)}</Link>
          </div>
          <ul className="product-grid">{featured.map(p => <ProductCard key={p.id} p={p} />)}</ul>
        </section>
      )}
      <Promises />
      <Newsletter />
    </>
  );
}

export async function generateMetadata() {
  const { t } = await getI18n();
  return { alternates: { canonical: "/" }, title: { absolute: t.meta.title }, description: t.meta.description };
}
