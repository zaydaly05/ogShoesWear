"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "./StoreProvider";
import { useAuth } from "./AuthProvider";
import { useI18n } from "./I18nProvider";
import { LangToggle, ThemeToggle } from "./SiteToggles";
import { BagIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./Icons";

const NAV = ["all", "lifestyle", "running", "basketball", "kids", "sale"].map(filter => ({
  filter, href: filter === "all" ? "/shop" : `/shop?style=${filter}`
}));

export default function Header() {
  const { count, wish, openPanel, bump } = useStore();
  const { user, isAdmin } = useAuth();
  const { t, cat } = useI18n();
  const h = t.header;
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`site-header${scrolled ? " scrolled" : ""}`}>
      <div className="header-inner">
        <button className="icon-btn menu-btn" aria-label={menu ? h.closeMenu : h.openMenu} aria-expanded={menu} aria-controls="mobile-nav" onClick={() => setMenu(m => !m)}>
          <MenuIcon />
        </button>
        <Link className="brand" href="/" aria-label={h.home}>
          <Image src="/assets/logo-400.png" alt="" width={52} height={48} priority />
          <span className="brand-name">OG Shoeswear<small>{h.byline}</small></span>
        </Link>
        <nav className="main-nav" aria-label={h.main}>
          <ul>
            {NAV.map(n => (
              <li key={n.filter}><Link href={n.href} className={n.filter === "sale" ? "nav-sale" : undefined}>{cat(n.filter)}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="header-actions">
          {isAdmin && <Link className="admin-pill" href="/admin">{h.admin}</Link>}
          <LangToggle />
          <ThemeToggle />
          <Link className="icon-btn" href={user ? "/account" : "/login"} aria-label={user ? h.account : h.signIn} title={user ? h.account : h.signIn}>
            <UserIcon />
          </Link>
          <button className="icon-btn" aria-label={h.search} onClick={() => openPanel("search")}><SearchIcon /></button>
          <button className="icon-btn" aria-label={h.saved(wish.length)} onClick={() => openPanel("wish")}>
            <HeartIcon />
            {wish.length > 0 && <span className="badge-count">{wish.length}</span>}
          </button>
          <button className="icon-btn" aria-label={h.bag(count)} onClick={() => openPanel("cart")}>
            <BagIcon />
            {count > 0 && <span className="badge-count bump" key={bump}>{count}</span>}
          </button>
        </div>
      </div>
      {menu && (
        <nav className="mobile-nav" id="mobile-nav" aria-label={h.mobile}>
          <ul>
            {NAV.map(n => <li key={n.filter}><Link href={n.href} onClick={() => setMenu(false)}>{cat(n.filter)}</Link></li>)}
            <li><Link href="/size-guide" onClick={() => setMenu(false)}>{h.sizeGuide}</Link></li>
            <li><Link href="/help" onClick={() => setMenu(false)}>{h.help}</Link></li>
            <li><Link href="/about" onClick={() => setMenu(false)}>{h.about}</Link></li>
            <li><Link href={user ? "/account" : "/login"} onClick={() => setMenu(false)}>{user ? h.account : h.signIn}</Link></li>
            {isAdmin && <li><Link href="/admin" onClick={() => setMenu(false)}>{h.admin}</Link></li>}
            <li><LangToggle className="mobile-lang" /></li>
          </ul>
        </nav>
      )}
    </header>
  );
}
