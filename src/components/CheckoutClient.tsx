"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import ShoeArt from "./ShoeArt";
import { Totals } from "./Panels";
import { useStore } from "./StoreProvider";
import { getProduct } from "@/lib/products";
import { formatMoney } from "@/lib/format";
import { lineKey } from "@/lib/cart";
import { STORE } from "@/lib/config";

type Method = "card" | "cod";
const FIELD_MSG: Record<string, string> = {
  name: "Enter your full name.",
  phone: "Enter a phone number so the courier can reach you.",
  email: "Enter a valid email, or leave it empty.",
  city: "Enter your city.",
  address: "Enter your street, building and floor."
};

interface CodOrder { id: string; name: string; phone: string; whatsapp?: string }

export default function CheckoutClient() {
  const { cart, totals, ready, clearCart } = useStore();
  const cancelled = useSearchParams().get("cancelled") === "1";
  const [method, setMethod] = useState<Method>("card");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<CodOrder | null>(null);
  const [doneShoe, setDoneShoe] = useState(cart[0]);

  if (done) {
    const p = doneShoe && getProduct(doneShoe.id);
    return (
      <section className="message-page confirm">
        {p && <div className="confirm-shoe" aria-hidden="true"><ShoeArt product={p} ci={doneShoe.ci} sticker /></div>}
        <h1 className="sticker-type" data-text="Order placed.">Order placed.</h1>
        <p>Thanks, {done.name}. Your order number is <strong>{done.id}</strong>.</p>
        <p>We&apos;ll call or message {done.phone} to confirm before it ships. Pay the courier when it arrives.</p>
        <div className="confirm-actions">
          {done.whatsapp && <a className="btn btn-ghost" href={done.whatsapp} target="_blank" rel="noopener noreferrer">Send order on WhatsApp</a>}
          <Link className="btn btn-primary" href="/">Keep shopping</Link>
        </div>
      </section>
    );
  }

  if (ready && cart.length === 0) {
    return (
      <section className="message-page">
        <h1>Your bag is empty</h1>
        <p>Add a pair to your bag to check out.</p>
        <Link className="btn btn-primary" href="/#shop">Browse shoes</Link>
      </section>
    );
  }

  async function payByCard() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || "We couldn't start the payment. Try again in a moment.");
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't start the payment. Try again in a moment.");
      setBusy(false);
    }
  }

  function validate(form: HTMLFormElement) {
    const errs: Record<string, string> = {};
    for (const el of Array.from(form.elements) as HTMLInputElement[]) {
      if (!el.name || !(el.name in FIELD_MSG)) continue;
      const ok = el.checkValidity() && (!el.required || el.value.trim() !== "");
      if (!ok) errs[el.name] = FIELD_MSG[el.name];
    }
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) (form.elements.namedItem(first) as HTMLInputElement)?.focus();
    return !first;
  }

  function placeCod(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validate(form)) return;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const id = "OG-" + Date.now().toString(36).toUpperCase().slice(-6);
    let whatsapp: string | undefined;
    if (STORE.whatsapp) {
      const text = [
        `New order ${id} (cash on delivery)`,
        ...cart.map(l => {
          const p = getProduct(l.id)!;
          return `${l.qty} x ${p.name} (${p.colorways[l.ci].name}, EU ${l.size}) ${formatMoney(p.price * l.qty)}`;
        }),
        `Total: ${formatMoney(totals.total)}`,
        `${d.name}, ${d.phone}`,
        `${d.address}${d.area ? ", " + d.area : ""}, ${d.city}`,
        d.notes ? `Notes: ${d.notes}` : ""
      ].filter(Boolean).join("\n");
      whatsapp = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(text)}`;
    }
    setDoneShoe(cart[0]);
    setDone({ id, name: d.name.split(" ")[0], phone: d.phone, whatsapp });
    clearCart();
    window.scrollTo({ top: 0 });
  }

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, optional = false) => (
    <div className={`field${errors[name] ? " invalid" : ""}`}>
      <label htmlFor={`co-${name}`}>{label}{optional && <span className="optional"> (optional)</span>}</label>
      <input id={`co-${name}`} name={name} required={!optional} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `err-${name}` : undefined}
        onBlur={e => { if (errors[name] && e.currentTarget.checkValidity() && e.currentTarget.value.trim()) setErrors(x => ({ ...x, [name]: "" })); }}
        {...props} />
      {errors[name] && <p className="field-error" id={`err-${name}`}>{errors[name]}</p>}
    </div>
  );

  return (
    <div className="checkout-page">
      <h1>Check out</h1>
      {cancelled && <p className="notice">Payment cancelled. Nothing was charged and your bag is saved.</p>}
      <div className="co-layout">
        <div className="co-main">
          <fieldset className="co-methods">
            <legend>How would you like to pay?</legend>
            <label className="radio-card">
              <input type="radio" name="method" checked={method === "card"} onChange={() => setMethod("card")} />
              <span><strong>Pay now by card</strong>Visa, Mastercard, Apple Pay or Google Pay. Secure checkout by Stripe.</span>
            </label>
            <label className="radio-card">
              <input type="radio" name="method" checked={method === "cod"} onChange={() => setMethod("cod")} />
              <span><strong>Cash on delivery</strong>Pay the courier in cash when your shoes arrive.</span>
            </label>
          </fieldset>

          {method === "card" ? (
            <div className="co-card">
              <p>You&apos;ll enter your delivery address and card details on Stripe&apos;s secure page, then come straight back here.</p>
              <button className="btn btn-primary btn-block" onClick={payByCard} disabled={busy || !ready}>
                {busy ? "Opening secure payment…" : `Pay ${formatMoney(totals.total)} securely`}
              </button>
              {error && <p className="form-error" role="alert">{error}</p>}
              <p className="secure-note">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
                Payments are encrypted and processed by Stripe. We never see or store your card number.
              </p>
            </div>
          ) : (
            <form className="co-form" noValidate onSubmit={placeCod}>
              <fieldset>
                <legend>Contact</legend>
                {field("name", "Full name", { autoComplete: "name" })}
                <div className="field-row">
                  {field("phone", "Phone", { type: "tel", autoComplete: "tel", inputMode: "tel", pattern: "[\\d\\s\\+\\(\\)\\-]{7,}" })}
                  {field("email", "Email", { type: "email", autoComplete: "email" }, true)}
                </div>
              </fieldset>
              <fieldset>
                <legend>Delivery address</legend>
                <div className="field-row">
                  {field("city", "City", { autoComplete: "address-level2" })}
                  {field("area", "Area", { autoComplete: "address-level3" }, true)}
                </div>
                {field("address", "Street, building and floor", { autoComplete: "street-address" })}
                <div className="field">
                  <label htmlFor="co-notes">Notes for the courier <span className="optional">(optional)</span></label>
                  <textarea id="co-notes" name="notes" rows={2} />
                </div>
              </fieldset>
              <button className="btn btn-primary btn-block" type="submit" disabled={!ready}>Place order</button>
            </form>
          )}
        </div>

        <aside className="co-summary" aria-label="Order summary">
          <h2>Order summary</h2>
          <ul className="co-lines">
            {cart.map(l => {
              const p = getProduct(l.id)!;
              return (
                <li key={lineKey(l)}>
                  <div className="line-visual"><ShoeArt product={p} ci={l.ci} /></div>
                  <div><strong>{p.name}</strong>{p.colorways[l.ci].name}, EU {l.size}, qty {l.qty}</div>
                  <span>{formatMoney(p.price * l.qty)}</span>
                </li>
              );
            })}
          </ul>
          <Totals />
        </aside>
      </div>
    </div>
  );
}
