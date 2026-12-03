import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductBuy from "@/components/ProductBuy";
import ProductCard from "@/components/ProductCard";
import Price from "@/components/Price";
import { getCatalog, getCatalogProduct } from "@/lib/catalog";
import { getI18n } from "@/lib/i18n-server";
import { SITE_URL, STORE } from "@/lib/config";

type Params = { id: string };


export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { t, locale, cat, money } = await getI18n();
  const p = await getCatalogProduct((await params).id, locale);
  if (!p) return {};
  if (p.hidden) return { title: t.product.goneMeta(p.name), robots: { index: false } };
  return {
    title: t.product.metaTitle(p.name, cat(p.category)),
    description: `${p.description} ${money(p.price)}. ${t.product.deliveryText(money(STORE.freeShippingOver))}`,
    alternates: { canonical: `/shoes/${p.id}` }
  };
}

export default async function ProductPage({ params }: { params: Promise<Params> }) {
  const { t, locale, cat, money, sep } = await getI18n();
  const d = t.product;
  const p = await getCatalogProduct((await params).id, locale);
  if (!p) notFound();
  const catalog = await getCatalog(locale);
  const related = catalog.filter(x => x.id !== p.id && x.category === p.category).slice(0, 4);
  const more = related.length ? related : catalog.filter(x => x.id !== p.id).slice(0, 4);

  if (p.hidden) {
    return (
      <div className="product-page">
        <section className="message-page">
          <h1>{d.goneTitle(p.name)}</h1>
          <p>{d.goneBody}</p>
          <Link className="btn btn-primary" href={`/shop?style=${p.category}`}>{d.shopCat(cat(p.category))}</Link>
        </section>
        {more.length > 0 && (
          <section className="related" aria-labelledby="related-title">
            <h2 id="related-title">{d.related}</h2>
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
        <nav className="crumbs" aria-label={d.breadcrumb}>
          <ol>
            <li><Link href="/">{d.home}</Link></li>
            <li><Link href="/shop">{d.shop}</Link></li>
            <li><Link href={`/shop?style=${p.category}`}>{cat(p.category)}</Link></li>
            <li aria-current="page">{p.name}</li>
          </ol>
        </nav>
        <ProductBuy p={p}>
          <p className="pd-cat">{cat(p.category)}{sep}{t.gender[p.gender] ?? p.gender}</p>
          <h1 className="pd-title">{p.name}</h1>
          <Price p={p} className="pd-price" />
        </ProductBuy>
        <div className="pd-details">
          <div>
            <h2>{d.about}</h2>
            <p className="pd-desc">{p.description}</p>
          </div>
          <div>
            <h2>{d.details}</h2>
            <ul className="pd-features">{p.features.map(f => <li key={f}>{f}</li>)}</ul>
          </div>
          <div>
            <h2>{d.delivery}</h2>
            <p className="pd-desc">{d.deliveryText(money(STORE.freeShippingOver))}</p>
          </div>
        </div>
        <section className="related" aria-labelledby="related-title">
          <h2 id="related-title">{d.related}</h2>
          <ul className="product-grid">{more.map(x => <ProductCard key={x.id} p={x} />)}</ul>
        </section>
      </div>
    </>
  );
}
