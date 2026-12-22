# Project Map

- `index.html`: the whole app (markup, Tailwind CDN styles, vanilla JS).
  - `CATALOG` / `CATEGORIES`: product list; category = `floor(id / 10000) * 10000`.
  - `STORE_PRICES_SOURCE` / `STORE_PRICES`: Osher Ad Bnei Brak reference prices keyed by catalog id.
  - Storage keys: `maslul.cart`, `maslul.checked`, `maslul.extra`, `maslul.rank`, `maslul.prices` (manual price overrides).
  - Views: `#view-catalog`, `#view-cart` (with `#cartTotal`), `#view-shop` (with `#tapeTotal`), `#view-accessibility` (accessibility statement, hash `#accessibility`).
  - Modals: `#qtyModal` (quantity + price), `#addItemModal`, `#mergeModal`, `#signatureModal` (studio signature: Ctrl+Shift+Y or 5 taps on `#brandTitle`).
  - Footer: `<footer>` outside `<main>`, shown in all views, with the studio credit `#creditLink` next to `#accessibilityLink`.
  - Live regions: `#statusRegion` (status) and `#alertRegion` (alerts).
  - Focus: the shared `openModal` / `closeModal` with `modalStack` handle focus and `inert`; `renderKeepingFocus` restores focus after re-renders.
- `shopping.png`: app icon.
- `nexa-studio.gif`: signature animation, loaded on first open of `#signatureModal`; deploy next to `index.html`.
- `prices/`: Osher Ad Bnei Brak (store 011) price snapshot, 2026-09-22: the original `PriceFull` XML (gz) and a readable CSV of all 6,626 items.
- `README.md`: features and price-refresh instructions.
- `.gitignore`: excludes env files, local Claude files, dependencies, build output and logs.
- `.github/workflows/pipeline.yml`: the `conventions` (branch name, commit subjects) and `checks` (app file, inline scripts, local references, tracked and secret files) jobs for `dev` and `main`.
