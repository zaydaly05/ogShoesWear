import Image from "next/image";
import Sneaker from "./Sneaker";
import type { Product } from "@/lib/products";

/** Shows a product's photo if one is set for the colourway, otherwise draws it. */
export default function ShoeArt({ product, ci = 0, sticker = false, label, priority }: {
  product: Product; ci?: number; sticker?: boolean; label?: string; priority?: boolean;
}) {
  const cw = product.colorways[ci] ?? product.colorways[0];
  if (cw.image) {
    return <Image className="sneaker" src={cw.image} alt={label ?? ""} width={880} height={520} priority={priority} sizes="(max-width: 700px) 90vw, 40vw" />;
  }
  return <Sneaker colors={cw.colors} silhouette={product.silhouette} sticker={sticker} label={label} />;
}
