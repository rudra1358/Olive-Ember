# Olive & Ember: restaurant website demo

A multi-page restaurant website with a password-protected owner editor. Built as a **portfolio demo for clients**: an original brand (Olive & Ember, a wood-fire kitchen in Ahmedabad) with sample menu, prices and photos. The page layout takes the Colorlib *Flavor* restaurant template as its reference, but the branding, copy, menu and code are original.

**No reservation system, by design.** Guests reach the restaurant in one tap:

- **Call**: every phone number is a `tel:` link, so it opens the phone's dialler.
- **WhatsApp**: every WhatsApp button opens a chat with a hello message already written. The owner sets that message at `/admin`.

## Pages

| Route | What's on it |
|---|---|
| `/` | Hero, dish marquee, story, chef's selection (from the live menu), quote band, sample reviews (demo only), "just talk to us" call/WhatsApp band with hours, gallery teaser |
| `/menu` | Creative menu explorer (below) |
| `/about` | Story, three pillars, "a day at the fire" timeline |
| `/gallery` | Filterable masonry gallery with a keyboard-friendly lightbox |
| `/contact` | Call / WhatsApp / email / Instagram cards, hours, address, Google Map, directions |
| `/privacy-policy`, `/terms` | Written from what the site actually does (no forms, no tracking) |
| `/admin` | Owner editor. Not linked anywhere and `noindex`. Protected by a password |
| `/admin/inventory` | Inventory & stock alerts (below). Same password, separate pages |

### The menu page

- **Chef's picks rail**: swipeable cards of the dishes the owner flagged.
- **Sticky toolbar**: numbered section chips that highlight as you scroll, live search, and filters (Pure veg, Chef's picks, Spicy, Vegan, Gluten-free, Jain). A filter only appears if some dish matches it.
- **Editorial sections**: a big outlined number and a sticky photo that **switches to whichever dish you hover**, next to the dishes with dotted price leaders.
- **Indian veg / egg / non-veg marks**, size-based prices (e.g. 10″ / 12″), "Ask today's price", "Sold out today" and label pills.
- **"Ask about this"**: opens WhatsApp with *"I'd like to ask about the {dish}"* already typed.
- Dishes without a photo get a typographic placeholder. On mobile, each row shows a round thumbnail.

## The owner editor (`/admin`)

Sign in with `ADMIN_PASSWORD`. Then:

- **Menu tab**
  - Add, rename, reorder or delete sections.
  - Edit each dish: name, description, price (one price, sizes, or "ask"), food type, labels and photo. A photo can be a pasted link or picked from the built-in library.
  - Mark a dish as Chef's pick (it appears on the home page and the picks rail), Sold out today, or Hidden.
  - Duplicate a dish or move it to another section.
  - **Restore** puts back anything deleted from the starting menu, in its original position.
- **Contact & hours tab**: phone number, WhatsApp number, the WhatsApp hello message (with a *Test this link* button), address, map search, email, Instagram, opening hours, and an announcement bar shown on every page.
- **Save** checks everything first. Errors name the exact place, e.g. *Breakfast → "Shakshuka" → price 1 must be a number above 0*.
- Once saved, **guests see the change on their next page load**, because the cache is refreshed with `updateTag`.
- **Discard** undoes unsaved changes. You also get a warning before leaving the page with unsaved changes.
- If the menu was changed in another tab or on another device since you opened it, Save refuses rather than overwrite that change.

## Inventory (`/admin/inventory`)

Shows which raw materials (milk, cheese, paneer…) are running low **without the chef logging every use**. Usage is *calculated* from dish sales × recipes. Open it from the **Inventory** button in the `/admin` header. It uses the same sign-in.

| Page | What it does |
|---|---|
| **Dashboard** | Expected stock, average use per day, days left, reorder point and an OUT / CRITICAL / LOW / OK badge for every ingredient, problems first. Reorder alerts. Warns about dishes sold without a recipe and about days with no sales entered. Buttons to tonight's count, today's orders and the import. |
| **Forecast** | Once there are 28 days of sales: what each dish will probably sell over the next 7 days, the ingredient need per day, when each ingredient runs out, and **Order today**: suggested quantities grouped by supplier, with a ₹ estimate and a **Copy list** button to paste into a message. Before that it shows "Not enough data yet" and how many days there are. |
| **Ingredients** | Add, edit or delete: unit (g / ml / pcs), opening stock and date, safety stock, supplier lead time, "count it every evening". kg and L are converted. Deleting one that recipes or deliveries use asks first and lists them. |
| **Recipes** | Pick a dish from the live menu and set how much of each ingredient one serving uses. Dishes without a recipe are flagged. |
| **Daily count** | The closing count, built for a phone: every "count it every evening" item, each box pre-filled with tonight's expected stock (with the correction factor). Change only what differs, clear a box to skip an item. "Counted by" is remembered on the device. After saving, that day's variance is shown. Any earlier day can be opened with the arrows. |
| **Sales** | Type in a day's servings per dish. Saving a day replaces that day's typed-in numbers, so it also fixes mistakes. The last 14 days are listed, with missing days marked. |
| **Import** | Upload the billing system's item-wise sales export (CSV, or Excel `.xlsx`). Pick the heading row and the date / item / quantity columns (guessed for you) and the date format, then match each item name to a menu dish or mark it "not a dish" (charges, add-ons). Matches are remembered. Days that already have sales must be replaced or skipped, one by one or all at once. |
| **Purchases** | Record supplier deliveries (quantity, optional ₹ cost and supplier). |
| **Variance** | The last 30 days of counts: estimated ₹ loss, a bar chart of loss per item, a day-by-day chart for the selected item (with a table view), and per item the total variance, % of usage, correction factor and average price. |

**The maths** (all in `lib/inventory/calculations.ts`, unit-tested):

- usage = Σ servings sold × quantity per serving
- expected stock = last count (or opening stock) + deliveries since − usage since
- avg per day = usage over the last 14 days of sales (fewer if less data)
- reorder point = avg per day × lead time + safety stock
- status: OUT ≤ 0, CRITICAL ≤ safety stock, LOW ≤ reorder point
- days left = expected stock ÷ avg per day ("—" when nothing is used)
- variance = expected closing stock (without the correction) − counted stock; variance % = variance ÷ the usage since the previous count × 100. Positive means less on the shelf than the sales explain.
- correction factor = 1 + the average variance % of the last 14 counts ÷ 100, kept between 1.0 and 1.5. Expected stock, average use and the count pre-fill multiply usage by it. The variance itself never does.
- ₹ loss = variance × the average price paid per g / ml / pc over the last 90 days of deliveries with a cost.

**The forecast** (same module):

- dish forecast for a day = the average servings on the last 4 same weekdays that have sales (a day the dish wasn't sold counts as 0; a weekday never open gives 0)
- ingredient need = forecast servings × recipe × correction factor. Ingredients are never forecast directly.
- stock tonight = expected stock − the forecast for days whose sales aren't entered yet (usually just today)
- suggested order = max(0, need over the lead time (from tomorrow) + safety stock − stock tonight), with stock below zero counted as 0. Shown rounded up to a whole piece or the next 10 / 100 g or ml.

The variance log is worked out again from the data after every change (a count, an import, a recipe edit…), so a count saved before that day's sales arrived is corrected once they do.

**Try it:** on an empty inventory the dashboard offers **Load sample data**: an 8-week simulation of the café, generated for the current date (`lib/inventory/seed.ts`). It has:

- 32 ingredients with pack sizes and ₹ prices from made-up local suppliers (Sabarmati Dairy Supply, Coastline Meats & Seafood, Highland Ridge Coffee Roasters, Greenleaf Fresh Produce…).
- Recipes for 32 of the 33 dishes. The Ember Thali has none, on purpose, to show the warning.
- Busier weekends and paydays, and a breakfast and coffee rush.
- Deliveries ordered when stock runs low, a few late ones, and dishes taken off for the evening when stock ran out.
- Evening counts of the 13 costly or perishable items, with a few evenings missed and realistic waste.

The last 2 days of sales are left out. Get them from **Import → Sample billing export (CSV)**: it is laid out like a real billing export, with title lines, DD/MM/YYYY dates, sizes as separate items, packing and delivery charges, add-ons and a Grand Total line. Importing it is the full import exercise. **Start over** (bottom of the dashboard, type `DELETE`) removes all inventory data. The menu is not touched.

**How a change flows:** form (client component) → server action in `app/admin/inventory/actions.ts` (checks the session, validates with `lib/inventory/validate.ts`) → `lib/inventory/store.ts` saves that one collection → the variance log is rebuilt → the page refreshes → the page reads the data and runs `buildInventoryReport()` / `countSheet()` / `varianceReport()`.

**How an import flows:** the file is read in the browser (`lib/inventory/import.ts` for CSV, `lib/inventory/xlsx.ts` for Excel, no library: the browser's own unzip and XML parser) → rows → the owner's column, date-format and name choices → totals per day per dish. Only those totals, the replace/skip choices and the matches to remember go to the `importSales` action. It checks them all again, refuses if a day already has sales and no choice was made for it (another device may have added them meanwhile), then saves. Imported sales have the source `csv`. Replacing a day removes its sales from every source, typed-in ones included, so a day can't be counted twice.

**Storage:** one JSON document per collection (`inventory-ingredients`, `-recipes`, `-sales`, `-purchases`, `-counts`, `-variance`, `-aliases`), in the same place as the menu (Upstash Redis, or `.data/inventory-*.json` locally). A save only rewrites its own collection. Quantities are stored in g / ml / pcs at full precision. They are shown to 1 decimal place. Dates are IST days.


**Security**

- The password is compared in constant time.
- The session is an HttpOnly, SameSite=Strict cookie scoped to `/admin`, signed with an HMAC keyed from the password, so changing the password signs everyone out. Sessions last 12 hours.
- Sign-in is limited to 5 failed attempts per IP per 15 minutes.
- Every save re-checks the session on the server, and the server validates everything again. The same applies to every inventory page and action (`lib/admin-guard.ts`).

**Storage:** JSON documents (the menu is one; inventory has one per collection), via `lib/json-store.ts`. The first available of these is used:

1. **Upstash Redis**, when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set (or Vercel's `KV_REST_API_*` names).
2. **Local files**, `.data/site-content.json` and `.data/inventory-*.json`, on any host with a writable disk.

`data/menu.ts` and `data/site.ts` hold the starting content and are the fallback if storage can't be read.

## Run it locally

Requires Node 20.9 or later.

```powershell
npm install
copy .env.example .env.local   # then set ADMIN_PASSWORD (10+ characters)
npm run dev                    # http://localhost:3000, editor at /admin
```

Useful scripts: `npm run check` (typecheck, lint and tests), `npm test`, `npm run build`.

## Deploy (Vercel)

1. Push the repo to GitHub. When you connect Vercel, give it access to **only this repository**.
2. Import the project in Vercel.
3. **Storage → Create → Upstash Redis** (free tier) and connect it to the project. This adds the `KV_REST_API_*` variables automatically. Vercel's disk is read-only, so the editor needs this.
4. **Settings → Environment Variables**: add `ADMIN_PASSWORD`. `NEXT_PUBLIC_SITE_URL` is optional; Vercel's production domain is used if it's empty.
5. Redeploy, open `/admin`, and set the real phone and WhatsApp numbers.

| Variable | Required | Public? | Notes |
|---|---|---|---|
| `ADMIN_PASSWORD` | for `/admin` | secret | 10+ characters. Changing it signs everyone out |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` (or `KV_REST_API_URL` / `_TOKEN`) | on Vercel | secret | Where owner edits are stored |
| `SITE_CONTENT_STORE` | no | — | `file` or `redis`, to force one |
| `NEXT_PUBLIC_SITE_URL` | no | public | Used for the sitemap and social share links |

Environment changes need a **redeploy**.

## Reusing it for a real client

1. Edit `data/site.ts`: name, tagline, city, hero, and set `demo.enabled: false`. That removes the demo banner and the sample reviews, and lets search engines index the site.
2. Edit `data/menu.ts`, or let the owner build the menu at `/admin`.
3. Swap the photos in `data/photos.ts` for the client's own, put them in `public/images/` and use `/images/…` paths.
4. Brand colours and fonts live in `app/globals.css` (`@theme`) and `app/layout.tsx`.
5. Change the brand name in `components/icons.tsx` (logo), `SiteHeader.tsx`, `Footer.tsx` and `app/opengraph-image.tsx`.
6. Review the legal pages with the client.

## Decisions

- **Next.js 16 (App Router, Cache Components) + Tailwind 4 + TypeScript.** Public pages are static and prerendered. Saved content is read through `'use cache'` with the tag `site-content`, which is refreshed on save. Runtime dependencies: `next`, `react`, `lucide-react`, `server-only`.
- **No forms, so no email service and no spam surface.** Contact happens by phone and WhatsApp, as requested. The privacy policy says exactly that.
- **Phone and WhatsApp start empty.** Their buttons stay hidden until a number is set at `/admin`, so a demo never dials a stranger.
- **Design:** dark and warm, "fire-lit". Fraunces for display type, Manrope for body text, an ember accent (#EC7A43), square-ish buttons, editorial asymmetric layouts. All text colours pass WCAG AA on the dark background. Motion is subtle and turned off under `prefers-reduced-motion`.
- **Photos** come from Unsplash and are served through `next/image` (AVIF/WebP). Each one was checked by eye so the dish names match the pictures. Photo links pasted at `/admin` from other hosts are shown unoptimised rather than breaking.
- **The Google Map** is a keyless embed restyled dark with CSS filters. It's labelled as an approximate demo location.
- **Gujarat is a dry state**, so the drinks list is coffee and zero-proof coolers.

## Testing done

- 24 unit tests (Vitest) cover content validation, ids, restore, phone and WhatsApp links, the session cookie, password change and lockout.
- 38 inventory tests (`tests/inventory-calculations.test.ts`) cover the brief's worked example (cheese: 3,200 g usage, 6,800 g closing, 600 g / 18.75 % variance, 4,700 g reorder point), counts and missing count days, negative stock, dishes without recipes, the correction-factor clamp and window, units, validation, IST dates and the sample data.
- 27 Phase 2 tests (`tests/inventory-phase2.test.ts`) cover:
  - CSV quoting, BOM and delimiters; heading-row and column guessing; the four date formats; name matching and remembered matches
  - bad-row reporting, sizes added together, returns, ignored lines and future dates; Excel cell and date helpers
  - the import and count validation
  - the variance log (the cheese example spread over days), the count pre-fill, ₹ cost and the variance report
  - end to end: the sample billing export run through guessing, matching and totalling gives exactly the simulated sales, and passes the server's validation.
- 12 Phase 3 tests (`tests/inventory-forecast.test.ts`) cover:
  - the day-of-week average (last 4 same weekdays, a dish not sold counts as 0, days with no sales skipped, a closed weekday)
  - ingredient need through recipes and the correction factor; the brief's formula on the cheese numbers (3,200 g need + 1,500 g safety − 6,800 g → 0; − 4,000 g → 700 g)
  - "not enough data" at 27 days and on at 28; tonight's missing sales filled in; stock below zero; longer lead times
  - order rounding and kg / L display; and the sample café: weekends busier than midweek, orders suggested.
- Typecheck and lint are clean. The production build passes, with every public page static.
- Checked in a browser on desktop and at 375 px:
  - every page, with no console errors
  - mobile navigation (focus trap, Esc to close)
  - menu filters, search and the section highlight
  - hover preview
  - admin wrong-password rejection, sign-in and validation errors
  - adding a section and a dish, editing a price, a sold-out toggle and contact numbers, each showing on the public site immediately (tested in both dev and `next start`)
  - `tel:` and `wa.me` links
  - the map, in Chrome
- Production headers checked: CSP, HSTS, X-Frame-Options, and `noindex` + `no-store` on `/admin`.
- Inventory Phase 2, on `next start` with a throwaway password:
  - The sample data loaded.
  - An Excel copy of the sample export imported. Real date cells were read and the Grand Total line was skipped: 538 lines, 4 names marked "not a dish", 663 servings.
  - The CSV of the same days: remembered matches were reused, DD/MM/YYYY was guessed, and both days were flagged. "Skip all" imports nothing. "Replace all" replaced them with no double counting (checked in the saved file).
  - A closing count saved on a phone-sized screen: pre-filled values, a changed box highlighted, the name remembered, and the day's variance shown.
  - The variance report and charts, desktop and 375 px, no horizontal scrolling.
  - The sample export needs a sign-in (401 without one). No console errors.
- Inventory Phase 3, on `next start` with the sample data:
  - The Forecast page, desktop and 375 px: the order list by supplier, the 7-day need and dish tables, no horizontal scrolling of the page.
  - The copied order text, and the dashboard's "Order today" button. No console errors.
  - The "Not enough data yet" screen is covered by tests only.
- **Not tested:** a real Vercel deployment with Upstash, opening the call and WhatsApp links on a real phone, and an export from a specific billing product. The import was tested with the sample export's layout and an `.xlsx` written by a script, not by Excel itself.

Photography: [Unsplash](https://unsplash.com) (Unsplash licence).
