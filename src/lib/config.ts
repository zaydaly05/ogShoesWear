/* Store settings. Edit these to match your business. */
export const STORE = {
  name: "Osama Ghanem Shoeswear",
  shortName: "OG Shoeswear",
  /** ISO currency code used for prices and Stripe payments, e.g. "usd", "egp", "sar", "aed", "jod" */
  currency: "egp",
  locale: "en-EG",
  country: "EG",
  /** Order subtotal (in whole currency units) that unlocks free delivery */
  freeShippingOver: 3000,
  /** Delivery fee in whole currency units when under the threshold */
  shippingFee: 75,
  /** Countries Stripe will accept delivery addresses for (ISO 3166-1 alpha-2) */
  shippingCountries: ["EG"] as const,
  /** WhatsApp number with country code and no "+", e.g. "201001234567". Enables WhatsApp for cash orders. */
  whatsapp: "",
  email: "hello@ogshoeswear.com",
  instagram: "https://instagram.com/",
  tiktok: "https://tiktok.com/",
  adultSizes: [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46],
  maxQtyPerLine: 10
};

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://og-shoeswear.vercel.app").replace(/\/$/, "");

/** The 27 governorates of Egypt, for delivery addresses. */
export const GOVERNORATES = [
  "Cairo", "Giza", "Alexandria", "Qalyubia", "Dakahlia", "Sharqia", "Gharbia", "Monufia", "Beheira",
  "Kafr El Sheikh", "Damietta", "Port Said", "Ismailia", "Suez", "Faiyum", "Beni Suef", "Minya",
  "Asyut", "Sohag", "Qena", "Luxor", "Aswan", "Red Sea", "New Valley", "Matrouh", "North Sinai", "South Sinai"
] as const;

/** Egyptian mobile number: 01X then 8 digits, optionally written with +20 or 0020. */
export function normaliseEgyptPhone(raw: string): string | null {
  let d = raw.replace(/[\s\-()]/g, "");
  if (d.startsWith("+20")) d = "0" + d.slice(3);
  else if (d.startsWith("0020")) d = "0" + d.slice(4);
  else if (d.startsWith("20") && d.length === 12) d = "0" + d.slice(2);
  return /^01[0125]\d{8}$/.test(d) ? d : null;
}
