import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n-server";
import { Faq, Promises } from "@/components/Sections";


export default function HelpPage() {
  return <><Faq asPage /><Promises /></>;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.helpTitle, description: t.meta.helpDescription, alternates: { canonical: "/help" } };
}
