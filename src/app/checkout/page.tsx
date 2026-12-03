import type { Metadata } from "next";
import CheckoutClient from "@/components/CheckoutClient";
import { requireUser } from "@/lib/session";
import { getI18n } from "@/lib/i18n-server";
import { getShippingRates } from "@/lib/shipping";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.checkout, robots: { index: false } };
}

/** Only signed-in customers can order. Everyone else signs in with Google first. */
export default async function CheckoutPage() {
  await requireUser("/checkout");
  return <CheckoutClient rates={await getShippingRates()} />;
}
