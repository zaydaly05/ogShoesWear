import Image from "next/image";
import Link from "next/link";
import { STORE } from "@/lib/config";
import { getI18n } from "@/lib/i18n-server";

export default async function Footer() {
  const { t, cat } = await getI18n();
  const f = t.footer;
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Image src="/assets/logo-400.png" alt="" width={80} height={74} />
          <p><strong>{STORE.name}</strong><br />{f.tagline}</p>
        </div>
        <nav aria-label={f.shop}>
          <h3>{f.shop}</h3>
          <ul>
            {["lifestyle", "running", "basketball", "kids", "sale"].map(s => (
              <li key={s}><Link href={`/shop?style=${s}`}>{cat(s)}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label={f.help}>
          <h3>{f.help}</h3>
          <ul>
            <li><Link href="/size-guide">{t.header.sizeGuide}</Link></li>
            <li><Link href="/help">{f.deliveryReturns}</Link></li>
            <li><Link href="/about">{f.about}</Link></li>
            <li><Link href="/account">{f.account}</Link></li>
            <li><a href={`mailto:${STORE.email}`}>{f.email}</a></li>
          </ul>
        </nav>
        <nav aria-label={f.legalNav}>
          <h3>{f.legalNav}</h3>
          <ul>
            <li><Link href="/returns">{f.returns}</Link></li>
            <li><Link href="/privacy">{f.privacy}</Link></li>
            <li><Link href="/terms">{f.terms}</Link></li>
          </ul>
        </nav>
        <nav aria-label={f.follow}>
          <h3>{f.follow}</h3>
          <ul>
            <li><a href={STORE.instagram} target="_blank" rel="noopener noreferrer">Instagram</a></li>
            <li><a href={STORE.tiktok} target="_blank" rel="noopener noreferrer">TikTok</a></li>
          </ul>
        </nav>
      </div>
      <p className="footer-legal">{f.legal(new Date().getFullYear(), STORE.name)}</p>
    </footer>
  );
}
