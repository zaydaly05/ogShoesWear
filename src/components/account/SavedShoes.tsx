"use client";

import Link from "next/link";
import ProductCard from "../ProductCard";
import { useStore } from "../StoreProvider";
import { useCatalog } from "../CatalogProvider";

export default function SavedShoes() {
  const { wish, ready } = useStore();
  const { get } = useCatalog();
  const shoes = wish.map(get).filter(p => p && !p.hidden);
  if (!ready) return null;
  if (!shoes.length) return <p className="empty-note">Tap the heart on any shoe to save it here. <Link href="/shop">Browse shoes</Link></p>;
  return <ul className="product-grid">{shoes.map(p => <ProductCard key={p!.id} p={p!} />)}</ul>;
}
