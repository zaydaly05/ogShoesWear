import Image from "next/image";
import Link from "next/link";
import { STORE } from "@/lib/config";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Image src="/assets/logo-400.png" alt="" width={80} height={74} />
          <p><strong>{STORE.name}</strong><br />Sneakers and everyday shoes, delivered.</p>
        </div>
        <nav aria-label="Shop">
          <h3>Shop</h3>
          <ul>
            {["lifestyle", "running", "basketball", "kids", "sale"].map(s => (
              <li key={s}><Link href={`/shop?style=${s}`}>{s[0].toUpperCase() + s.slice(1)}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Help">
          <h3>Help</h3>
          <ul>
            <li><Link href="/size-guide">Size guide</Link></li>
            <li><Link href="/help">Delivery, returns and payment</Link></li>
            <li><Link href="/about">About us</Link></li>
            <li><Link href="/account">My account</Link></li>
            <li><a href={`mailto:${STORE.email}`}>Email us</a></li>
          </ul>
        </nav>
        <nav aria-label="Social">
          <h3>Follow</h3>
          <ul>
            <li><a href={STORE.instagram} target="_blank" rel="noopener noreferrer">Instagram</a></li>
            <li><a href={STORE.tiktok} target="_blank" rel="noopener noreferrer">TikTok</a></li>
          </ul>
        </nav>
      </div>
      <p className="footer-legal">&copy; {new Date().getFullYear()} {STORE.name}. All rights reserved. Card and wallet payments are processed securely by Kashier.</p>
    </footer>
  );
}
