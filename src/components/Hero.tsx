"use client";

import Link from "next/link";
import { useState } from "react";
import ShoeArt from "./ShoeArt";
import Swatch from "./Swatch";
import { tint } from "@/lib/products";
import { useCatalog } from "./CatalogProvider";
import { formatMoney } from "@/lib/format";

export default function Hero() {
  const { products, get } = useCatalog();
  const hero = get("og-one-high") && !get("og-one-high")!.hidden ? get("og-one-high")! : products[0];
  const [ci, setCi] = useState(0);
  if (!hero) return null;
  const cw = hero.colorways[ci] ?? hero.colorways[0];
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <h1 id="hero-title" className="sticker-type" data-text="Stay original.">Stay original.</h1>
        <p className="hero-lede">Sneakers, runners and everyday shoes picked by Osama Ghanem. Order today and get your pair in 2 to 4 days, with free returns if the fit isn&apos;t right.</p>
        <div className="hero-ctas">
          <Link className="btn btn-primary" href="/shop">Shop the collection</Link>
          <Link className="btn btn-ghost" href="/size-guide">Find your size</Link>
        </div>
        <ul className="hero-facts">
          <li><strong>Secure card payment</strong> powered by Kashier</li>
          <li><strong>Cash on delivery</strong> available</li>
          <li><strong>14 days</strong> to return</li>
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
            <p className="stage-price">{formatMoney(hero.price)}</p>
          </div>
          <div className="swatches" role="group" aria-label="Pick a colourway">
            {hero.colorways.map((c, i) => <Swatch key={c.name} cw={c} selected={i === ci} onSelect={() => setCi(i)} />)}
          </div>
          <div className="stage-actions">
            <Link className="btn btn-primary btn-small" href={`/shoes/${hero.id}?c=${ci}`}>Choose your size</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
