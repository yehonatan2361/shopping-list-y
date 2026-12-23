# Maslul · Shopping List

A Hebrew shopping list for the browser, ordered by the store's aisles. It is a static site with no build step. Deploy `index.html`, `catalog-data.js`, `my-list-sheet.js` and `shopping.png` together.

## Features

- **Full store catalog**: products are grouped into categories in walking order, with search by name, keyword or barcode. Custom products are supported.
- **Category order**: arrange the categories to match your route. The order also applies to shopping mode.
- **My list**: every product that ever entered the cart is kept for quick reuse, with a list view and a table view.
- **Note**: type one product per line, with an optional quantity, and add them all to the cart. When several products match, your choice is remembered.
- **Excel and scanning**: download my list as an Excel file, upload it back, or scan a photo of a printed list. Scanning loads Tesseract.js from a CDN and needs an internet connection.
- **Cart and shopping mode**: marking a product as collected takes it out of the cart. Tapping it again returns it.
- **Prices and totals**: reference prices come from the official price file of **Osher Ad, Bnei Brak (HaKishon 11, store 011)**, dated 22.09.2026. Manual prices take precedence.
- **Studio credit**: every view ends with a "NEXA .STUDIO" link.
- **Sharing**: send the list as a link or through WhatsApp, or export and import a JSON file and merge it.

Data is saved in `localStorage`. Lists saved by the previous version are converted to barcode keys on first load. The previous custom order of products inside a category is not carried over.

## Refreshing store prices

The catalog and its prices are in `catalog-data.js`, as `[barcode, sortId, name, price, isSoldByWeight, unitGrams]`.

1. Log in to `https://url.publishedprices.co.il` with user `osherad` and an empty password.
2. Download the latest `PriceFull7290103152017-001-011-*.gz` (store 011 = Bnei Brak).
3. Update the products in `catalog-data.js` and its `source.updatedAt`.

Promotions (`PromoFull*`) are not applied, so the checkout total may be lower than the estimate.
