"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileState } from "@/app/account/actions";
import { STORE } from "@/lib/config";

export default function ProfileForm({ name, phone, size }: { name: string; phone: string; size: number | null }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  return (
    <form action={action} className="co-form account-form">
      <div className="field">
        <label htmlFor="pf-name">Name</label>
        <input id="pf-name" name="name" defaultValue={name} autoComplete="name" required minLength={2} />
      </div>
      <div className="field">
        <label htmlFor="pf-phone">Mobile number <span className="optional">(optional)</span></label>
        <input id="pf-phone" name="phone" type="tel" inputMode="tel" defaultValue={phone} autoComplete="tel" placeholder="010 1234 5678" />
      </div>
      <div className="field">
        <label htmlFor="pf-size">Your shoe size (EU) <span className="optional">(optional)</span></label>
        <select id="pf-size" name="size" defaultValue={size ?? ""}>
          <option value="">Not set</option>
          {[28, 29, 30, 31, 32, 33, 34, 35, ...STORE.adultSizes].map(s => <option key={s} value={s}>EU {s}</option>)}
        </select>
      </div>
      <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save details"}</button>
      <p aria-live="polite" className={state.error ? "form-error" : "form-ok"}>{state.error ?? (state.ok ? "Details saved." : "")}</p>
    </form>
  );
}
