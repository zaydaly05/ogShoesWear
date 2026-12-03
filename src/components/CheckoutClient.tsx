"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ShoeArt from "./ShoeArt";
import { Totals } from "./Panels";
import { useStore } from "./StoreProvider";
import { useCatalog } from "./CatalogProvider";
import { useAuth } from "./AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { formatMoney } from "@/lib/format";
import { lineKey } from "@/lib/cart";
import { GOVERNORATES, STORE, normaliseEgyptPhone } from "@/lib/config";

type Method = "card" | "cod";
const FIELD_MSG: Record<string, string> = {
  name: "Enter your full name.",
  phone: "Enter an Egyptian mobile number, for example 010 1234 5678.",
  governorate: "Choose your governorate.",
  email: "Enter a valid email address.",
  city: "Enter your city.",
  address: "Enter your street, building and floor."
};

interface CodOrder { id: string; name: string; phone: string; total: number; whatsapp?: string }

export default function CheckoutClient() {
  const { cart, totals, ready, clearCart } = useStore();
  const { get: getProduct } = useCatalog();
  const { user } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const [saveDetails, setSaveDetails] = useState(true);
  const unavailable = cart.filter(l => getProduct(l.id)?.hidden).map(l => getProduct(l.id)!.name);

  // Signed in: fill in the saved name, phone and address (only fields still empty).
  useEffect(() => {
    if (!user) return;
    const sb = supabaseBrowser();
    Promise.all([
      sb.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
      sb.from("addresses").select("full_name, phone, governorate, city, street, building").eq("user_id", user.id)
        .order("is_default", { ascending: false }).limit(1).maybeSingle()
    ]).then(([{ data: prof }, { data: addr }]) => {
      const form = formRef.current;
      if (!form) return;
      const values: Record<string, string | null | undefined> = {
        name: addr?.full_name || prof?.full_name || user.name, phone: addr?.phone || prof?.phone, email: user.email,
        governorate: addr?.governorate, city: addr?.city, address: addr?.street, area: addr?.building
      };
      for (const [k, v] of Object.entries(values)) {
        const el = form.elements.namedItem(k) as HTMLInputElement | HTMLSelectElement | null;
        if (el && v && !el.value) el.value = v;
      }
    });
  }, [user]);

  async function rememberDetails(d: Record<string, string>) {
    if (!user || !saveDetails) return;
    const sb = supabaseBrowser();
    const phone = normaliseEgyptPhone(d.phone) ?? d.phone;
    await sb.from("profiles").update({ full_name: d.name, phone }).eq("id", user.id);
    const address = { full_name: d.name, phone, governorate: d.governorate, city: d.city, street: d.address, building: d.area || null };
    const { data: existing } = await sb.from("addresses").select("id").eq("user_id", user.id).eq("is_default", true).maybeSingle();
    if (existing) await sb.from("addresses").update(address).eq("id", existing.id);
    else await sb.from("addresses").insert({ ...address, user_id: user.id, is_default: true });
  }
  const [method, setMethod] = useState<Method>("cod");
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
        <p>We&apos;ll call or message {done.phone} to confirm before it ships. Pay the courier {formatMoney(done.total)} in cash when it arrives.</p>
        <div className="confirm-actions">
          {done.whatsapp && <a className="btn btn-ghost" href={done.whatsapp} target="_blank" rel="noopener noreferrer">Send order on WhatsApp</a>}
          {user && <Link className="btn btn-ghost" href={`/account/orders/${done.id}`}>Track this order</Link>}
          <Link className="btn btn-primary" href="/shop">Keep shopping</Link>
        </div>
      </section>
    );
  }

  if (ready && cart.length === 0) {
    return (
      <section className="message-page">
        <h1>Your bag is empty</h1>
        <p>Add a pair to your bag to check out.</p>
        <Link className="btn btn-primary" href="/shop">Browse shoes</Link>
      </section>
    );
  }

  function validate(form: HTMLFormElement) {
    const errs: Record<string, string> = {};
    for (const el of Array.from(form.elements) as HTMLInputElement[]) {
      if (!el.name || !(el.name in FIELD_MSG)) continue;
      let ok = el.checkValidity() && (!el.required || el.value.trim() !== "");
      if (ok && el.name === "phone") ok = normaliseEgyptPhone(el.value) !== null;
      if (!ok) errs[el.name] = FIELD_MSG[el.name];
    }
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) (form.elements.namedItem(first) as HTMLInputElement)?.focus();
    return !first;
  }

  async function placeOrder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (busy || !validate(form)) return;
    if (unavailable.length) {
      setError(`${unavailable.join(", ")} ${unavailable.length === 1 ? "is" : "are"} no longer available. Remove ${unavailable.length === 1 ? "it" : "them"} from your bag to check out.`);
      return;
    }
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method,
          items: cart,
          customer: {
            name: d.name, phone: d.phone, email: d.email, governorate: d.governorate,
            city: d.city, address: [d.address, d.area].filter(Boolean).join(", "), notes: d.notes
          }
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.order) await rememberDetails(d).catch(() => {});
      if (!res.ok || !data.order) {
        if (data.field) setErrors(x => ({ ...x, [data.field]: data.error }));
        throw new Error(data.error || "We couldn't place your order. Try again in a moment.");
      }
      if (data.checkoutUrl) {
        // Card: go to Kashier's secure page. The bag is cleared once the payment is confirmed.
        window.location.assign(data.checkoutUrl);
        return;
      }
      const id: string = data.order.order_number;
      let whatsapp: string | undefined;
      if (STORE.whatsapp) {
        const text = [
          `Order ${id} (cash on delivery)`,
          ...cart.map(l => {
            const p = getProduct(l.id);
            return p ? `${l.qty} x ${p.name} (${(p.colorways[l.ci] ?? p.colorways[0]).name}, EU ${l.size})` : "";
          }),
          `Total: ${formatMoney(data.order.total)}`
        ].join("\n");
        whatsapp = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(text)}`;
      }
      setDoneShoe(cart[0]);
      setDone({ id, name: d.name.split(" ")[0], phone: d.phone, total: Number(data.order.total), whatsapp });
      clearCart();
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't place your order. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, optional = false) => (
    <div className={`field${errors[name] ? " invalid" : ""}`}>
      <label htmlFor={`co-${name}`}>{label}{optional && <span className="optional"> (optional)</span>}</label>
      <input id={`co-${name}`} name={name} required={!optional} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `err-${name}` : undefined}
        onChange={e => { if (errors[name] && e.currentTarget.checkValidity() && e.currentTarget.value.trim() && (name !== "phone" || normaliseEgyptPhone(e.currentTarget.value))) setErrors(x => ({ ...x, [name]: "" })); }}
        {...props} />
      {errors[name] && <p className="field-error" id={`err-${name}`}>{errors[name]}</p>}
    </div>
  );

  return (
    <div className="checkout-page">
      <h1>Check out</h1>
      <div className="co-layout">
        <div className="co-main">
          <fieldset className="co-methods">
            <legend>How would you like to pay?</legend>
            <label className="radio-card">
              <input type="radio" name="method" checked={method === "cod"} onChange={() => setMethod("cod")} />
              <span><strong>Cash on delivery</strong>Pay the courier in cash when your shoes arrive.</span>
            </label>
            <label className="radio-card">
              <input type="radio" name="method" checked={method === "card"} onChange={() => setMethod("card")} />
              <span><strong>Pay now by card or wallet</strong>Visa, Mastercard, Meeza or mobile wallet, on Kashier&apos;s secure page.</span>
            </label>
          </fieldset>

            <form className="co-form" noValidate onSubmit={placeOrder} ref={formRef}>
              <fieldset>
                <legend>Contact</legend>
                {field("name", "Full name", { autoComplete: "name", minLength: 2 })}
                <div className="field-row">
                  {field("phone", "Mobile number", { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "010 1234 5678" })}
                  {field("email", "Email", { type: "email", autoComplete: "email" }, method !== "card")}
                </div>
              </fieldset>
              <fieldset>
                <legend>Delivery address</legend>
                <div className={`field${errors.governorate ? " invalid" : ""}`}>
                  <label htmlFor="co-governorate">Governorate</label>
                  <select id="co-governorate" name="governorate" required defaultValue="" autoComplete="address-level1"
                    aria-invalid={!!errors.governorate} aria-describedby={errors.governorate ? "err-governorate" : undefined}
                    onChange={() => errors.governorate && setErrors(x => ({ ...x, governorate: "" }))}>
                    <option value="" disabled>Choose a governorate</option>
                    {GOVERNORATES.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                  {errors.governorate && <p className="field-error" id="err-governorate">{errors.governorate}</p>}
                </div>
                <div className="field-row">
                  {field("city", "City or district", { autoComplete: "address-level2", minLength: 2 })}
                  {field("area", "Area", { autoComplete: "address-level3" }, true)}
                </div>
                {field("address", "Street, building and floor", { autoComplete: "street-address", minLength: 4 })}
                <div className="field">
                  <label htmlFor="co-notes">Notes for the courier <span className="optional">(optional)</span></label>
                  <textarea id="co-notes" name="notes" rows={2} />
                </div>
              </fieldset>
              {user ? (
                <label className="check-row">
                  <input type="checkbox" checked={saveDetails} onChange={e => setSaveDetails(e.target.checked)} />
                  <span>Save these details to my account for next time</span>
                </label>
              ) : (
                <p className="fine-print"><Link href="/login?next=/checkout">Sign in with Google</Link> to fill this in for you next time and track your order. Optional.</p>
              )}
              <button className="btn btn-primary btn-block" type="submit" disabled={!ready || busy}>
                {busy ? (method === "card" ? "Opening secure payment…" : "Placing your order…")
                  : method === "card" ? `Continue to pay ${formatMoney(totals.total)}` : `Place order, pay ${formatMoney(totals.total)} on delivery`}
              </button>
              {error && <p className="form-error" role="alert">{error}</p>}
              {method === "card" && (
                <p className="secure-note">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
                  You&apos;ll pay on Kashier&apos;s secure page, then come straight back here. We never see or store your card number.
                </p>
              )}
            </form>
        </div>

        <aside className="co-summary" aria-label="Order summary">
          <h2>Order summary</h2>
          <ul className="co-lines">
            {cart.map(l => {
              const p = getProduct(l.id);
              if (!p) return null;
              return (
                <li key={lineKey(l)}>
                  <div className="line-visual"><ShoeArt product={p} ci={l.ci} /></div>
                  <div><strong>{p.name}</strong>{(p.colorways[l.ci] ?? p.colorways[0]).name}, EU {l.size}, qty {l.qty}{p.hidden && <><br /><span className="line-warn">No longer available</span></>}</div>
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
