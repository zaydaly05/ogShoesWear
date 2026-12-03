"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import ProductCard from "./ProductCard";
import { CATEGORIES, PRODUCTS } from "@/lib/products";

type Sort = "featured" | "price-asc" | "price-desc" | "name";
const SORTERS: Record<Exclude<Sort, "featured">, (a: typeof PRODUCTS[number], b: typeof PRODUCTS[number]) => number> = {
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name)
};

export default function Shop() {
  const params = useSearchParams();
  const router = useRouter();
  const style = CATEGORIES.some(c => c.id === params.get("style")) ? params.get("style")! : "all";
  const [gender, setGender] = useState("all");
  const [sort, setSort] = useState<Sort>("featured");

  const setStyle = (s: string) => {
    router.replace(s === "all" ? "/#shop" : `/?style=${s}#shop`, { scroll: false });
  };

  const list = useMemo(() => {
    let l = PRODUCTS.filter(p =>
      (style === "all" || (style === "sale" ? !!p.compareAt : p.category === style)) &&
      (gender === "all" || p.gender === gender));
    if (sort !== "featured") l = [...l].sort(SORTERS[sort]);
    return l;
  }, [style, gender, sort]);

  return (
    <section className="shop" id="shop" aria-labelledby="shop-title">
      <div className="section-head">
        <h2 id="shop-title">The collection</h2>
        <p className="result-count" aria-live="polite">{list.length} {list.length === 1 ? "style" : "styles"}</p>
      </div>
      <div className="toolbar">
        <div className="chips" role="group" aria-label="Filter by style">
          {CATEGORIES.map(c => (
            <button key={c.id} type="button" className="chip" aria-pressed={style === c.id} onClick={() => setStyle(c.id)}>{c.label}</button>
          ))}
        </div>
        <div className="selects">
          <label className="select">
            <span className="visually-hidden">Who it&apos;s for</span>
            <select value={gender} onChange={e => setGender(e.target.value)}>
              <option value="all">Everyone</option>
              <option value="men">Men</option>
              <option value="women">Women</option>
              <option value="unisex">Unisex</option>
              <option value="kids">Kids</option>
            </select>
          </label>
          <label className="select">
            <span className="visually-hidden">Sort</span>
            <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
              <option value="featured">Featured</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="name">Name</option>
            </select>
          </label>
        </div>
      </div>
      {list.length > 0 ? (
        <ul className="product-grid">{list.map(p => <ProductCard key={p.id} p={p} />)}</ul>
      ) : (
        <div className="empty-state">
          <p>No shoes match these filters.</p>
          <button className="btn btn-ghost btn-small" onClick={() => { setGender("all"); setStyle("all"); }}>Clear filters</button>
        </div>
      )}
    </section>
  );
}
