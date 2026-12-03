import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";
import { getLocale } from "@/lib/i18n-server";
import { getPolicy } from "@/lib/policies";

export async function generateMetadata(): Promise<Metadata> {
  const p = getPolicy("returns", await getLocale());
  return { title: p.title, description: p.description, alternates: { canonical: "/returns" } };
}

export default function Page() {
  return <PolicyPage which="returns" />;
}
