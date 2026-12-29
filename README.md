# My Style

A private wardrobe catalogue, fit profile, outfit studio and shopping assistant.

It runs at its own address with no server: records and photos stay in the browser, and, if you choose, in a private GitHub repository of your own. The same code also runs as a private page on claude.ai, where the page's runtime supplies storage and Claude. The code holds no keys either way. There is no build step: the files here are the files that are published.

| Path | What it holds |
| --- | --- |
| `js/store.js` | Data layer. The only file that talks to the database and photo storage; replace it to move to another backend |
| `js/schema.js` | Categories, record fields, fit questions, measurement templates |
| `js/fit.js` | Fit statistics and size recommendations |
| `js/ai.js` | Claude requests, and the checks applied to every answer |
| `js/match.js` | Outfit matching without AI |
| `js/views/` | One file per section |
| `vendor/` | Preact and htm (htm 3.1.1, Apache-2.0), the Anthropic SDK 1.25.0 (Apache-2.0), qrcode-generator 2.0.4 (MIT), bundled with esbuild |

Records live under `mystyle/v1/<collection>/<id>`: `profile`, `brands`, `items`, `measurements` (same id as the item), `reviews` (append-only, `itemId`), `outfits` (`items[]`), `outfitReviews` (`outfitId`), `wishlist`, `appearance`. Lengths are stored in inches.

On claude.ai, the capabilities the page declares: `db` (owner-only rules), `assets`, `sample` with images and web search, `downloads`.

Tests drive the whole app in a browser against a stand-in runtime: `npm install && npx playwright install chromium && npm test`.

## At its own address

`js/local.js` keeps records and photos in this browser (IndexedDB) when no other backend is present, and `sw.js` shows the stored photos and keeps the app usable offline. `test/local.mjs` drives the app this way.

`js/online.js` keeps the same wardrobe on several devices through a private GitHub repository, `my-style-wardrobe`, reached with a fine-grained key that opens only that repository. It refuses to send anything to a public one. `js/claude.js` asks Claude with a key the person adds in Settings, kept in that browser only. `test/online.mjs` drives two devices against stand-ins for GitHub and Claude.

## Clothing catalog

- `lists/index.json` names every brand and kind. `lists/<kind>.txt` and `lists/brand/N.txt` hold the pieces, loaded when they are looked at: name, brand, color, photo address, product code.
- Photos are never copied. Each is shown from the shop's own address, and a drawing in the piece's color takes its place when a shop removes one.
- `tools/build_lists.py` builds the lists from open product collections and from the men's pages of shops that allow automated visits.
