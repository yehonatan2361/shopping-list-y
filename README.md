# Maslul · Shopping List

A single-file, offline-first Hebrew shopping list (`index.html`). Open it in any browser; no build step or server needed.

## Features

- **Catalog by aisle**: products are grouped into categories in store walking order. Custom products and custom order are supported.
- **Cart**: pick quantities; data is saved in `localStorage`.
- **Shopping mode**: a receipt-style checklist sorted by aisle, with a progress bar.
- **Prices and totals**:
  - Every catalog product comes with a reference price from **Osher Ad, Bnei Brak (HaKishon 11, store 011)**. The prices come from the chain's official price file, published under Israel's price transparency law (snapshot dated 22.09.2026).
  - Tap a product to override its price. Manual prices take precedence, and "חזרה למחיר החנות" restores the store price.
  - Products sold by weight are marked «לק״ג», and their quantity counts as kilograms in the total.
  - The cart shows each line total plus an estimated checkout total. Shopping mode shows the total and the amount already in the cart (checked items).
- **Sharing**: export the list to JSON and import/merge it on another device. Manual prices travel with the file.
- **Studio credit and signature**: every view ends with a "NEXA .STUDIO" credit link, and a hidden animated signature opens with `Ctrl+Shift+Y` on desktop, or with 5 taps within 3 seconds on the «מַסְלוּל» header title on phones. Deploy `nexa-studio.gif` next to `index.html`.

## Refreshing store prices

The prices are embedded in the `STORE_PRICES` constant in `index.html` as `{ catalogId: [price, storeProductName, isPerKg] }`. To refresh them:

1. Log in to `https://url.publishedprices.co.il` with user `osherad` and an empty password.
2. Download the latest `PriceFull7290103152017-001-011-*.gz` (store 011 = Bnei Brak).
3. Re-match the catalog items and regenerate the `STORE_PRICES` block, then update `STORE_PRICES_SOURCE.updatedAt`.

Promotions (`PromoFull*`) are not applied, so the checkout total may be lower than the estimate.
