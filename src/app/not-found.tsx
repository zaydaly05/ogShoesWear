import Link from "next/link";
import { getI18n } from "@/lib/i18n-server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <section className="message-page">
      <h1 className="sticker-type" data-text={t.notFound.title}>{t.notFound.title}</h1>
      <p>{t.notFound.body}</p>
      <Link className="btn btn-primary" href="/shop">{t.notFound.browse}</Link>
    </section>
  );
}
