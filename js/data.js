/* ==========================================================================
   OG Shoeswear store data
   Edit this file to change prices, products, colorways and store settings.
   To use real product photos, add `image: "assets/products/your-photo.jpg"`
   to a colorway. Without an image, the shoe is drawn in that colorway.
   ========================================================================== */

window.OG_CONFIG = {
  storeName: "Osama Ghanem Shoeswear",
  currency: "USD",          // e.g. "USD", "EGP", "JOD", "SAR", "AED"
  locale: "en-US",
  freeShippingOver: 120,    // order subtotal that unlocks free delivery
  shippingFee: 8,
  whatsapp: "",             // e.g. "201001234567" (country code, no +). Enables "Send order on WhatsApp".
  email: "hello@ogshoeswear.com",
  instagram: "https://instagram.com/",
  tiktok: "https://tiktok.com/",
  sizes: [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46]
};

/* Panel colors for the drawn shoes:
   upper, toe, heel, stripe, laces, midsole, sole, outline */
const C = {
  ink: "#2B0F9A", cyan: "#27B7DE", volt: "#FFF200", white: "#FFFFFF",
  ice: "#DDEFFF", night: "#170654", coral: "#FF5A6E", mint: "#3FE0B0",
  grape: "#7A3CFF", sand: "#F2D7A6", gum: "#C98A4B", slate: "#5B6378",
  black: "#1A1A2E", cream: "#FFF6E0", orange: "#FF8A1F", sky: "#9ED8FF"
};

window.OG_PRODUCTS = [
  {
    id: "og-one-high", name: "OG One High", category: "lifestyle", gender: "unisex",
    silhouette: "high", price: 129, badge: "Bestseller", rating: 4.9,
    description: "The pair from our logo. A padded high-top with a stitched leather upper, a cupsole that grips, and a collar that hugs the ankle without rubbing.",
    features: ["Full-grain leather upper", "Padded ankle collar", "Rubber cupsole", "Removable foam insole"],
    colorways: [
      { name: "Original", colors: [C.cyan, C.cyan, C.volt, C.volt, C.cyan, C.volt, C.cyan, C.ink] },
      { name: "Night shift", colors: [C.night, C.grape, C.cyan, C.volt, C.white, C.white, C.night, C.ink] },
      { name: "Chalk", colors: [C.white, C.ice, C.white, C.cyan, C.white, C.white, C.gum, C.ink] }
    ]
  },
  {
    id: "og-street-low", name: "OG Street Low", category: "lifestyle", gender: "unisex",
    silhouette: "low", price: 99, badge: "New", rating: 4.8,
    description: "An everyday low-top that goes with jeans, shorts and joggers. Soft suede overlays, a cushioned footbed and a flat gum sole.",
    features: ["Suede and mesh upper", "Cushioned footbed", "Gum rubber outsole", "Reinforced toe"],
    colorways: [
      { name: "Gum", colors: [C.cream, C.sand, C.sand, C.ink, C.white, C.cream, C.gum, C.ink] },
      { name: "Volt pop", colors: [C.white, C.volt, C.volt, C.ink, C.white, C.white, C.cyan, C.ink] },
      { name: "Slate", colors: [C.slate, C.black, C.black, C.white, C.white, C.white, C.black, C.ink] }
    ]
  },
  {
    id: "og-runner-x", name: "OG Runner X", category: "running", gender: "men",
    silhouette: "runner", price: 139, badge: "New", rating: 4.7,
    description: "A light daily trainer with a springy foam midsole and a breathable knit upper. Built for easy miles and long days on your feet.",
    features: ["Engineered knit upper", "Responsive foam midsole", "Heel pull tab", "Weight: 255 g (size 42)"],
    colorways: [
      { name: "Signal", colors: [C.ink, C.cyan, C.cyan, C.volt, C.white, C.white, C.ink, C.ink] },
      { name: "Coral rush", colors: [C.coral, C.white, C.white, C.ink, C.white, C.white, C.coral, C.ink] },
      { name: "Ghost", colors: [C.ice, C.white, C.white, C.cyan, C.white, C.white, C.sky, C.ink] }
    ]
  },
  {
    id: "og-court-pro", name: "OG Court Pro", category: "basketball", gender: "men",
    silhouette: "high", price: 159, badge: null, rating: 4.8,
    description: "A supportive basketball high-top with a locked-in heel, a wide base for quick cuts and herringbone traction for indoor courts.",
    features: ["Lockdown heel counter", "Herringbone traction", "Impact-absorbing midsole", "Wide forefoot base"],
    colorways: [
      { name: "Home", colors: [C.white, C.ink, C.ink, C.volt, C.ink, C.white, C.ink, C.ink] },
      { name: "Away", colors: [C.ink, C.volt, C.volt, C.cyan, C.volt, C.white, C.cyan, C.ink] }
    ]
  },
  {
    id: "og-trail-grip", name: "OG Trail Grip", category: "running", gender: "unisex",
    silhouette: "runner", price: 149, badge: null, rating: 4.6,
    description: "For dirt paths and wet pavement. Deep lugs, a protective toe bumper and a water-resistant mesh that dries fast.",
    features: ["Water-resistant mesh", "4 mm grip lugs", "Toe bumper", "Rock plate underfoot"],
    colorways: [
      { name: "Moss", colors: [C.mint, C.ink, C.ink, C.volt, C.ink, C.white, C.ink, C.ink] },
      { name: "Dune", colors: [C.sand, C.orange, C.orange, C.ink, C.white, C.cream, C.gum, C.ink] }
    ]
  },
  {
    id: "og-slip-lite", name: "OG Slip Lite", category: "lifestyle", gender: "women",
    silhouette: "low", price: 79, badge: null, rating: 4.7,
    description: "A slip-on with elastic side panels and a soft, flexible sole. Easy on, easy off, and light enough to pack anywhere.",
    features: ["Elastic side gores", "Flexible rubber sole", "Washable insole", "Weight: 190 g (size 38)"],
    colorways: [
      { name: "Lilac", colors: [C.grape, C.grape, C.white, C.white, C.white, C.white, C.white, C.ink] },
      { name: "Sky", colors: [C.sky, C.sky, C.white, C.white, C.white, C.white, C.white, C.ink] },
      { name: "Coal", colors: [C.black, C.black, C.slate, C.slate, C.slate, C.white, C.black, C.ink] }
    ]
  },
  {
    id: "og-mini-high", name: "OG Mini High", category: "kids", gender: "kids",
    silhouette: "high", price: 69, badge: "Kids", rating: 4.9,
    description: "Our high-top in kid sizes, with a hook-and-loop strap so they can put it on by themselves and a tough rubber toe for the playground.",
    features: ["Hook-and-loop strap", "Rubber toe guard", "Non-marking sole", "Sizes 28 to 35"],
    sizes: [28, 29, 30, 31, 32, 33, 34, 35],
    colorways: [
      { name: "Original", colors: [C.cyan, C.cyan, C.volt, C.volt, C.cyan, C.volt, C.cyan, C.ink] },
      { name: "Bubblegum", colors: [C.coral, C.volt, C.volt, C.white, C.white, C.white, C.coral, C.ink] }
    ]
  },
  {
    id: "og-mini-runner", name: "OG Mini Runner", category: "kids", gender: "kids",
    silhouette: "runner", price: 59, badge: "Kids", rating: 4.8,
    description: "A light runner for school days and weekends, with a bungee lace so there's nothing to tie.",
    features: ["Bungee lace", "Breathable mesh", "Grippy rubber pods", "Sizes 28 to 35"],
    sizes: [28, 29, 30, 31, 32, 33, 34, 35],
    colorways: [
      { name: "Lime", colors: [C.mint, C.volt, C.volt, C.ink, C.ink, C.white, C.ink, C.ink] },
      { name: "Ocean", colors: [C.cyan, C.ink, C.ink, C.volt, C.volt, C.white, C.ink, C.ink] }
    ]
  },
  {
    id: "og-classic-low", name: "OG Classic Low", category: "lifestyle", gender: "women",
    silhouette: "low", price: 89, compareAt: 109, badge: "Sale", rating: 4.6,
    description: "A clean leather court shoe that goes with everything. Slim profile, soft lining and a sole that lasts.",
    features: ["Smooth leather upper", "Soft textile lining", "Stitched cupsole", "Perforated toe"],
    colorways: [
      { name: "Triple white", colors: [C.white, C.white, C.white, C.ice, C.white, C.white, C.white, C.ink] },
      { name: "Blush", colors: [C.white, C.coral, C.coral, C.coral, C.white, C.white, C.white, C.ink] }
    ]
  },
  {
    id: "og-flight-mid", name: "OG Flight Mid", category: "basketball", gender: "unisex",
    silhouette: "high", price: 119, compareAt: 145, badge: "Sale", rating: 4.7,
    description: "A mid-cut hooper that also works off court. Ankle support without the bulk and a cushioned heel for hard landings.",
    features: ["Mid-cut collar", "Heel cushioning unit", "Synthetic leather upper", "Pivot circle outsole"],
    colorways: [
      { name: "Grape", colors: [C.grape, C.volt, C.volt, C.white, C.white, C.white, C.grape, C.ink] },
      { name: "Blaze", colors: [C.orange, C.ink, C.ink, C.white, C.white, C.white, C.ink, C.ink] }
    ]
  },
  {
    id: "og-tempo", name: "OG Tempo", category: "running", gender: "women",
    silhouette: "runner", price: 129, badge: null, rating: 4.8,
    description: "A faster trainer for interval days, with a firmer forefoot for push-off and a soft heel for landing.",
    features: ["Dual-density midsole", "Lightweight mesh", "Reflective details", "Weight: 215 g (size 38)"],
    colorways: [
      { name: "Volt", colors: [C.volt, C.ink, C.ink, C.cyan, C.ink, C.white, C.ink, C.ink] },
      { name: "Mist", colors: [C.ice, C.grape, C.grape, C.coral, C.white, C.white, C.grape, C.ink] }
    ]
  },
  {
    id: "og-weekend", name: "OG Weekend", category: "lifestyle", gender: "men",
    silhouette: "low", price: 95, badge: null, rating: 4.5,
    description: "A canvas low-top for warm days. Breathable, washable and ready to get a little scuffed.",
    features: ["Cotton canvas upper", "Vulcanised rubber sole", "Metal eyelets", "Washable"],
    colorways: [
      { name: "Navy", colors: [C.ink, C.white, C.white, C.cyan, C.white, C.white, C.white, C.ink] },
      { name: "Sun", colors: [C.volt, C.white, C.white, C.ink, C.white, C.white, C.white, C.ink] }
    ]
  }
];

window.OG_CATEGORIES = [
  { id: "all", label: "All shoes" },
  { id: "lifestyle", label: "Lifestyle" },
  { id: "running", label: "Running" },
  { id: "basketball", label: "Basketball" },
  { id: "kids", label: "Kids" }
];
