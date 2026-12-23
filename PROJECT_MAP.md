# Project Map

- `index.html`: markup, Tailwind CDN styles and the main app logic (vanilla JS).
  - Views: `#view-catalog`, `#view-mylist`, `#view-note`, `#view-cart`, `#view-shop`.
  - Studio credit: `#creditLink` at the end of `<main>`, shown in all views.
  - Modals: `#qtyModal`, `#addItemModal`, `#categoryOrderModal`, `#mergeModal`, `#noteResolveModal`.
  - Storage keys: `maslul.*`; `maslul.schema` = 2. Older data is converted by `migrateLegacyStorage`.
- `catalog-data.js`: `window.MASLUL_CATALOG` with categories, products keyed by barcode, and the map from old product ids.
- `my-list-sheet.js`: my list as a table, Excel download and upload, and photo scanning.
- `shopping.png`: app icon.
- `nexa-studio.gif`: studio animation from the previous version; not used by the current page.
- `prices/` and `osher-ad-bnei-brak-prices-2026-09-22.csv`: Osher Ad Bnei Brak (store 011) price snapshot, 2026-09-22.
- `.github/workflows/pipeline.yml`: checks for pull requests, `dev` and `main`.
- `README.md`: features and price-refresh instructions.
