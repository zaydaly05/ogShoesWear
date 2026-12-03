import type { Metadata } from "next";
import { Suspense } from "react";
import CheckoutClient from "@/components/CheckoutClient";

export const metadata: Metadata = { title: "Check out", robots: { index: false } };

export default function CheckoutPage() {
  return <Suspense><CheckoutClient /></Suspense>;
}
