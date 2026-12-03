# OG Shoeswear

Online shoe store for **Osama Ghanem Shoeswear**.

A fast static site (HTML, CSS, vanilla JavaScript, no build step) with:

- Live colourway picker in the hero, product quick view, size picker and wishlist
- Bag with quantity controls and a free-delivery progress bar (saved in the browser)
- Checkout with validation, cash or card on delivery, and an optional "Send order on WhatsApp" button
- Search, filters by style and gender, sorting
- Installable app (web manifest) and offline support (service worker)
- Google product rich-results data, security headers and caching on Vercel

## Editing the store

Everything you'll change day to day is in `js/data.js`:

- `OG_CONFIG`: currency, free-delivery threshold, delivery fee, WhatsApp number, email, social links
- `OG_PRODUCTS`: products, prices, sale prices (`compareAt`), colourways, sizes
- To use real photos, add `image: "assets/products/photo.jpg"` to a colourway

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

Deployed on Vercel as a static site. `vercel.json` sets headers.
