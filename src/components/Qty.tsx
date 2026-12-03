"use client";

import { STORE } from "@/lib/config";

export default function Qty({ value, onChange, label, small, min = 1 }: {
  value: number; onChange: (v: number) => void; label: string; small?: boolean; min?: number;
}) {
  return (
    <div className={`qty${small ? " qty-sm" : ""}`}>
      <button type="button" aria-label={`Decrease quantity of ${label}`} onClick={() => onChange(Math.max(min, value - 1))}>&minus;</button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={`Increase quantity of ${label}`} disabled={value >= STORE.maxQtyPerLine} onClick={() => onChange(Math.min(STORE.maxQtyPerLine, value + 1))}>+</button>
    </div>
  );
}
