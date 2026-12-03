/* Store settings. Edit these to match your business. */
export const STORE = {
  name: "Osama Ghanem Shoeswear",
  shortName: "OG Shoeswear",
  /** ISO currency code used for prices and Stripe payments, e.g. "usd", "egp", "sar", "aed", "jod" */
  currency: "usd",
  locale: "en-US",
  /** Order subtotal (in whole currency units) that unlocks free delivery */
  freeShippingOver: 120,
  /** Delivery fee in whole currency units when under the threshold */
  shippingFee: 8,
  /** Countries Stripe will accept delivery addresses for (ISO 3166-1 alpha-2) */
  shippingCountries: ["US", "EG", "SA", "AE", "JO", "KW", "QA", "BH", "OM", "GB"] as const,
  /** WhatsApp number with country code and no "+", e.g. "201001234567". Enables WhatsApp for cash orders. */
  whatsapp: "",
  email: "hello@ogshoeswear.com",
  instagram: "https://instagram.com/",
  tiktok: "https://tiktok.com/",
  adultSizes: [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46],
  maxQtyPerLine: 10
};

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://og-shoeswear.vercel.app").replace(/\/$/, "");
