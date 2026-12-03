"use client";

import { useActionState, useRef } from "react";
import { saveFees, type FeeFormState } from "@/app/admin/delivery/actions";

/** Governorates grouped the way couriers usually price them, so a whole zone can be set at once. */
const ZONES: [string, string[]][] = [
  ["Greater Cairo", ["Cairo", "Giza"]],
  ["Alexandria and Qalyubia", ["Alexandria", "Qalyubia"]],
  ["Delta and Canal", ["Dakahlia", "Sharqia", "Gharbia", "Monufia", "Beheira", "Kafr El Sheikh", "Damietta", "Port Said", "Ismailia", "Suez"]],
  ["North Upper Egypt", ["Faiyum", "Beni Suef", "Minya"]],
  ["South Upper Egypt", ["Asyut", "Sohag", "Qena", "Luxor", "Aswan"]],
  ["Remote", ["Red Sea", "New Valley", "Matrouh", "North Sinai", "South Sinai"]]
];

export default function FeeForm({ rates }: { rates: Record<string, number> }) {
  const [state, action, pending] = useActionState<FeeFormState, FormData>(saveFees, {});
  const ref = useRef<HTMLFormElement>(null);

  function setZone(govs: string[], value: string) {
    if (value === "") return;
    for (const g of govs) {
      const el = ref.current?.elements.namedItem(`fee:${g}`) as HTMLInputElement | null;
      if (el) el.value = value;
    }
  }

  return (
    <form className="admin-form" action={action} ref={ref}>
      {ZONES.map(([zone, govs]) => (
        <fieldset className="panel admin-form" key={zone}>
          <legend className="visually-hidden">{zone}</legend>
          <div className="page-head">
            <h2>{zone}</h2>
            <div className="fee-zones">
              <label>Set all in this zone
                <input type="number" min={0} max={1000} step="1" inputMode="numeric" placeholder="EGP"
                  onChange={e => setZone(govs, e.currentTarget.value)} />
              </label>
            </div>
          </div>
          <div className="fee-grid">
            {govs.map(g => (
              <label key={g}>{g}
                <input name={`fee:${g}`} type="number" min={0} max={1000} step="1" inputMode="numeric" required defaultValue={rates[g]} />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="action-row save-bar">
        <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save delivery fees"}</button>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        {state.ok && <p className="form-ok" role="status">{state.ok}</p>}
      </div>
    </form>
  );
}
