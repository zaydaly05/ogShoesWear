"use client";

import { useActionState, useState } from "react";
import { logReturn, type ActionState } from "@/app/admin/orders/[number]/actions";
import { formatMoney } from "@/lib/format";

export interface ReturnItem { id: string; label: string; unitPrice: number; remaining: number; productId: string | null }
export interface ExchangeOption { id: string; label: string; productId: string; available: number }

const REASONS = ["Too small", "Too big", "Changed their mind", "Faulty or damaged", "Wrong item sent", "Other"];

/** Log pairs a customer sent back: refund them, or swap for another size or colour. Stock updates itself. */
export default function ReturnForm({ number, items, options, paidByCard }: {
  number: string; items: ReturnItem[]; options: ExchangeOption[]; paidByCard: boolean;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(logReturn, {});
  const open = items.filter(i => i.remaining > 0);
  const [itemId, setItemId] = useState(open[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [type, setType] = useState<"return" | "exchange">("exchange");
  const [reason, setReason] = useState("");
  const item = open.find(i => i.id === itemId) ?? open[0];
  const [refund, setRefund] = useState<string>("");
  const [refundAs, setRefundAs] = useState<"cash" | "credit">("cash");
  const swaps = options.filter(o => item && o.productId === item.productId);

  if (!item) return <p className="fine-print">Every pair on this order has already been returned or exchanged.</p>;
  const fullRefund = item.unitPrice * Math.min(qty, item.remaining);
  const refundValue = refund === "" ? String(fullRefund) : refund;

  return (
    <form action={action} className="action-box return-form" key={state.ok}>
      <input type="hidden" name="order" value={number} />
      <div className="field">
        <label htmlFor="rf-item">Shoe that came back</label>
        <select id="rf-item" name="item" value={item.id} onChange={e => { setItemId(e.target.value); setQty(1); setRefund(""); }}>
          {open.map(i => <option key={i.id} value={i.id}>{i.label}{i.remaining > 1 ? ` (${i.remaining} pairs)` : ""}</option>)}
        </select>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="rf-qty">Pairs</label>
          <input id="rf-qty" name="qty" type="number" min={1} max={item.remaining} value={qty} required
            onChange={e => { setQty(Math.max(1, Math.min(item.remaining, Number(e.target.value) || 1))); setRefund(""); }} />
        </div>
        <div className="field">
          <label htmlFor="rf-reason">Reason</label>
          <select id="rf-reason" name="reason" value={reason} onChange={e => setReason(e.target.value)} required>
            <option value="" disabled>Choose…</option>
            {REASONS.map(r => <option key={r}>{r}</option>)}
          </select>
        </div>
      </div>

      <fieldset className="field choice-row">
        <legend>What the customer gets</legend>
        <label><input type="radio" name="type" value="exchange" checked={type === "exchange"} onChange={() => setType("exchange")} /> Another size or colour</label>
        <label><input type="radio" name="type" value="return" checked={type === "return"} onChange={() => setType("return")} /> Their money back</label>
      </fieldset>

      {type === "exchange" ? (
        <div className="field">
          <label htmlFor="rf-swap">Send instead</label>
          <select id="rf-swap" name="exchange" required defaultValue="">
            <option value="" disabled>Choose a colour and size…</option>
            {swaps.map(o => <option key={o.id} value={o.id} disabled={o.available < qty}>{o.label} ({o.available > 0 ? `${o.available} available` : "sold out"})</option>)}
          </select>
          <p className="fine-print">That pair comes off your stock now. Ship it to the customer as a new delivery.</p>
        </div>
      ) : (
        <>
          <fieldset className="field choice-row">
            <legend>Refund as</legend>
            <label><input type="radio" name="refundAs" value="cash" checked={refundAs === "cash"} onChange={() => setRefundAs("cash")} /> {paidByCard ? "Card refund" : "Cash"}</label>
            <label><input type="radio" name="refundAs" value="credit" checked={refundAs === "credit"} onChange={() => setRefundAs("credit")} /> Store credit code</label>
          </fieldset>
          <div className="field">
            <label htmlFor="rf-refund">Refund (EGP)</label>
            <input id="rf-refund" name="refund" type="number" min={0} step="1" inputMode="numeric" value={refundValue} onChange={e => setRefund(e.target.value)} />
            <p className="fine-print">{refundAs === "credit"
              ? `A code worth ${formatMoney(Number(refundValue) || 0)} is made for the customer. It shows in their account, and you can send it on WhatsApp.`
              : paidByCard
              ? `Refund ${formatMoney(Number(refundValue) || 0)} in your Kashier dashboard: card refunds don't happen automatically.`
              : `Give the customer ${formatMoney(Number(refundValue) || 0)} back in cash or by wallet transfer.`} Delivery fees aren&apos;t included unless you add them.</p>
          </div>
        </>
      )}

      <label className="check-row">
        <input type="checkbox" name="restock" defaultChecked={reason !== "Faulty or damaged"} key={reason === "Faulty or damaged" ? "f" : "ok"} />
        Put the returned pair back on sale
      </label>
      <div className="field">
        <label htmlFor="rf-note">Note <span className="optional">(optional, only you see this)</span></label>
        <input id="rf-note" name="note" maxLength={500} />
      </div>
      <button className="btn btn-primary btn-block" disabled={pending}>{type === "exchange" ? "Log exchange" : "Log return"}</button>
      <p aria-live="polite" className={state.error ? "form-error" : "form-ok"}>{state.error ?? state.ok ?? ""}</p>
    </form>
  );
}
