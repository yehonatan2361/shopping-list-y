# Project Map

- `index.html`: the whole app (markup, Tailwind CDN styles, vanilla JS).
  - `CATALOG` / `CATEGORIES`: product list; category = `floor(id / 10000) * 10000`.
  - `STORE_PRICES_SOURCE` / `STORE_PRICES`: Osher Ad Bnei Brak reference prices keyed by catalog id.
  - Storage keys: `maslul.cart`, `maslul.checked`, `maslul.extra`, `maslul.rank`, `maslul.prices` (manual price overrides).
  - Views: `#view-catalog`, `#view-cart` (with `#cartTotal`), `#view-shop` (with `#tapeTotal`).
  - Modals: `#qtyModal` (quantity + price), `#addItemModal`, `#mergeModal`, `#signatureModal` (studio signature: Ctrl+Shift+Y or 5 taps on `#brandTitle`).
  - Studio credit: `#creditLink` at the end of `<main>`, shown in all views.
- `shopping.png`: app icon.
- `nexa-studio.gif`: signature animation, loaded on first open of `#signatureModal`; deploy next to `index.html`.
- `prices/`: Osher Ad Bnei Brak (store 011) price snapshot, 2026-09-22: the original `PriceFull` XML (gz) and a readable CSV of all 6,626 items.
- `README.md`: features and price-refresh instructions.
