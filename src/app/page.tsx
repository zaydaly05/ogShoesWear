import { Suspense } from "react";
import Hero from "@/components/Hero";
import CategoryTiles from "@/components/CategoryTiles";
import Shop from "@/components/Shop";
import Newsletter from "@/components/Newsletter";
import { About, Faq, Promises, SizeGuide } from "@/components/Sections";
import { PRODUCTS } from "@/lib/products";
import { SITE_URL, STORE } from "@/lib/config";

const listLd = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  itemListElement: PRODUCTS.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/shoes/${p.id}`, name: p.name }))
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(listLd) }} />
      <Hero />
      <CategoryTiles />
      <Suspense fallback={<div className="shop" id="shop" />}><Shop /></Suspense>
      <Promises />
      <SizeGuide />
      <About />
      <Faq />
      <Newsletter />
    </>
  );
}

export const metadata = { alternates: { canonical: "/" }, title: { absolute: `OG Shoeswear by Osama Ghanem | Sneakers and everyday shoes online` }, description: `Shop sneakers and everyday shoes from ${STORE.name}.` };
