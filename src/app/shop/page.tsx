import type { Metadata } from "next";
import { Suspense } from "react";
import Shop from "@/components/Shop";

export const metadata: Metadata = {
  title: "Shop all shoes",
  description: "Every sneaker, runner, basketball shoe and kids' shoe from OG Shoeswear, with live sizes and prices in EGP.",
  alternates: { canonical: "/shop" }
};

export default function ShopPage() {
  return <Suspense fallback={<div className="shop" id="shop" />}><Shop /></Suspense>;
}
