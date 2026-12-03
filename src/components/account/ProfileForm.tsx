"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileState } from "@/app/account/actions";
import { STORE } from "@/lib/config";
import { useI18n } from "../I18nProvider";

export default function ProfileForm({ name, phone, size }: { name: string; phone: string; size: number | null }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  const { t } = useI18n();
  const a = t.account;
  return (
    <form action={action} className="co-form account-form">
      <div className="field">
        <label htmlFor="pf-name">{a.name}</label>
        <input id="pf-name" name="name" defaultValue={name} autoComplete="name" required minLength={2} />
      </div>
      <div className="field">
        <label htmlFor="pf-phone">{a.phone} <span className="optional">{t.checkout.optional}</span></label>
        <input id="pf-phone" dir="ltr" name="phone" type="tel" inputMode="tel" defaultValue={phone} autoComplete="tel" placeholder="010 1234 5678" />
      </div>
      <div className="field">
        <label htmlFor="pf-size">{a.size} <span className="optional">{t.checkout.optional}</span></label>
        <select id="pf-size" name="size" defaultValue={size ?? ""}>
          <option value="">{a.notSet}</option>
          {[28, 29, 30, 31, 32, 33, 34, 35, ...STORE.adultSizes].map(s => <option key={s} value={s}>{t.product.eu(s)}</option>)}
        </select>
      </div>
      <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? a.saving : a.save}</button>
      <p aria-live="polite" className={state.error ? "form-error" : "form-ok"}>{state.error ? a[state.error] : state.ok ? a.savedOk : ""}</p>
    </form>
  );
}
