import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/products";

export default function Price({ p, className }: { p: Product; className: string }) {
  if (p.compareAt) {
    return (
      <p className={`${className} on-sale`}>
        <s><span className="visually-hidden">Was </span>{formatMoney(p.compareAt)}</s>
        <span className="visually-hidden">, now </span>{formatMoney(p.price)}
      </p>
    );
  }
  return <p className={className}>{formatMoney(p.price)}</p>;
}
