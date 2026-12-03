import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductBuy from "@/components/ProductBuy";
import ProductCard from "@/components/ProductCard";
import Price from "@/components/Price";
import { categoryLabel } from "@/lib/products";
import { getAllProducts, getCatalog, getCatalogProduct } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { SITE_URL, STORE } from "@/lib/config";

type Params = { id: string };

export async function generateStaticParams() {
  return (await getAllProducts()).map(p => ({ id: p.id }));
}
// New shoes added in the admin get their page on first visit.
export const dynamicParams = true;
export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await getCatalogProduct((await params).id);
  if (!p) return {};
  if (p.hidden) return { title: `${p.name} (no longer available)`, robots: { index: false } };
  return {
    title: `${p.name}, ${categoryLabel(p.category).toLowerCase()} shoes`,
    description: `${p.description} ${formatMoney(p.price)}. Free delivery over ${formatMoney(STORE.freeShippingOver)}.`,
    alternates: { canonical: `/shoes/${p.id}` }
  };
}

export default async function ProductPage({ params }: { params: Promise<Params> }) {
  const p = await getCatalogProduct((await params).id);
  if (!p) notFound();
  const catalog = await getCatalog();
  const related = catalog.filter(x => x.id !== p.id && x.category === p.category).slice(0, 4);
  const more = related.length ? related : catalog.filter(x => x.id !== p.id).slice(0, 4);

  if (p.hidden) {
    return (
      <div className="product-page">
        <section className="message-page">
          <h1>{p.name} is no longer available</h1>
          <p>We&apos;ve stopped selling this shoe. Have a look at similar styles below.</p>
          <Link className="btn btn-primary" href={`/shop?style=${p.category}`}>Shop {categoryLabel(p.category).toLowerCase()}</Link>
        </section>
        {more.length > 0 && (
          <section className="related" aria-labelledby="related-title">
            <h2 id="related-title">You might also like</h2>
            <ul className="product-grid">{more.map(x => <ProductCard key={x.id} p={x} />)}</ul>
          </section>
        )}
      </div>
    );
  }

  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    sku: p.id,
    brand: { "@type": "Brand", name: STORE.shortName },
    color: p.colorways.map(cw => cw.name).join(", "),
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/shoes/${p.id}`,
      price: p.price,
      priceCurrency: STORE.currency.toUpperCase(),
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition"
    }
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="product-page">
        <nav className="crumbs" aria-label="Breadcrumb">
          <ol>
            <li><Link href="/">Home</Link></li>
            <li><Link href="/shop">Shop</Link></li>
            <li><Link href={`/shop?style=${p.category}`}>{categoryLabel(p.category)}</Link></li>
            <li aria-current="page">{p.name}</li>
          </ol>
        </nav>
        <ProductBuy p={p}>
          <p className="pd-cat">{categoryLabel(p.category)}, {p.gender}</p>
          <h1 className="pd-title">{p.name}</h1>
          <Price p={p} className="pd-price" />
        </ProductBuy>
        <div className="pd-details">
          <div>
            <h2>About this shoe</h2>
            <p className="pd-desc">{p.description}</p>
          </div>
          <div>
            <h2>Details</h2>
            <ul className="pd-features">{p.features.map(f => <li key={f}>{f}</li>)}</ul>
          </div>
          <div>
            <h2>Delivery and returns</h2>
            <p className="pd-desc">Ships within 24 hours. Free delivery over {formatMoney(STORE.freeShippingOver)}. Free returns within 14 days if unworn.</p>
          </div>
        </div>
        <section className="related" aria-labelledby="related-title">
          <h2 id="related-title">You might also like</h2>
          <ul className="product-grid">{more.map(x => <ProductCard key={x.id} p={x} />)}</ul>
        </section>
      </div>
    </>
  );
}
