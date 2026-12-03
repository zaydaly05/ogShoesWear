import type { Metadata } from "next";
import { redirect } from "next/navigation";
import GoogleButton from "@/components/GoogleButton";
import { getSessionUser, safeNext } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getSessionUser()) redirect(next);
  return (
    <div className="page narrow auth-page">
      <h1>Sign in</h1>
      <p className="lede">Sign in to see your orders, save shoes across devices and check out faster. You don&apos;t need an account to order.</p>
      {sp.error && <p className="notice notice-error" role="alert">We couldn&apos;t sign you in. Try again.</p>}
      <GoogleButton next={next} />
      <p className="fine-print">We only use your name and email from Google. We never post anything.</p>
    </div>
  );
}
