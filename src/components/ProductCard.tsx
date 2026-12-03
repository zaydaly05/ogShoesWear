"use client";

import Link from "next/link";
import { useState } from "react";
import ShoeArt from "./ShoeArt";
import Swatch from "./Swatch";
import Price from "./Price";
import { HeartIcon } from "./Icons";
import { useStore } from "./StoreProvider";
import { categoryLabel, tint, type Product } from "@/lib/products";

export default function ProductCard({ p }: { p: Product }) {
  const [ci, setCi] = useState(0);
  const { wish, toggleWish } = useStore();
  const wished = wish.includes(p.id);
  const cw = p.colorways[ci];
  const href = `/shoes/${p.id}${ci ? `?c=${ci}` : ""}`;

  return (
    <li className="product-card">
      <Link href={href} className="card-visual" style={{ "--tint": tint(cw.colors[0]) } as React.CSSProperties} aria-label={`View ${p.name}, ${cw.name}`}>
        <ShoeArt product={p} ci={ci} />
        {p.badge && <span className="card-badge" data-kind={p.badge}>{p.badge}</span>}
      </Link>
      <button type="button" className={`icon-btn card-wish`} aria-pressed={wished}
        aria-label={`${wished ? "Remove" : "Save"} ${p.name} ${wished ? "from" : "to"} saved shoes`} onClick={() => toggleWish(p.id)}>
        <HeartIcon />
      </button>
      <div className="card-body">
        <div className="card-title-row">
          <h3 className="card-title"><Link href={href}>{p.name}</Link></h3>
          <Price p={p} className="card-price" />
        </div>
        <div className="card-meta">
          <span>{categoryLabel(p.category)}</span>
          <div className="swatches" role="group" aria-label={`${p.name} colours`}>
            {p.colorways.map((c, i) => <Swatch key={c.name} small cw={c} selected={i === ci} onSelect={() => setCi(i)} />)}
          </div>
        </div>
      </div>
    </li>
  );
}
