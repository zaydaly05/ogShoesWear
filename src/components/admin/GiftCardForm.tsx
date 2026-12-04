"use client";

import { useActionState, useEffect, useRef } from "react";
import { issueGiftCard, type CreditFormState } from "@/app/admin/credit/actions";
import { creditMessage, waLink } from "@/lib/whatsapp";

/** Makes a gift card code. With a phone number it can go straight out on WhatsApp. */
export default function GiftCardForm() {
  const [state, action, pending] = useActionState<CreditFormState, FormData>(issueGiftCard, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  const share = state.code && state.amount
    ? (ar: boolean) => {
      const text = creditMessage({ code: state.code!, amount: state.amount!, gift: true, expires: state.expires ?? null }, ar);
      return state.phone ? waLink(state.phone, text) : `https://wa.me/?text=${encodeURIComponent(text)}`;
    }
    : null;

  return (
    <form className="panel admin-form" action={action} ref={ref}>
      <h2>New gift card</h2>
      <div className="field-row three">
        <div className="field">
          <label htmlFor="gc-amount">Amount in EGP</label>
          <input id="gc-amount" name="amount" type="number" required min={1} max={100000} step="1" inputMode="numeric" />
        </div>
        <div className="field">
          <label htmlFor="gc-phone">Customer&apos;s mobile <span className="optional">(optional)</span></label>
          <input id="gc-phone" name="phone" type="tel" inputMode="tel" placeholder="010 1234 5678" dir="ltr" autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="gc-exp">Last day it works <span className="optional">(optional)</span></label>
          <input id="gc-exp" name="expires" type="date" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="gc-note">Note <span className="optional">(optional, only you see this)</span></label>
        <input id="gc-note" name="note" maxLength={300} placeholder="e.g. Eid gift for Mona" />
      </div>
      <p className="fine-print">The code works for anyone signed in who types it at checkout, so send it only to the person it&apos;s for. With a mobile number, it also shows in that customer&apos;s account. Whatever isn&apos;t spent stays on the code.</p>
      <div className="action-row">
        <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "Creating…" : "Create gift card"}</button>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
      </div>
      {state.ok && (
        <div className="gift-done" role="status">
          <p className="form-ok">{state.ok}</p>
          <p className="gift-code" dir="ltr">{state.code}</p>
          {share && (
            <div className="wa-buttons">
              <a className="btn btn-ghost btn-small" href={share(true)} target="_blank" rel="noopener noreferrer">Send on WhatsApp (Arabic)</a>
              <a className="btn btn-ghost btn-small" href={share(false)} target="_blank" rel="noopener noreferrer">Send on WhatsApp (English)</a>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
