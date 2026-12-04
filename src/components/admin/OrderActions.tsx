"use client";

import { useActionState } from "react";
import { markCodPaid, setStatus, type ActionState } from "@/app/admin/orders/[number]/actions";
import { statusLabel } from "@/lib/orders";

const NEXT: Record<string, string> = { pending: "confirmed", confirmed: "packed", packed: "shipped", shipped: "delivered" };
const BACK: Record<string, string> = { confirmed: "pending", packed: "confirmed", shipped: "packed", delivered: "shipped" };
const VERB: Record<string, string> = { confirmed: "Confirm order", packed: "Mark as packed", shipped: "Mark as shipped", delivered: "Mark as delivered" };

function Result({ s }: { s: ActionState }) {
  return <p aria-live="polite" className={s.error ? "form-error" : "form-ok"}>{s.error ?? s.ok ?? ""}</p>;
}

export default function OrderActions({ number, status, method, codPaid, paidByCard }: {
  number: string; status: string; method: string; codPaid: boolean; paidByCard: boolean;
}) {
  const [s1, statusAction, p1] = useActionState<ActionState, FormData>(setStatus, {});
  const [s2, paidAction, p2] = useActionState<ActionState, FormData>(markCodPaid, {});
  const [s3, noteAction, p3] = useActionState<ActionState, FormData>(setStatus, {});
  const next = NEXT[status];
  const back = BACK[status] && !(status === "confirmed" && method === "card") && !(status === "delivered" && codPaid) ? BACK[status] : null;
  const canCancel = ["pending_payment", "pending", "confirmed", "packed"].includes(status);
  const canReturn = status === "shipped" || status === "delivered";
  const busy = p1 || p2 || p3;
  const confirmIf = (msg: string) => (e: React.MouseEvent) => { if (!window.confirm(msg)) e.preventDefault(); };

  return (
    <div className="order-actions">
      <form action={statusAction} className="action-box">
        <input type="hidden" name="order" value={number} />
        {next && status !== "pending_payment" && (
          <>
            {next === "shipped" && (
              <div className="field-row">
                <div className="field"><label htmlFor="oa-carrier">Courier <span className="optional">(optional)</span></label><input id="oa-carrier" name="carrier" placeholder="Bosta, Aramex…" /></div>
                <div className="field"><label htmlFor="oa-tracking">Tracking number <span className="optional">(optional)</span></label><input id="oa-tracking" name="tracking" /></div>
              </div>
            )}
            <button className="btn btn-primary btn-block" name="status" value={next} disabled={busy}>{VERB[next]}</button>
          </>
        )}
        {status === "pending_payment" && <p className="fine-print">This card order is waiting for payment. It confirms itself when Kashier reports the payment, or cancels when the hold runs out.</p>}
        <div className="action-row">
          {back && <button className="btn btn-ghost btn-small" name="status" value={back} disabled={busy}>Undo: back to {statusLabel(back).toLowerCase()}</button>}
          {canCancel && (
            <button className="btn btn-ghost btn-small danger" name="status" value="cancelled" disabled={busy}
              onClick={confirmIf(paidByCard ? "Cancel this paid card order? Its pairs go back on sale. Refund the customer in your Kashier dashboard afterwards." : "Cancel this order? Its pairs go back on sale.")}>Cancel order</button>
          )}
          {canReturn && (
            <button className="btn btn-ghost btn-small danger" name="status" value="returned" disabled={busy}
              onClick={confirmIf(status === "shipped"
                ? "Mark as refused at the door? The pairs go back on your shelf count, and this customer is flagged on future orders."
                : "Mark the whole order as returned? Pairs not already logged under Returns and exchanges go back on your shelf count.")}>
              {status === "shipped" ? "Refused at the door" : "Whole order returned"}
            </button>
          )}
        </div>
        <Result s={s1} />
        {paidByCard && (status === "cancelled" || status === "returned") && (
          <p className="notice">This order was paid by card. Refund it in your Kashier dashboard: refunds don&apos;t happen automatically.</p>
        )}
      </form>

      {method === "cod" && (status === "shipped" || status === "delivered") && !codPaid && (
        <form action={paidAction} className="action-box">
          <input type="hidden" name="order" value={number} />
          <button className="btn btn-primary btn-block" disabled={busy}>Cash received: mark as paid</button>
          <Result s={s2} />
        </form>
      )}

      <form action={noteAction} className="action-box">
        <input type="hidden" name="order" value={number} />
        {status === "shipped" && (
          <div className="field-row">
            <div className="field"><label htmlFor="oa-carrier2">Courier</label><input id="oa-carrier2" name="carrier" /></div>
            <div className="field"><label htmlFor="oa-tracking2">Tracking number</label><input id="oa-tracking2" name="tracking" /></div>
          </div>
        )}
        <div className="field">
          <label htmlFor="oa-note">Private note <span className="optional">(only you see this)</span></label>
          <textarea id="oa-note" name="note" rows={2} maxLength={1000} />
        </div>
        <button className="btn btn-ghost btn-small" disabled={busy}>Save</button>
        <Result s={s3} />
      </form>
    </div>
  );
}
