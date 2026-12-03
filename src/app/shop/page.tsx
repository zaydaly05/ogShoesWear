import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n-server";
import { Suspense } from "react";
import Shop from "@/components/Shop";
import { getSizesInStock } from "@/lib/db";

export default async function ShopPage() {
  const inStock = await getSizesInStock();
  return <Suspense fallback={<div className="shop" id="shop" />}><Shop inStock={inStock} /></Suspense>;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.shopTitle, description: t.meta.shopDescription, alternates: { canonical: "/shop" } };
}
