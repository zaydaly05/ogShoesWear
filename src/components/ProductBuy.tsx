"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import ShoeArt from "./ShoeArt";
import Swatch from "./Swatch";
import Qty from "./Qty";
import { HeartIcon } from "./Icons";
import { useStore } from "./StoreProvider";
import { sizesFor, tint, type Product } from "@/lib/products";

export default function ProductBuy({ p, initialCi, children }: { p: Product; initialCi: number; children: React.ReactNode }) {
  const [ci, setCi] = useState(initialCi);
  const [size, setSize] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const sizesRef = useRef<HTMLDivElement>(null);
  const { addToCart, wish, toggleWish, openPanel } = useStore();
  const router = useRouter();
  const cw = p.colorways[ci];
  const wished = wish.includes(p.id);

  const pickColour = (i: number) => {
    setCi(i);
    router.replace(`/shoes/${p.id}${i ? `?c=${i}` : ""}`, { scroll: false });
  };

  const add = () => {
    if (!size) {
      setError("Choose a size to add this pair to your bag.");
      setShake(s => s + 1);
      sizesRef.current?.querySelector("button")?.focus();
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
          <legend>Size (EU)<a href="/#sizes" className="pd-sizeguide">Size guide</a></legend>
          <div className={`size-grid${shake ? " shake" : ""}`} key={shake} ref={sizesRef}>
            {sizesFor(p).map(s => (
              <button key={s} type="button" className="size-btn" aria-pressed={size === s} onClick={() => { setSize(s); setError(""); }}>{s}</button>
            ))}
          </div>
          <p className="pd-error" aria-live="assertive">{error}</p>
        </fieldset>
        <div className="pd-buy">
          <Qty value={qty} onChange={setQty} label={p.name} />
          <button className="btn btn-primary pd-add" onClick={add}>Add to bag</button>
          <button className="icon-btn pd-wish" aria-pressed={wished} onClick={() => toggleWish(p.id)}
            aria-label={`${wished ? "Remove" : "Save"} ${p.name} ${wished ? "from" : "to"} saved shoes`}>
            <HeartIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
