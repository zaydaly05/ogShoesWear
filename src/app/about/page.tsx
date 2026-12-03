import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n-server";
import { About, Promises } from "@/components/Sections";


export default function AboutPage() {
  return <><About asPage /><Promises /></>;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.aboutTitle, description: t.meta.aboutDescription, alternates: { canonical: "/about" } };
}
