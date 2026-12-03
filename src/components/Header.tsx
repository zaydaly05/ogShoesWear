"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "./StoreProvider";
import { BagIcon, HeartIcon, MenuIcon, SearchIcon } from "./Icons";

const NAV = [
  { href: "/#shop", label: "Shop all", filter: "all" },
  { href: "/?style=lifestyle#shop", label: "Lifestyle", filter: "lifestyle" },
  { href: "/?style=running#shop", label: "Running", filter: "running" },
  { href: "/?style=basketball#shop", label: "Basketball", filter: "basketball" },
  { href: "/?style=kids#shop", label: "Kids", filter: "kids" },
  { href: "/?style=sale#shop", label: "Sale", filter: "sale" }
];

export default function Header() {
  const { count, wish, openPanel, bump } = useStore();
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
        <button className="icon-btn menu-btn" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} aria-controls="mobile-nav" onClick={() => setMenu(m => !m)}>
          <MenuIcon />
        </button>
        <Link className="brand" href="/" aria-label="OG Shoeswear home">
          <Image src="/assets/logo-400.png" alt="" width={52} height={48} priority />
          <span className="brand-name">OG Shoeswear<small>by Osama Ghanem</small></span>
        </Link>
        <nav className="main-nav" aria-label="Main">
          <ul>
            {NAV.map(n => (
              <li key={n.filter}><Link href={n.href} className={n.filter === "sale" ? "nav-sale" : undefined} scroll={false}>{n.label}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="header-actions">
          <button className="icon-btn" aria-label="Search shoes" onClick={() => openPanel("search")}><SearchIcon /></button>
          <button className="icon-btn" aria-label={`Saved shoes, ${wish.length}`} onClick={() => openPanel("wish")}>
            <HeartIcon />
            {wish.length > 0 && <span className="badge-count">{wish.length}</span>}
          </button>
          <button className="icon-btn" aria-label={`Open bag, ${count} ${count === 1 ? "item" : "items"}`} onClick={() => openPanel("cart")}>
            <BagIcon />
            {count > 0 && <span className="badge-count bump" key={bump}>{count}</span>}
          </button>
        </div>
      </div>
      {menu && (
        <nav className="mobile-nav" id="mobile-nav" aria-label="Mobile">
          <ul>
            {NAV.map(n => <li key={n.filter}><Link href={n.href} onClick={() => setMenu(false)}>{n.label}</Link></li>)}
            <li><Link href="/#sizes" onClick={() => setMenu(false)}>Size guide</Link></li>
            <li><Link href="/#help" onClick={() => setMenu(false)}>Help</Link></li>
          </ul>
        </nav>
      )}
    </header>
  );
}
