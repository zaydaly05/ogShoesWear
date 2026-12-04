import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductBuy from "@/components/ProductBuy";
import ProductCard from "@/components/ProductCard";
import Price from "@/components/Price";
import { getCatalog, getCatalogProduct, getReviews } from "@/lib/catalog";
import Stars from "@/components/Stars";
import ReviewForm from "@/components/ReviewForm";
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
    alternates: { canonical: `/shoes/${p.id}` },
    openGraph: { images: [{ url: `/shoes/${p.id}/image/0`, width: 1200, height: 1200, alt: p.name }] }
  };
}

export default async function ProductPage({ params }: { params: Promise<Params> }) {
  const { t, locale, cat, money, sep, date } = await getI18n();
  const d = t.product;
  const r = t.reviews;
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

  const reviews = p.uuid ? await getReviews(p.uuid) : [];
  const rating = p.rating;
  const avg = rating ? rating.average.toLocaleString(locale === "ar" ? "ar-EG" : "en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "";
  // The fit most reviewers picked, when at least two said something about fit.
  const fits = reviews.reduce<Record<string, number>>((m, x) => (x.fit ? { ...m, [x.fit]: (m[x.fit] ?? 0) + 1 } : m), {});
  const fitTotal = Object.values(fits).reduce((a, b) => a + b, 0);
  const topFit = fitTotal >= 2 ? Object.entries(fits).sort((a, b) => b[1] - a[1])[0] : null;
  // Size advice by the size picker: at least 3 fit answers, and a clear majority (60%+).
  const fitNote = topFit && fitTotal >= 3 && topFit[1] / fitTotal >= 0.6 && r.fitAdvice[topFit[0]]
    ? { text: r.fitAdvice[topFit[0]], basis: r.fitBasis(fitTotal), kind: topFit[0] } : undefined;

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
    },
    ...(rating && rating.count > 0 ? {
      aggregateRating: { "@type": "AggregateRating", ratingValue: rating.average, reviewCount: rating.count, bestRating: 5, worstRating: 1 },
      review: reviews.slice(0, 10).map(x => ({
        "@type": "Review",
        reviewRating: { "@type": "Rating", ratingValue: x.rating, bestRating: 5 },
        author: { "@type": "Person", name: x.name ?? "OG customer" },
        datePublished: x.date.slice(0, 10),
        ...(x.comment ? { reviewBody: x.comment } : {})
      }))
    } : {})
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
        <ProductBuy p={p} fitNote={fitNote}>
          <p className="pd-cat">{cat(p.category)}{sep}{t.gender[p.gender] ?? p.gender}</p>
          <h1 className="pd-title">{p.name}</h1>
          <Price p={p} className="pd-price" />
          {rating && rating.count > 0 && (
            <a href="#reviews" className="pd-rating">
              <Stars value={rating.average} size={18} />
              <span className="visually-hidden">{r.summary(avg, rating.count)}</span>
              <span aria-hidden="true">{avg} ({r.count(rating.count)})</span>
            </a>
          )}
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
        <section className="reviews" id="reviews" aria-labelledby="reviews-title">
          <div className="reviews-head">
            <h2 id="reviews-title">{r.title}</h2>
            {rating && rating.count > 0 && (
              <p className="reviews-summary">
                <strong className="reviews-avg">{avg}</strong>
                <Stars value={rating.average} size={22} />
                <span>{r.summary(avg, rating.count)}</span>
                {topFit && <span className="reviews-fit">{r.fitMost(r.fit[topFit[0]], topFit[1], fitTotal)}</span>}
              </p>
            )}
          </div>
          {reviews.length === 0 ? <p className="empty-note">{r.none}</p> : (
            <ul className="review-list">
              {reviews.map(x => (
                <li key={x.id}>
                  <div className="review-top">
                    <Stars value={x.rating} />
                    <span className="visually-hidden">{r.stars(x.rating)}</span>
                    {x.fit && <span className="review-fit">{r.fit[x.fit]}</span>}
                  </div>
                  {x.comment && <p className="review-body">{x.comment}</p>}
                  <p className="review-by">{x.name ?? r.anon}{sep}{r.verified}{sep}<time dateTime={x.date}>{date(x.date)}</time></p>
                  {x.reply && <p className="review-reply"><strong>{r.reply}:</strong> {x.reply}</p>}
                </li>
              ))}
            </ul>
          )}
          {p.uuid && <ReviewForm productUuid={p.uuid} slug={p.id} />}
        </section>
        <section className="related" aria-labelledby="related-title">
          <h2 id="related-title">{d.related}</h2>
          <ul className="product-grid">{more.map(x => <ProductCard key={x.id} p={x} />)}</ul>
        </section>
      </div>
    </>
  );
}
