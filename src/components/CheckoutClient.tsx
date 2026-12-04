"use client";

import OrderUpdates from "./OrderUpdates";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ShoeArt from "./ShoeArt";
import { Totals } from "./Panels";
import { useStore } from "./StoreProvider";
import { useCatalog } from "./CatalogProvider";
import { useAuth } from "./AuthProvider";
import { useI18n } from "./I18nProvider";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { checkoutTotals, lineKey, type Credit, type Promo } from "@/lib/cart";
import { checkCredit, checkPromo } from "@/app/checkout/actions";
import { GOVERNORATES, STORE, normaliseEgyptPhone } from "@/lib/config";

type Method = "card" | "cod";

interface CodOrder { id: string; name: string; phone: string; total: number; whatsapp?: string }

export default function CheckoutClient({ rates }: { rates: Record<string, number> }) {
  const { cart, totals, ready, clearCart } = useStore();
  const { get: getProduct } = useCatalog();
  const { user } = useAuth();
  const { t, money: formatMoney, gov } = useI18n();
  const c = t.checkout;
  const FIELD_MSG = c.fields;
  const formRef = useRef<HTMLFormElement>(null);
  const [saveDetails, setSaveDetails] = useState(true);
  const [govSel, setGov] = useState("");
  const [promo, setPromo] = useState<Promo | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState("");
  const [credit, setCredit] = useState<Credit | null>(null);
  const [creditInput, setCreditInput] = useState("");
  const [creditBusy, setCreditBusy] = useState(false);
  const [creditError, setCreditError] = useState("");
  const [myCredits, setMyCredits] = useState<Credit[]>([]);
  const sums = checkoutTotals(totals.subtotal, govSel && govSel in rates ? rates[govSel] : null, promo, credit);
  // Store credit covers everything: nothing to pay, so it goes through as a cash order with 0 to collect.
  const covered = sums.shipping !== null && sums.creditUsed > 0 && sums.total <= 0;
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
      const g = form.elements.namedItem("governorate") as HTMLSelectElement | null;
      if (g?.value) setGov(g.value);
    });
    // Store credit and gift cards linked to this account.
    sb.from("store_credits").select("code, balance, expires_at").eq("user_id", user.id).eq("is_active", true).gt("balance", 0)
      .order("created_at").then(({ data }) => {
        const now = Date.now();
        setMyCredits((data ?? []).filter(r => !r.expires_at || new Date(r.expires_at).getTime() > now)
          .map(r => ({ code: r.code, balance: Number(r.balance) })));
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
        <h1 className="sticker-type" data-text={c.placed}>{c.placed}</h1>
        <p>{c.thanks(done.name)} {c.number} <strong dir="ltr">{done.id}</strong>.</p>
        <p>{done.total > 0 ? c.callYou(done.phone, formatMoney(done.total)) : c.callYouPaid(done.phone)}</p>
        <div className="confirm-actions">
          {done.whatsapp && <a className="btn btn-ghost" href={done.whatsapp} target="_blank" rel="noopener noreferrer">{c.whatsapp}</a>}
          {user && <Link className="btn btn-ghost" href={`/account/orders/${done.id}`}>{c.track}</Link>}
          <Link className="btn btn-primary" href="/shop">{c.keepShopping}</Link>
        </div>
        {user && <OrderUpdates />}
      </section>
    );
  }

  if (ready && cart.length === 0) {
    return (
      <section className="message-page">
        <h1>{c.emptyTitle}</h1>
        <p>{c.emptyBody}</p>
        <Link className="btn btn-primary" href="/shop">{t.bag.browse}</Link>
      </section>
    );
  }

  async function applyPromo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (promoBusy) return;
    if (!promoInput.trim()) { setPromoError(c.promoEmpty); return; }
    setPromoBusy(true);
    const res = await checkPromo(promoInput).catch(() => ({ error: c.promoOff }));
    setPromoBusy(false);
    if ("promo" in res) { setPromo(res.promo); setPromoError(""); }
    else setPromoError(res.error);
  }

  async function applyCredit(code: string) {
    if (creditBusy) return;
    if (!code.trim()) { setCreditError(c.creditEmpty); return; }
    setCreditBusy(true);
    const res = await checkCredit(code).catch(() => ({ error: c.creditOff }));
    setCreditBusy(false);
    if ("credit" in res) { setCredit(res.credit); setCreditError(""); setCreditInput(""); }
    else setCreditError(res.error);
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
      setError(c.goneError(unavailable));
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
          method: covered ? "cod" : method,
          items: cart,
          promo: promo && sums.promoOk ? promo.code : undefined,
          credit: credit?.code,
          customer: {
            name: d.name, phone: d.phone, email: d.email, governorate: d.governorate,
            city: d.city, address: [d.address, d.area].filter(Boolean).join(", "), notes: d.notes
          }
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.order) await rememberDetails(d).catch(() => {});
      if (res.status === 401 && data.signIn) {
        // Session ended while on this page: sign in again, then come straight back.
        window.location.assign("/login?next=%2Fcheckout");
        return;
      }
      if (!res.ok || !data.order) {
        if (data.field) setErrors(x => ({ ...x, [data.field]: data.error }));
        throw new Error(data.error || c.failed);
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
          c.waOrder(id),
          ...cart.map(l => {
            const p = getProduct(l.id);
            return p ? `${l.qty} x ${p.name} (${(p.colorways[l.ci] ?? p.colorways[0]).name}, EU ${l.size})` : "";
          }),
          c.waTotal(formatMoney(Number(data.order.total)))
        ].join("\n");
        whatsapp = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(text)}`;
      }
      setDoneShoe(cart[0]);
      setDone({ id, name: d.name.split(" ")[0], phone: d.phone, total: Number(data.order.total), whatsapp });
      clearCart();
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : c.failed);
    } finally {
      setBusy(false);
    }
  }

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, optional = false) => (
    <div className={`field${errors[name] ? " invalid" : ""}`}>
      <label htmlFor={`co-${name}`}>{label}{optional && <span className="optional"> {c.optional}</span>}</label>
      <input id={`co-${name}`} name={name} required={!optional} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `err-${name}` : undefined}
        onChange={e => { if (errors[name] && e.currentTarget.checkValidity() && e.currentTarget.value.trim() && (name !== "phone" || normaliseEgyptPhone(e.currentTarget.value))) setErrors(x => ({ ...x, [name]: "" })); }}
        {...props} />
      {errors[name] && <p className="field-error" id={`err-${name}`}>{errors[name]}</p>}
    </div>
  );

  return (
    <div className="checkout-page">
      <h1>{c.title}</h1>
      <div className="co-layout">
        <div className="co-main">
          <fieldset className="co-methods" disabled={covered}>
            <legend>{c.pay}</legend>
            {covered && <p className="co-covered" role="status">{c.creditCovers}</p>}
            <label className="radio-card">
              <input type="radio" name="method" checked={covered || method === "cod"} onChange={() => setMethod("cod")} />
              <span><strong>{c.cod}</strong>{c.codText}</span>
            </label>
            <label className="radio-card">
              <input type="radio" name="method" checked={!covered && method === "card"} onChange={() => setMethod("card")} />
              <span><strong>{c.card}</strong>{c.cardText}</span>
            </label>
          </fieldset>

            <form className="co-form" noValidate onSubmit={placeOrder} ref={formRef}>
              <fieldset>
                <legend>{c.contact}</legend>
                {field("name", c.name, { autoComplete: "name", minLength: 2 })}
                <div className="field-row">
                  {field("phone", c.phone, { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "010 1234 5678", dir: "ltr" })}
                  {field("email", c.email, { type: "email", autoComplete: "email", dir: "ltr" }, covered || method !== "card")}
                </div>
              </fieldset>
              <fieldset>
                <legend>{c.address}</legend>
                <div className={`field${errors.governorate ? " invalid" : ""}`}>
                  <label htmlFor="co-governorate">{c.governorate}</label>
                  <select id="co-governorate" name="governorate" required defaultValue="" autoComplete="address-level1"
                    aria-invalid={!!errors.governorate} aria-describedby={errors.governorate ? "err-governorate" : undefined}
                    onChange={e => { setGov(e.target.value); if (errors.governorate) setErrors(x => ({ ...x, governorate: "" })); }}>
                    <option value="" disabled>{c.chooseGov}</option>
                    {GOVERNORATES.map(g => <option key={g} value={g}>{gov(g)}{g in rates && totals.subtotal < STORE.freeShippingOver ? ` (${formatMoney(rates[g])})` : ""}</option>)}
                  </select>
                  {errors.governorate && <p className="field-error" id="err-governorate">{errors.governorate}</p>}
                </div>
                <div className="field-row">
                  {field("city", c.city, { autoComplete: "address-level2", minLength: 2 })}
                  {field("area", c.area, { autoComplete: "address-level3" }, true)}
                </div>
                {field("address", c.street, { autoComplete: "street-address", minLength: 4 })}
                <div className="field">
                  <label htmlFor="co-notes">{c.notes} <span className="optional">{c.optional}</span></label>
                  <textarea id="co-notes" name="notes" rows={2} />
                </div>
              </fieldset>
              {user ? (
                <label className="check-row">
                  <input type="checkbox" checked={saveDetails} onChange={e => setSaveDetails(e.target.checked)} />
                  <span>{c.save}</span>
                </label>
              ) : null}
              {user?.email && <p className="fine-print">{c.signedInAs(user.email)}</p>}
              <p className="fine-print">
                {c.agree.start}<Link href="/terms" target="_blank">{c.agree.terms}</Link>{c.agree.and}<Link href="/returns" target="_blank">{c.agree.returns}</Link>{c.agree.end}
              </p>
              <button className="btn btn-primary btn-block" type="submit" disabled={!ready || busy}>
                {busy ? (method === "card" && !covered ? c.busyCard : c.busyCod)
                  : sums.shipping === null ? (method === "card" ? c.continuePay : c.placeOrder)
                  : covered ? c.submitCredit
                  : method === "card" ? c.submitCard(formatMoney(sums.total)) : c.submitCod(formatMoney(sums.total))}
              </button>
              {error && <p className="form-error" role="alert">{error}</p>}
              {method === "card" && !covered && (
                <p className="secure-note">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
                  {c.secure}
                </p>
              )}
            </form>
        </div>

        <aside className="co-summary" aria-label={c.summary}>
          <h2>{c.summary}</h2>
          <ul className="co-lines">
            {cart.map(l => {
              const p = getProduct(l.id);
              if (!p) return null;
              return (
                <li key={lineKey(l)}>
                  <div className="line-visual"><ShoeArt product={p} ci={l.ci} /></div>
                  <div><strong>{p.name}</strong>{c.line((p.colorways[l.ci] ?? p.colorways[0]).name, l.size, l.qty)}{p.hidden && <><br /><span className="line-warn">{c.gone}</span></>}</div>
                  <span>{formatMoney(p.price * l.qty)}</span>
                </li>
              );
            })}
          </ul>
          <form className="promo-form" noValidate onSubmit={applyPromo}>
            {promo ? (
              <div className="promo-applied" role="status">
                <span><strong dir="ltr">{promo.code}</strong>{" "}
                  {sums.promoOk ? c.promoApplied(promo.code) : c.promoMin(promo.code, formatMoney(promo.minSpend - totals.subtotal))}</span>
                <button type="button" className="link-btn" onClick={() => { setPromo(null); setPromoInput(""); }}>{c.promoRemove}</button>
              </div>
            ) : (
              <>
                <label htmlFor="co-promo">{c.promoLabel}</label>
                <div className="promo-row">
                  <input id="co-promo" value={promoInput} dir="ltr" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20}
                    aria-invalid={!!promoError} aria-describedby={promoError ? "err-promo" : undefined}
                    onChange={e => { setPromoInput(e.target.value.toUpperCase()); setPromoError(""); }} />
                  <button className="btn btn-ghost btn-small" type="submit" disabled={promoBusy}>{promoBusy ? c.promoChecking : c.promoApply}</button>
                </div>
                {promoError && <p className="field-error" id="err-promo">{promoError}</p>}
              </>
            )}
          </form>
          <form className="promo-form credit-form" noValidate onSubmit={e => { e.preventDefault(); applyCredit(creditInput); }}>
            {credit ? (
              <div className="promo-applied" role="status">
                <span>{c.creditApplied(credit.code, formatMoney(sums.creditUsed || Math.min(credit.balance, totals.subtotal)),
                  sums.shipping !== null && credit.balance - sums.creditUsed > 0 ? formatMoney(credit.balance - sums.creditUsed) : "")}</span>
                <button type="button" className="link-btn" onClick={() => setCredit(null)}>{c.promoRemove}</button>
              </div>
            ) : (
              <>
                <label htmlFor="co-credit">{c.creditLabel}</label>
                <div className="promo-row">
                  <input id="co-credit" value={creditInput} dir="ltr" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20}
                    placeholder="OG-XXXX-XXXX" aria-invalid={!!creditError} aria-describedby={creditError ? "err-credit" : undefined}
                    onChange={e => { setCreditInput(e.target.value.toUpperCase()); setCreditError(""); }} />
                  <button className="btn btn-ghost btn-small" type="submit" disabled={creditBusy}>{creditBusy ? c.promoChecking : c.creditApply}</button>
                </div>
                {creditError && <p className="field-error" id="err-credit">{creditError}</p>}
                {myCredits.length > 0 && (
                  <ul className="my-credits" aria-label={c.creditYours}>
                    {myCredits.map(m => (
                      <li key={m.code}>
                        <span><strong dir="ltr">{m.code}</strong> {formatMoney(m.balance)}</span>
                        <button type="button" className="link-btn" disabled={creditBusy} onClick={() => applyCredit(m.code)}>{c.creditUseThis}</button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </form>
          <Totals checkout={{ shipping: sums.shipping, discount: sums.discount, total: sums.total, code: promo?.code,
            credit: sums.creditUsed, creditCode: credit?.code }} />
        </aside>
      </div>
    </div>
  );
}
