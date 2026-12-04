"use client";

import Link from "next/link";
import { useState, ViewTransition } from "react";
import ShoeArt from "./ShoeArt";
import Swatch from "./Swatch";
import Price from "./Price";
import Stars from "./Stars";
import { HeartIcon } from "./Icons";
import { useStore } from "./StoreProvider";
import { tint, type Product } from "@/lib/products";
import { useI18n } from "./I18nProvider";

export default function ProductCard({ p, size }: { p: Product; size?: number }) {
  const [ci, setCi] = useState(0);
  const { wish, toggleWish } = useStore();
  const { t, cat } = useI18n();
  const wished = wish.includes(p.id);
  const cw = p.colorways[ci];
  const q = new URLSearchParams();
  if (ci) q.set("c", String(ci));
  if (size) q.set("size", String(size));
  const href = `/shoes/${p.id}${q.size ? `?${q}` : ""}`;

  return (
    <li className="product-card">
      <Link href={href} className="card-visual" style={{ "--tint": tint(cw.colors[0]) } as React.CSSProperties} aria-label={t.card.view(p.name, cw.name)}>
        <ViewTransition name={`shoe-${p.id}`} share="morph" default="none">
          <div className="card-art"><ShoeArt product={p} ci={ci} /></div>
        </ViewTransition>
        {p.badge && <span className="card-badge" data-kind={p.badge}>{t.badge[p.badge] ?? p.badge}</span>}
      </Link>
      <button type="button" className={`icon-btn card-wish`} aria-pressed={wished}
        aria-label={wished ? t.card.unsave(p.name) : t.card.save(p.name)} onClick={() => toggleWish(p.id)}>
        <HeartIcon />
      </button>
      <div className="card-body">
        <div className="card-title-row">
          <h3 className="card-title"><Link href={href}>{p.name}</Link></h3>
          <Price p={p} className="card-price" />
        </div>
        {p.rating && p.rating.count > 0 && (
          <p className="card-rating">
            <Stars value={p.rating.average} size={13} />
            <span className="visually-hidden">{t.reviews.summary(String(p.rating.average), p.rating.count)}</span>
            <span aria-hidden="true">{p.rating.average.toFixed(1)} ({p.rating.count})</span>
          </p>
        )}
        <div className="card-meta">
          <span>{cat(p.category)}</span>
          <div className="swatches" role="group" aria-label={t.card.colours(p.name)}>
            {p.colorways.map((c, i) => <Swatch key={c.name} small cw={c} selected={i === ci} onSelect={() => setCi(i)} />)}
          </div>
        </div>
      </div>
    </li>
  );
}
