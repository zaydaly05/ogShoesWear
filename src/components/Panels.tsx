"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Drawer from "./Drawer";
import ShoeArt from "./ShoeArt";
import Qty from "./Qty";
import { useStore } from "./StoreProvider";
import { CloseIcon, SearchIcon } from "./Icons";
import { tint } from "@/lib/products";
import { useCatalog } from "./CatalogProvider";
import { useAuth } from "./AuthProvider";
import { useI18n } from "./I18nProvider";
import { lineKey } from "@/lib/cart";
import { STORE } from "@/lib/config";

export default function Panels({ minFee }: { minFee?: number }) {
  const { panel, openPanel, toast } = useStore();
  const close = () => openPanel(null);
  return (
    <>
      <CartDrawer open={panel === "cart"} onClose={close} minFee={minFee} />
      <WishDrawer open={panel === "wish"} onClose={close} />
      <SearchDialog open={panel === "search"} onClose={close} />
      <div className={`toast${toast ? " show" : ""}`} role="status" aria-live="polite">{toast}</div>
    </>
  );
}

/**
 * Order totals. In the bag, delivery isn't known yet (it depends on the governorate),
 * so it shows the lowest fee. At checkout, pass the worked-out totals.
 */
export function Totals({ minFee, checkout }: {
  minFee?: number;
  checkout?: { shipping: number | null; discount: number; total: number; code?: string; credit?: number; creditCode?: string };
}) {
  const { totals } = useStore();
  const { t, money: formatMoney } = useI18n();
  const b = t.bag;
  const free = totals.subtotal >= STORE.freeShippingOver;
  let delivery: string;
  if (checkout) delivery = checkout.shipping === null ? t.checkout.chooseGovFirst : checkout.shipping ? formatMoney(checkout.shipping) : b.free;
  else delivery = free ? b.free : b.deliveryFrom(formatMoney(minFee ?? STORE.shippingFee));
  return (
    <dl className="totals">
      <div><dt>{b.subtotal}</dt><dd>{formatMoney(totals.subtotal)}</dd></div>
      <div><dt>{b.delivery}</dt><dd className={checkout?.shipping === null || (!checkout && !free) ? "muted" : undefined}>{delivery}</dd></div>
      {checkout && checkout.discount > 0 && (
        <div className="discount"><dt>{checkout.code ? b.discountCode(checkout.code) : b.discount}</dt><dd dir="ltr">−{formatMoney(checkout.discount)}</dd></div>
      )}
      {checkout && !!checkout.credit && checkout.credit > 0 && (
        <div className="discount"><dt>{b.creditLine(checkout.creditCode ?? "")}</dt><dd dir="ltr">−{formatMoney(checkout.credit)}</dd></div>
      )}
      {checkout && <div className="grand"><dt>{b.total}</dt><dd>{formatMoney(checkout.total)}</dd></div>}
    </dl>
  );
}

function CartDrawer({ open, onClose, minFee }: { open: boolean; onClose: () => void; minFee?: number }) {
  const { cart, totals, setQty, removeLine } = useStore();
  const { get: getProduct } = useCatalog();
  const router = useRouter();
  const { user } = useAuth();
  const { t, money: formatMoney } = useI18n();
  const b = t.bag;
  const left = STORE.freeShippingOver - totals.subtotal;
  const empty = cart.length === 0;

  return (
    <Drawer open={open} onClose={onClose} title={b.title} closeLabel={b.close(b.title)} footer={!empty && (
      <div className="drawer-foot">
        <Totals minFee={minFee} />
        <button className="btn btn-primary btn-block" onClick={() => { onClose(); router.push(user ? "/checkout" : "/login?next=%2Fcheckout"); }}>
          {user ? b.checkout : b.signInCheckout}
        </button>
      </div>
    )}>
      {empty ? (
        <div className="cart-empty">
          <p>{b.empty}</p>
          <Link className="btn btn-primary btn-small" href="/shop" onClick={onClose}>{b.browse}</Link>
        </div>
      ) : (
        <>
          <div className={`ship-meter${left <= 0 ? " done" : ""}`}>
            <p>{left > 0 ? b.freeMore(formatMoney(left)) : b.shipsFree}</p>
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
                  <Link href={`/shoes/${p.id}?c=${l.ci}`} className="line-visual" style={{ "--tint": tint(cw.colors[0]) } as React.CSSProperties} onClick={onClose} aria-label={b.view(p.name)}>
                    <ShoeArt product={p} ci={l.ci} />
                  </Link>
                  <div className="line-info">
                    <strong>{p.name}</strong>
                    <span>{b.line(cw.name, l.size)}</span>
                    {p.hidden && <span className="line-warn">{b.gone}</span>}
                    <Qty small value={l.qty} label={p.name} onChange={q => setQty(key, q)} min={0} />
                  </div>
                  <div className="line-side">
                    <span className="line-price">{formatMoney(p.price * l.qty)}</span>
                    <button type="button" className="line-remove" onClick={() => removeLine(key)}>{b.remove}</button>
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
  const { t, cat, money: formatMoney } = useI18n();
  const b = t.bag;
  return (
    <Drawer open={open} onClose={onClose} title={b.saved} closeLabel={b.close(b.saved)}>
      {wish.length === 0 ? (
        <div className="cart-empty"><p>{b.savedEmpty}</p></div>
      ) : (
        <ul className="cart-lines">
          {wish.map(id => {
            const p = getProduct(id);
            if (!p) return null;
            return (
              <li className="cart-line" key={id}>
                <Link href={`/shoes/${p.id}`} className="line-visual" style={{ "--tint": tint(p.colorways[0].colors[0]) } as React.CSSProperties} onClick={onClose} aria-label={b.view(p.name)}>
                  <ShoeArt product={p} />
                </Link>
                <div className="line-info"><strong>{p.name}</strong><span>{cat(p.category)}</span></div>
                <div className="line-side">
                  <span className="line-price">{formatMoney(p.price)}</span>
                  <button type="button" className="line-remove" onClick={() => toggleWish(id)}>{b.remove}</button>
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
  const { t: tr, cat, money: formatMoney } = useI18n();
  const s = tr.search;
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
      [p.name, p.category, cat(p.category), p.gender, tr.gender[p.gender] ?? "", p.silhouette, p.description, ...p.colorways.map(c => c.name)].join(" ").toLowerCase().includes(t));
  }, [q, products, cat, tr]);

  return (
    <dialog ref={ref} className="search-dialog" aria-label={s.label} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      <div className="search-box">
        <SearchIcon />
        <label className="visually-hidden" htmlFor="search-input">{s.label}</label>
        <input id="search-input" type="search" placeholder={s.placeholder} autoComplete="off" autoFocus value={q} onChange={e => setQ(e.target.value)} />
        <button className="icon-btn" onClick={onClose} aria-label={s.close}><CloseIcon /></button>
      </div>
      <ul className="search-results">
        {!q.trim() && <li className="search-hint">{s.hint}</li>}
        {q.trim() && hits.length === 0 && <li className="search-hint">{s.none(q)}</li>}
        {hits.map(p => (
          <li key={p.id}>
            <Link href={`/shoes/${p.id}`} onClick={onClose}>
              <span className="line-visual" style={{ "--tint": tint(p.colorways[0].colors[0]) } as React.CSSProperties}><ShoeArt product={p} /></span>
              <span><span className="s-name">{p.name}</span><br /><span className="s-cat">{cat(p.category)}</span></span>
              <span className="s-price">{formatMoney(p.price)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
