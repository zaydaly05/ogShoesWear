import type { Metadata } from "next";
import { About, Promises } from "@/components/Sections";

export const metadata: Metadata = { title: "About us", description: "Why Osama Ghanem started OG Shoeswear.", alternates: { canonical: "/about" } };

export default function AboutPage() {
  return <><About asPage /><Promises /></>;
}
