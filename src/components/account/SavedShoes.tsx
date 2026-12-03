"use client";

import Link from "next/link";
import ProductCard from "../ProductCard";
import { useStore } from "../StoreProvider";
import { useCatalog } from "../CatalogProvider";
import { useI18n } from "../I18nProvider";

export default function SavedShoes() {
  const { wish, ready } = useStore();
  const { get } = useCatalog();
  const { t } = useI18n();
  const shoes = wish.map(get).filter(p => p && !p.hidden);
  if (!ready) return null;
  if (!shoes.length) return <p className="empty-note">{t.account.savedEmpty} <Link href="/shop">{t.bag.browse}</Link></p>;
  return <ul className="product-grid">{shoes.map(p => <ProductCard key={p!.id} p={p!} />)}</ul>;
}
