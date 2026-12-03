"use client";

import Link from "next/link";
import { useState } from "react";
import ShoeArt from "./ShoeArt";
import Swatch from "./Swatch";
import { tint } from "@/lib/products";
import { useCatalog } from "./CatalogProvider";
import { useI18n } from "./I18nProvider";

export default function Hero() {
  const { products, get } = useCatalog();
  const hero = get("og-one-high") && !get("og-one-high")!.hidden ? get("og-one-high")! : products[0];
  const [ci, setCi] = useState(0);
  const { t, money } = useI18n();
  const h = t.hero;
  if (!hero) return null;
  const cw = hero.colorways[ci] ?? hero.colorways[0];
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <h1 id="hero-title" className="sticker-type" data-text={h.title}>{h.title}</h1>
        <p className="hero-lede">{h.lede}</p>
        <div className="hero-ctas">
          <Link className="btn btn-primary" href="/shop">{h.shop}</Link>
          <Link className="btn btn-ghost" href="/size-guide">{h.size}</Link>
        </div>
        <ul className="hero-facts">
          {h.facts.map(([a, b]) => <li key={a}><strong>{a}</strong> {b}</li>)}
        </ul>
      </div>
      <div className="hero-stage">
        <div className="stage-ring" aria-hidden="true" style={{ background: tint(cw.colors[0], 0.82) }} />
        <div className="stage-shoe" aria-hidden="true">
          <div className="swap" key={ci}><ShoeArt product={hero} ci={ci} sticker priority /></div>
        </div>
        <div className="stage-panel">
          <div className="stage-info">
            <p className="stage-name">{hero.name} <span>{cw.name}</span></p>
            <p className="stage-price">{money(hero.price)}</p>
          </div>
          <div className="swatches" role="group" aria-label={h.pick}>
            {hero.colorways.map((c, i) => <Swatch key={c.name} cw={c} selected={i === ci} onSelect={() => setCi(i)} />)}
          </div>
          <div className="stage-actions">
            <Link className="btn btn-primary btn-small" href={`/shoes/${hero.id}?c=${ci}`}>{h.choose}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
