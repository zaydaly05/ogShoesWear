import type { Metadata } from "next";
import { redirect } from "next/navigation";
import GoogleButton from "@/components/GoogleButton";
import { getSessionUser, safeNext } from "@/lib/session";
import { getI18n } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.signIn, robots: { index: false } };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getSessionUser()) redirect(next);
  const l = (await getI18n()).t.login;
  const forCheckout = next.startsWith("/checkout");
  return (
    <div className="page narrow auth-page">
      <h1>{forCheckout ? l.checkoutTitle : l.title}</h1>
      <p className="lede">{forCheckout ? l.checkoutLede : l.lede}</p>
      {sp.error && <p className="notice notice-error" role="alert">{l.error}</p>}
      <GoogleButton next={next} />
      <p className="fine-print">{l.fine}</p>
    </div>
  );
}
