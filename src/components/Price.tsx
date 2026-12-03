"use client";

import type { Product } from "@/lib/products";
import { useI18n } from "./I18nProvider";

export default function Price({ p, className }: { p: Product; className: string }) {
  const { t, money: formatMoney } = useI18n();
  if (p.compareAt) {
    return (
      <p className={`${className} on-sale`}>
        <s><span className="visually-hidden">{t.price.was}</span>{formatMoney(p.compareAt)}</s>
        <span className="visually-hidden">{t.price.now}</span>{formatMoney(p.price)}
      </p>
    );
  }
  return <p className={className}>{formatMoney(p.price)}</p>;
}
