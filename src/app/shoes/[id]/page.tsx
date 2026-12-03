import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductBuy from "@/components/ProductBuy";
import ProductCard from "@/components/ProductCard";
import Price from "@/components/Price";
import { PRODUCTS, categoryLabel, getProduct } from "@/lib/products";
import { formatMoney } from "@/lib/format";
import { SITE_URL, STORE } from "@/lib/config";

type Params = { id: string };

export function generateStaticParams() {
  return PRODUCTS.map(p => ({ id: p.id }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = getProduct((await params).id);
  if (!p) return {};
  return {
    title: `${p.name}, ${categoryLabel(p.category).toLowerCase()} shoes`,
    description: `${p.description} ${formatMoney(p.price)}. Free delivery over ${formatMoney(STORE.freeShippingOver)}.`,
    alternates: { canonical: `/shoes/${p.id}` }
  };
}

export default async function ProductPage({ params, searchParams }: {
  params: Promise<Params>; searchParams: Promise<{ c?: string }>;
}) {
  const p = getProduct((await params).id);
  if (!p) notFound();
  const c = Number((await searchParams).c);
  const initialCi = Number.isInteger(c) && c >= 0 && c < p.colorways.length ? c : 0;
  const related = PRODUCTS.filter(x => x.id !== p.id && x.category === p.category).slice(0, 4);
  const more = related.length ? related : PRODUCTS.filter(x => x.id !== p.id).slice(0, 4);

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
            <li><Link href={`/?style=${p.category}#shop`}>{categoryLabel(p.category)}</Link></li>
            <li aria-current="page">{p.name}</li>
          </ol>
        </nav>
        <ProductBuy p={p} initialCi={initialCi}>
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
