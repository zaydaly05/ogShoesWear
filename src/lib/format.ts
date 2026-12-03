import { STORE } from "./config";

const money = new Intl.NumberFormat(STORE.locale, {
  style: "currency",
  currency: STORE.currency.toUpperCase(),
  maximumFractionDigits: 0
});

export const formatMoney = (n: number) => money.format(n);

export function shippingFor(subtotal: number) {
  return subtotal === 0 || subtotal >= STORE.freeShippingOver ? 0 : STORE.shippingFee;
}
