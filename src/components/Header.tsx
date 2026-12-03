"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "./StoreProvider";
import { useAuth } from "./AuthProvider";
import { BagIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./Icons";

const NAV = [
  { href: "/shop", label: "Shop all", filter: "all" },
  { href: "/shop?style=lifestyle", label: "Lifestyle", filter: "lifestyle" },
  { href: "/shop?style=running", label: "Running", filter: "running" },
  { href: "/shop?style=basketball", label: "Basketball", filter: "basketball" },
  { href: "/shop?style=kids", label: "Kids", filter: "kids" },
  { href: "/shop?style=sale", label: "Sale", filter: "sale" }
];

export default function Header() {
  const { count, wish, openPanel, bump } = useStore();
  const { user, isAdmin } = useAuth();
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
              <li key={n.filter}><Link href={n.href} className={n.filter === "sale" ? "nav-sale" : undefined}>{n.label}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="header-actions">
          {isAdmin && <Link className="admin-pill" href="/admin">Admin</Link>}
          <Link className="icon-btn" href={user ? "/account" : "/login"} aria-label={user ? "My account" : "Sign in"} title={user ? "My account" : "Sign in"}>
            <UserIcon />
          </Link>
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
            <li><Link href="/size-guide" onClick={() => setMenu(false)}>Size guide</Link></li>
            <li><Link href="/help" onClick={() => setMenu(false)}>Help</Link></li>
            <li><Link href="/about" onClick={() => setMenu(false)}>About us</Link></li>
            <li><Link href={user ? "/account" : "/login"} onClick={() => setMenu(false)}>{user ? "My account" : "Sign in"}</Link></li>
            {isAdmin && <li><Link href="/admin" onClick={() => setMenu(false)}>Admin</Link></li>}
          </ul>
        </nav>
      )}
    </header>
  );
}
