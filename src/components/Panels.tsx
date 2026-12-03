"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Drawer from "./Drawer";
import ShoeArt from "./ShoeArt";
import Qty from "./Qty";
import { useStore } from "./StoreProvider";
import { CloseIcon, SearchIcon } from "./Icons";
import { categoryLabel, tint } from "@/lib/products";
import { useCatalog } from "./CatalogProvider";
import { formatMoney } from "@/lib/format";
import { lineKey } from "@/lib/cart";
import { STORE } from "@/lib/config";

export default function Panels() {
  const { panel, openPanel, toast } = useStore();
  const close = () => openPanel(null);
  return (
    <>
      <CartDrawer open={panel === "cart"} onClose={close} />
      <WishDrawer open={panel === "wish"} onClose={close} />
      <SearchDialog open={panel === "search"} onClose={close} />
      <div className={`toast${toast ? " show" : ""}`} role="status" aria-live="polite">{toast}</div>
    </>
  );
}

export function Totals() {
  const { totals } = useStore();
  return (
    <dl className="totals">
      <div><dt>Subtotal</dt><dd>{formatMoney(totals.subtotal)}</dd></div>
      <div><dt>Delivery</dt><dd>{totals.shipping ? formatMoney(totals.shipping) : "Free"}</dd></div>
      <div className="grand"><dt>Total</dt><dd>{formatMoney(totals.total)}</dd></div>
    </dl>
  );
}

function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { cart, totals, setQty, removeLine } = useStore();
  const { get: getProduct } = useCatalog();
  const router = useRouter();
  const left = STORE.freeShippingOver - totals.subtotal;
  const empty = cart.length === 0;

  return (
    <Drawer open={open} onClose={onClose} title="Your bag" footer={!empty && (
      <div className="drawer-foot">
        <Totals />
        <button className="btn btn-primary btn-block" onClick={() => { onClose(); router.push("/checkout"); }}>Check out</button>
      </div>
    )}>
      {empty ? (
        <div className="cart-empty">
          <p>Your bag is empty.</p>
          <Link className="btn btn-primary btn-small" href="/shop" onClick={onClose}>Browse shoes</Link>
        </div>
      ) : (
        <>
          <div className={`ship-meter${left <= 0 ? " done" : ""}`}>
            <p>{left > 0 ? `Add ${formatMoney(left)} more for free delivery.` : "Your order ships free."}</p>
            <div className="meter"><span style={{ width: `${Math.min(100, (totals.subtotal / STORE.freeShippingOver) * 100)}%` }} /></div>
          </div>
          <ul className="cart-lines">
            {cart.map(l => {
              const p = getProduct(l.id);
              if (!p) return null;
              const cw = p.colorways[l.ci] ?? p.colorways[0];
              const key = lineKey(l);
              return (
                <li className="cart-line" key={key}>
                  <Link href={`/shoes/${p.id}?c=${l.ci}`} className="line-visual" style={{ "--tint": tint(cw.colors[0]) } as React.CSSProperties} onClick={onClose} aria-label={`View ${p.name}`}>
                    <ShoeArt product={p} ci={l.ci} />
                  </Link>
                  <div className="line-info">
                    <strong>{p.name}</strong>
                    <span>{cw.name}, EU {l.size}</span>
                    {p.hidden && <span className="line-warn">No longer available. Remove it to check out.</span>}
                    <Qty small value={l.qty} label={p.name} onChange={q => setQty(key, q)} min={0} />
                  </div>
                  <div className="line-side">
                    <span className="line-price">{formatMoney(p.price * l.qty)}</span>
                    <button type="button" className="line-remove" onClick={() => removeLine(key)}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Drawer>
  );
}

function WishDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { wish, toggleWish } = useStore();
  const { get: getProduct } = useCatalog();
  return (
    <Drawer open={open} onClose={onClose} title="Saved shoes">
      {wish.length === 0 ? (
        <div className="cart-empty"><p>Tap the heart on any shoe to save it here.</p></div>
      ) : (
        <ul className="cart-lines">
          {wish.map(id => {
            const p = getProduct(id);
            if (!p) return null;
            return (
              <li className="cart-line" key={id}>
                <Link href={`/shoes/${p.id}`} className="line-visual" style={{ "--tint": tint(p.colorways[0].colors[0]) } as React.CSSProperties} onClick={onClose} aria-label={`View ${p.name}`}>
                  <ShoeArt product={p} />
                </Link>
                <div className="line-info"><strong>{p.name}</strong><span>{categoryLabel(p.category)}</span></div>
                <div className="line-side">
                  <span className="line-price">{formatMoney(p.price)}</span>
                  <button type="button" className="line-remove" onClick={() => toggleWish(id)}>Remove</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}

function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const { products } = useCatalog();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setQ(""); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open]);

  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return products.filter(p =>
      [p.name, p.category, p.gender, p.silhouette, p.description, ...p.colorways.map(c => c.name)].join(" ").toLowerCase().includes(t));
  }, [q, products]);

  return (
    <dialog ref={ref} className="search-dialog" aria-label="Search shoes" onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      <div className="search-box">
        <SearchIcon />
        <label className="visually-hidden" htmlFor="search-input">Search shoes</label>
        <input id="search-input" type="search" placeholder="Search by name, style or colour" autoComplete="off" autoFocus value={q} onChange={e => setQ(e.target.value)} />
        <button className="icon-btn" onClick={onClose} aria-label="Close search"><CloseIcon /></button>
      </div>
      <ul className="search-results">
        {!q.trim() && <li className="search-hint">Try &quot;running&quot;, &quot;high&quot;, &quot;kids&quot; or &quot;volt&quot;.</li>}
        {q.trim() && hits.length === 0 && <li className="search-hint">No shoes match &quot;{q}&quot;. Try a style like running or lifestyle.</li>}
        {hits.map(p => (
          <li key={p.id}>
            <Link href={`/shoes/${p.id}`} onClick={onClose}>
              <span className="line-visual" style={{ "--tint": tint(p.colorways[0].colors[0]) } as React.CSSProperties}><ShoeArt product={p} /></span>
              <span><span className="s-name">{p.name}</span><br /><span className="s-cat">{categoryLabel(p.category)}</span></span>
              <span className="s-price">{formatMoney(p.price)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
