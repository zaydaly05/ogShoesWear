"use client";

import { createContext, useContext, useMemo } from "react";
import type { Product } from "@/lib/products";

interface Catalog {
  /** Every reachable shoe, hidden ones included */
  all: Product[];
  /** Shoes on sale */
  products: Product[];
  get: (id: string) => Product | undefined;
}

const Ctx = createContext<Catalog | null>(null);

export function CatalogProvider({ products, children }: { products: Product[]; children: React.ReactNode }) {
  const value = useMemo<Catalog>(() => {
    const map = new Map(products.map(p => [p.id, p]));
    return { all: products, products: products.filter(p => !p.hidden), get: id => map.get(id) };
  }, [products]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCatalog must be used inside <CatalogProvider>");
  return v;
}
