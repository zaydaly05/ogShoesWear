import type { Metadata } from "next";
import { SizeGuide } from "@/components/Sections";

export const metadata: Metadata = { title: "Size guide", description: "Convert EU, UK and US shoe sizes and measure your foot at home.", alternates: { canonical: "/size-guide" } };

export default function SizeGuidePage() {
  return <SizeGuide asPage />;
}
