"use client";

import { useActionState } from "react";
import { flagCustomer, type ActionState } from "@/app/admin/orders/[number]/actions";

/** Turn cash on delivery off for a customer who keeps refusing parcels. */
export default function CustomerFlag({ number, phone, requireCard, note }: { number: string; phone: string; requireCard: boolean; note: string | null }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(flagCustomer, {});
  return (
    <form action={action} className="action-box flag-form">
      <input type="hidden" name="order" value={number} />
      <input type="hidden" name="phone" value={phone} />
      <label className="check-row">
        <input type="checkbox" name="requireCard" defaultChecked={requireCard} />
        Card payment only for this customer
      </label>
      <div className="field">
        <label htmlFor="cf-note">Why <span className="optional">(optional, only you see this)</span></label>
        <input id="cf-note" name="note" defaultValue={note ?? ""} maxLength={500} />
      </div>
      <p className="fine-print">Applies to this phone number and to anyone signed in with an account that ordered with it. Checkout tells them to pay by card.</p>
      <button className="btn btn-ghost btn-small" disabled={pending}>Save</button>
      <p aria-live="polite" className={state.error ? "form-error" : "form-ok"}>{state.error ?? state.ok ?? ""}</p>
    </form>
  );
}
