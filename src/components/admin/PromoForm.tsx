"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPromo, type PromoFormState } from "@/app/admin/promos/actions";

export default function PromoForm() {
  const [state, action, pending] = useActionState<PromoFormState, FormData>(createPromo, {});
  const [type, setType] = useState("percent");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) { ref.current?.reset(); setType("percent"); } }, [state]);

  return (
    <form className="panel admin-form" action={action} ref={ref}>
      <h2>New promo code</h2>
      <div className="field-row three">
        <div className="field">
          <label htmlFor="pc-code">Code</label>
          <input id="pc-code" name="code" required maxLength={20} pattern="[A-Za-z0-9_\-]{3,20}" placeholder="OG10" autoComplete="off"
            style={{ textTransform: "uppercase" }} />
        </div>
        <div className="field">
          <label htmlFor="pc-type">Gives</label>
          <select id="pc-type" name="type" value={type} onChange={e => setType(e.target.value)}>
            <option value="percent">Percent off</option>
            <option value="fixed">Amount off (EGP)</option>
            <option value="free_shipping">Free delivery</option>
          </select>
        </div>
        {type !== "free_shipping" && (
          <div className="field">
            <label htmlFor="pc-value">{type === "percent" ? "Percent off (1 to 90)" : "Amount off in EGP"}</label>
            <input id="pc-value" name="value" type="number" required min={1} max={type === "percent" ? 90 : undefined} step="1" inputMode="numeric" />
          </div>
        )}
      </div>
      <div className="field-row three">
        <div className="field">
          <label htmlFor="pc-min">Minimum bag total in EGP <span className="optional">(optional)</span></label>
          <input id="pc-min" name="minSpend" type="number" min={0} step="1" inputMode="numeric" />
        </div>
        <div className="field">
          <label htmlFor="pc-limit">Total uses allowed <span className="optional">(empty for no limit)</span></label>
          <input id="pc-limit" name="usageLimit" type="number" min={1} step="1" inputMode="numeric" />
        </div>
        <div className="field">
          <label htmlFor="pc-exp">Last day it works <span className="optional">(optional)</span></label>
          <input id="pc-exp" name="expiresAt" type="date" />
        </div>
      </div>
      <label className="check-row">
        <input type="checkbox" name="oncePerCustomer" />
        <span>Each customer can use it once</span>
      </label>
      <div className="action-row">
        <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "Creating…" : "Create code"}</button>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        {state.ok && <p className="form-ok" role="status">{state.ok}</p>}
      </div>
    </form>
  );
}
