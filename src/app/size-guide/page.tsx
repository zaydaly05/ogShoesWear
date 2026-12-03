import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n-server";
import { SizeGuide } from "@/components/Sections";


export default function SizeGuidePage() {
  return <SizeGuide asPage />;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.sizeTitle, description: t.meta.sizeDescription, alternates: { canonical: "/size-guide" } };
}
