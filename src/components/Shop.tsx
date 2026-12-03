"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useMemo, useState, ViewTransition } from "react";
import ProductCard from "./ProductCard";
import { CATEGORIES, type Product } from "@/lib/products";
import { useCatalog } from "./CatalogProvider";
import { useI18n } from "./I18nProvider";

type Sort = "featured" | "price-asc" | "price-desc" | "name";
const SORTERS: Record<Exclude<Sort, "featured">, (a: Product, b: Product) => number> = {
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name)
};

export default function Shop() {
  const { products } = useCatalog();
  const params = useSearchParams();
  const router = useRouter();
  const style = CATEGORIES.some(c => c.id === params.get("style")) ? params.get("style")! : "all";
  const [gender, setGender] = useState("all");
  const [sort, setSort] = useState<Sort>("featured");
  const { t, cat } = useI18n();
  const s = t.shop;

  const setStyle = (s: string) => {
    router.replace(s === "all" ? "/shop" : `/shop?style=${s}`, { scroll: false });
  };

  const list = useMemo(() => {
    let l = products.filter(p =>
      (style === "all" || (style === "sale" ? !!p.compareAt : p.category === style)) &&
      (gender === "all" || p.gender === gender));
    if (sort !== "featured") l = [...l].sort(SORTERS[sort]);
    return l;
  }, [products, style, gender, sort]);

  return (
    <section className="shop" id="shop" aria-labelledby="shop-title">
      <div className="section-head">
        <h1 id="shop-title">{s.title}</h1>
        <p className="result-count" aria-live="polite">{t.styles(list.length)}</p>
      </div>
      <div className="toolbar">
        <div className="chips" role="group" aria-label={s.filter}>
          {CATEGORIES.map(c => (
            <button key={c.id} type="button" className="chip" aria-pressed={style === c.id} onClick={() => setStyle(c.id)}>{cat(c.id)}</button>
          ))}
        </div>
        <div className="selects">
          <label className="select">
            <span className="visually-hidden">{s.who}</span>
            <select value={gender} onChange={e => { const v = e.target.value; startTransition(() => setGender(v)); }}>
              {["all", "men", "women", "unisex", "kids"].map(g => <option key={g} value={g}>{t.gender[g]}</option>)}
            </select>
          </label>
          <label className="select">
            <span className="visually-hidden">{s.sort}</span>
            <select value={sort} onChange={e => { const v = e.target.value as Sort; startTransition(() => setSort(v)); }}>
              {Object.entries(s.sorts).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>
      {list.length > 0 ? (
        <ul className="product-grid">
          {list.map(p => (
            <ViewTransition key={p.id} enter="card-in" exit="card-out" update={{ lang: "none", default: "card-move" }} default="none">
              <ProductCard p={p} />
            </ViewTransition>
          ))}
        </ul>
      ) : (
        <div className="empty-state">
          <p>{s.empty}</p>
          <button className="btn btn-ghost btn-small" onClick={() => { startTransition(() => setGender("all")); setStyle("all"); }}>{s.clear}</button>
        </div>
      )}
    </section>
  );
}
