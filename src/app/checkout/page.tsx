import type { Metadata } from "next";
import CheckoutClient from "@/components/CheckoutClient";

export const metadata: Metadata = { title: "Check out", robots: { index: false } };

export default function CheckoutPage() {
  return <CheckoutClient />;
}
