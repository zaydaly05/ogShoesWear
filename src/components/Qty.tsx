"use client";

import { STORE } from "@/lib/config";
import { useI18n } from "./I18nProvider";

export default function Qty({ value, onChange, label, small, min = 1 }: {
  value: number; onChange: (v: number) => void; label: string; small?: boolean; min?: number;
}) {
  const { t } = useI18n();
  return (
    <div className={`qty${small ? " qty-sm" : ""}`}>
      <button type="button" aria-label={t.qty.less(label)} onClick={() => onChange(Math.max(min, value - 1))}>&minus;</button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={t.qty.more(label)} disabled={value >= STORE.maxQtyPerLine} onClick={() => onChange(Math.min(STORE.maxQtyPerLine, value + 1))}>+</button>
    </div>
  );
}
