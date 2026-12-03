import type { Metadata } from "next";
import { Faq, Promises } from "@/components/Sections";

export const metadata: Metadata = { title: "Help: delivery, returns and payment", description: "Delivery times, free 14-day returns, card and cash payment, and how to reach us.", alternates: { canonical: "/help" } };

export default function HelpPage() {
  return <><Faq asPage /><Promises /></>;
}
