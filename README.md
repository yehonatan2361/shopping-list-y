# Maslul · Shopping List

A single-file, offline-first Hebrew shopping list (`index.html`). Open it in any browser; no build step or server needed.

## Features

- **Catalog by aisle**: products are grouped into categories in store walking order. Custom products and custom order are supported.
- **Cart**: pick quantities; data is saved in `localStorage`.
- **Shopping mode**: a receipt-style checklist sorted by aisle, with a progress bar.
- **Prices and totals**:
  - Every catalog product comes with a reference price from **Osher Ad, Bnei Brak (HaKishon 11, store 011)**. The prices come from the chain's official price file, published under Israel's price transparency law (snapshot dated 22.09.2026).
  - Tap a product to override its price. Manual prices take precedence, and "חזרה למחיר החנות" restores the store price.
  - The price field accepts formats such as `12.90` and `12,5`, and rejects unclear values with an inline message.
  - Products sold by weight are marked «לק״ג», and their quantity counts as kilograms in the total.
  - The cart shows each line total plus an estimated checkout total. Shopping mode shows the total and the amount already in the cart (checked items).
- **Sharing**: export the list to JSON and import/merge it on another device. Manual prices travel with the file.
- **Studio credit and signature**: every view ends with a "NEXA .STUDIO" credit link, and a hidden animated signature opens with `Ctrl+Shift+Y` on desktop, or with 5 taps within 3 seconds on the «מַסְלוּל» header title on phones. The signature window has close and pause buttons. Deploy `nexa-studio.gif` next to `index.html`.
- **Accessibility**:
  - Full keyboard operation with a visible two-tone focus ring, and focus is kept after list updates.
  - Dialogs, shopping rows and messages carry screen reader roles and names.
  - Price and product name errors are shown inline, next to the field.
  - The layout adapts to zoom of up to 400%, and reduced motion is respected.
  - A Hebrew accessibility statement opens from the footer link in every view, or directly at `index.html#accessibility`.
  - WCAG 2.2 AA and Israeli standard 5568 were used as the guide. Full conformance has not been verified and is not claimed. The app has not been tested with a real screen reader, on real phones, or in Firefox or Safari.
  - Whenever accessibility changes or is retested, update the statement text in `#view-accessibility`, including its date.

## Refreshing store prices

The prices are embedded in the `STORE_PRICES` constant in `index.html` as `{ catalogId: [price, storeProductName, isPerKg] }`. To refresh them:

1. Log in to `https://url.publishedprices.co.il` with user `osherad` and an empty password.
2. Download the latest `PriceFull7290103152017-001-011-*.gz` (store 011 = Bnei Brak).
3. Re-match the catalog items and regenerate the `STORE_PRICES` block, then update `STORE_PRICES_SOURCE.updatedAt`.

Promotions (`PromoFull*`) are not applied, so the checkout total may be lower than the estimate.

## Pipeline and branches

`.github/workflows/pipeline.yml` runs on pull requests into `dev` or `main`, and on pushes to them.

- **`conventions`** (pull requests only):
  - Branch name, for pull requests into `dev`: `<type>/<kebab-description>` in lowercase, for example `fix/cart-total`.
  - Commit subjects, merge commits excluded: Conventional Commits, `type(scope): subject`, where the scope is optional and `!` may mark a breaking change.
  - Allowed types in both: `feat`, `fix`, `chore`, `refactor`, `docs`, `test`, `ci`, `perf`, `style`, `build`, `revert`.
- **`checks`** (pull requests and pushes):
  - `index.html` exists and is not empty.
  - Its inline scripts parse, and its local file references point to tracked files.
  - No `.env` files (except `.env.example`) or `.claude/` paths are tracked.
  - No tracked file matches the common private key and access token patterns.

Pull requests go into `dev`. `main` only moves forward to a `dev` commit that passed the pipeline.
