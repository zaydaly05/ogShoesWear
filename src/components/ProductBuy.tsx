"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ShoeArt from "./ShoeArt";
import Swatch from "./Swatch";
import Qty from "./Qty";
import { HeartIcon } from "./Icons";
import { useStore } from "./StoreProvider";
import { sizesFor, tint, type Product } from "@/lib/products";

type Stock = Record<number, Record<number, number>> | null;

export default function ProductBuy({ p, children }: { p: Product; children: React.ReactNode }) {
  const [ci, setCi] = useState(0);
  const [stock, setStock] = useState<Stock>(null);
  const [size, setSize] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const sizesRef = useRef<HTMLDivElement>(null);
  const { addToCart, wish, toggleWish, openPanel } = useStore();
  const router = useRouter();
  const cw = p.colorways[ci];
  const wished = wish.includes(p.id);
  const left = (s: number) => (stock ? stock[ci]?.[s] ?? 0 : null);
  const colourSoldOut = stock ? sizesFor(p).every(s => left(s) === 0) : false;

  useEffect(() => {
    const c = Number(new URLSearchParams(window.location.search).get("c"));
    if (Number.isInteger(c) && c > 0 && c < p.colorways.length) setCi(c);
    const ctrl = new AbortController();
    fetch(`/api/stock/${p.id}`, { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : null))
      .then(d => d?.stock && setStock(d.stock))
      .catch(() => {});
    return () => ctrl.abort();
  }, [p.id, p.colorways.length]);

  // If the chosen size sells out in the new colour, clear it.
  useEffect(() => {
    if (size !== null && left(size) === 0) setSize(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ci, stock]);

  const pickColour = (i: number) => {
    setCi(i);
    router.replace(`/shoes/${p.id}${i ? `?c=${i}` : ""}`, { scroll: false });
  };

  const add = () => {
    if (colourSoldOut) return;
    if (!size) {
      setError("Choose a size to add this pair to your bag.");
      setShake(s => s + 1);
      sizesRef.current?.querySelector("button")?.focus();
      return;
    }
    const max = left(size);
    if (max !== null && qty > max) {
      setError(`Only ${max} ${max === 1 ? "pair" : "pairs"} left in EU ${size}. Lower the quantity to add it.`);
      return;
    }
    addToCart({ id: p.id, ci, size, qty });
    openPanel("cart");
  };

  return (
    <div className="pd-layout">
      <div className="pd-visual" style={{ "--tint": tint(cw.colors[0]) } as React.CSSProperties}>
        <div className="swap" key={ci}><ShoeArt product={p} ci={ci} sticker label={`${p.name} in ${cw.name}`} priority /></div>
      </div>
      <div className="pd-body">
        {children}
        <fieldset className="pd-group">
          <legend>Colour: <span>{cw.name}</span></legend>
          <div className="swatches">
            {p.colorways.map((c, i) => <Swatch key={c.name} cw={c} selected={i === ci} onSelect={() => pickColour(i)} />)}
          </div>
        </fieldset>
        <fieldset className="pd-group">
          <legend>Size (EU)<a href="/size-guide" className="pd-sizeguide">Size guide</a></legend>
          <div className={`size-grid${shake ? " shake" : ""}`} key={shake} ref={sizesRef}>
            {sizesFor(p).map(s => {
              const out = left(s) === 0;
              return (
                <button key={s} type="button" className="size-btn" aria-pressed={size === s} disabled={out}
                  aria-label={out ? `EU ${s}, sold out` : `EU ${s}`} title={out ? "Sold out" : undefined}
                  onClick={() => { setSize(s); setError(""); }}>{s}</button>
              );
            })}
          </div>
          <p className={`pd-stock${size !== null && (left(size) ?? 99) <= 3 ? " low" : ""}`} aria-live="polite">
            {colourSoldOut ? `${cw.name} is sold out in every size. Try another colour.`
              : size !== null && left(size) !== null && left(size)! <= 3 ? `Only ${left(size)} left in EU ${size}.`
              : size !== null && left(size) !== null ? `In stock in EU ${size}.` : ""}
          </p>
          <p className="pd-error" aria-live="assertive">{error}</p>
        </fieldset>
        <div className="pd-buy">
          <Qty value={qty} onChange={setQty} label={p.name} />
          <button className="btn btn-primary pd-add" onClick={add} disabled={colourSoldOut}>{colourSoldOut ? "Sold out" : "Add to bag"}</button>
          <button className="icon-btn pd-wish" aria-pressed={wished} onClick={() => toggleWish(p.id)}
            aria-label={`${wished ? "Remove" : "Save"} ${p.name} ${wished ? "from" : "to"} saved shoes`}>
            <HeartIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
