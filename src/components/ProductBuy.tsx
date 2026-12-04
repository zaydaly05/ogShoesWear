"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, ViewTransition } from "react";
import ShoeArt from "./ShoeArt";
import Swatch from "./Swatch";
import Qty from "./Qty";
import NotifyBack from "./NotifyBack";
import { HeartIcon } from "./Icons";
import { useStore } from "./StoreProvider";
import { sizesFor, tint, type Product } from "@/lib/products";
import { useI18n } from "./I18nProvider";

type Stock = Record<number, Record<number, number>> | null;

export default function ProductBuy({ p, children, fitNote }: {
  p: Product; children: React.ReactNode; fitNote?: { text: string; basis: string; kind: string };
}) {
  const [ci, setCi] = useState(0);
  const [stock, setStock] = useState<Stock>(null);
  const [size, setSize] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const sizesRef = useRef<HTMLDivElement>(null);
  const { addToCart, wish, toggleWish, openPanel } = useStore();
  const router = useRouter();
  const { t } = useI18n();
  const d = t.product;
  const cw = p.colorways[ci];
  const wished = wish.includes(p.id);
  const left = (s: number) => (stock ? stock[ci]?.[s] ?? 0 : null);
  const colourSoldOut = stock ? sizesFor(p).every(s => left(s) === 0) : false;
  // A sold-out size can still be picked, to ask for a notification when it's back.
  const soldOutPick = size !== null && left(size) === 0;

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = Number(q.get("c"));
    if (Number.isInteger(c) && c > 0 && c < p.colorways.length) setCi(c);
    // Arriving from the shop's size filter or a back-in-stock notification: pick that size.
    const sz = Number(q.get("size"));
    if (sizesFor(p).includes(sz)) setSize(sz);
    const ctrl = new AbortController();
    fetch(`/api/stock/${p.id}`, { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : null))
      .then(d => d?.stock && setStock(d.stock))
      .catch(() => {});
    return () => ctrl.abort();
  }, [p.id, p.colorways.length]);

  const pickColour = (i: number) => {
    setCi(i);
    router.replace(`/shoes/${p.id}${i ? `?c=${i}` : ""}`, { scroll: false });
  };

  const add = () => {
    if (colourSoldOut || soldOutPick) return;
    if (!size) {
      setError(d.chooseSize);
      setShake(s => s + 1);
      sizesRef.current?.querySelector("button")?.focus();
      return;
    }
    const max = left(size);
    if (max !== null && qty > max) {
      setError(d.tooMany(max, size));
      return;
    }
    addToCart({ id: p.id, ci, size, qty });
    openPanel("cart");
  };

  return (
    <div className="pd-layout">
      <div className="pd-visual" style={{ "--tint": tint(cw.colors[0]) } as React.CSSProperties}>
        <ViewTransition name={`shoe-${p.id}`} share="morph" default="none">
          <div className="swap" key={ci}><ShoeArt product={p} ci={ci} sticker label={d.pictured(p.name, cw.name)} priority /></div>
        </ViewTransition>
      </div>
      <div className="pd-body">
        {children}
        <fieldset className="pd-group">
          <legend>{d.colour} <span>{cw.name}</span></legend>
          <div className="swatches">
            {p.colorways.map((c, i) => <Swatch key={c.name} cw={c} selected={i === ci} onSelect={() => pickColour(i)} />)}
          </div>
        </fieldset>
        <fieldset className="pd-group">
          <legend>{d.size}<a href="/size-guide" className="pd-sizeguide">{d.sizeGuide}</a></legend>
          {fitNote && (
            <p className="pd-fit" data-fit={fitNote.kind}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17h18M6 17V9m4 8V6m4 11v-7m4 7V8" /></svg>
              <span>{fitNote.text} <a href="#reviews">{fitNote.basis}</a></span>
            </p>
          )}
          <div className={`size-grid${shake ? " shake" : ""}`} key={shake} ref={sizesRef}>
            {sizesFor(p).map(s => {
              const out = left(s) === 0;
              return (
                <button key={s} type="button" className="size-btn" aria-pressed={size === s} data-out={out || undefined}
                  aria-label={out ? d.soldOutSize(s) : d.eu(s)} title={out ? d.soldOut : undefined}
                  onClick={() => { setSize(s); setError(""); }}>{s}</button>
              );
            })}
          </div>
          <p className={`pd-stock${size !== null && (left(size) ?? 99) <= 3 ? " low" : ""}`} aria-live="polite">
            {soldOutPick ? d.soldOutPicked(size, cw.name)
              : colourSoldOut ? (cw.id ? d.colourSoldOutNotify(cw.name) : d.colourSoldOut(cw.name))
              : size !== null && left(size) !== null && left(size)! <= 3 ? d.fewLeft(left(size)!, size)
              : size !== null && left(size) !== null ? d.inStock(size) : ""}
          </p>
          <p className="pd-error" aria-live="assertive">{error}</p>
        </fieldset>
        <div className="pd-buy">
          {soldOutPick && cw.id ? (
            <NotifyBack colorway={cw.id} size={size} returnTo={`/shoes/${p.id}?${ci ? `c=${ci}&` : ""}size=${size}`} />
          ) : (
            <>
              <Qty value={qty} onChange={setQty} label={p.name} />
              <button className="btn btn-primary pd-add" onClick={add} disabled={colourSoldOut || soldOutPick}>{colourSoldOut || soldOutPick ? d.soldOut : d.add}</button>
            </>
          )}
          <button className="icon-btn pd-wish" aria-pressed={wished} onClick={() => toggleWish(p.id)}
            aria-label={wished ? t.card.unsave(p.name) : t.card.save(p.name)}>
            <HeartIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
