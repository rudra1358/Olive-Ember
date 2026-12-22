<div align="center">

<img src="docs/screenshots/hero.jpg" alt="Olive & Ember website: hero with a dim, warm dining room and the headline 'Cooked over open flame, served with heart'" width="100%">

<br><br>

# O L I V E &nbsp;&amp;&nbsp; E M B E R

### *Cooked over open flame, served with heart.*

A multi-page website for a wood-fire kitchen in **Sindhu Bhavan Road, Ahmedabad**, with a password-protected owner editor and a full **inventory, variance and ordering** system behind it.<br>
No booking forms: guests reach the restaurant in one tap, by **phone** or **WhatsApp**.

<br>

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)
![Upstash Redis](https://img.shields.io/badge/Upstash_Redis-00E9A3?style=for-the-badge&logo=upstash&logoColor=black)
![Vitest](https://img.shields.io/badge/Vitest-102_tests-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

<br>

[**Live demo**](https://olive-ember-theta.vercel.app) · [**Features**](#-features) · [**Screenshots**](#-screenshots) · [**System map**](#-the-whole-system) · [**Owner editor**](#-the-owner-editor) · [**Inventory**](#-inventory--stock-alerts) · [**Quick start**](#-quick-start) · [**Deploy**](#-deploying-to-vercel)

</div>

<br>

> [!NOTE]
> **A concept site for showing clients.** Olive & Ember is an original, made-up brand with a sample menu, sample prices and Unsplash photos. A "Concept website" banner and labelled sample reviews make that clear on every page. The layout takes the Colorlib *Flavor* restaurant template as a reference; the branding, copy, menu and code are original.

---

## ✦ Features

<table>
<tr>
<td width="33%" valign="top">

### 🔥 Fire-lit design
Dark and warm, built around an ember accent. Fraunces for display type, Manrope for body text, editorial asymmetric layouts and a slow dish marquee.

</td>
<td width="33%" valign="top">

### 📞 One-tap contact
Every phone number is a `tel:` link that opens the dialler. Every WhatsApp button opens a chat with a hello message already written, which the owner sets.

</td>
<td width="33%" valign="top">

### 🍕 Menu explorer
Sticky numbered section chips, live search and filters, a photo that **switches to whichever dish you hover**, and dotted price leaders.

</td>
</tr>
<tr>
<td valign="top">

### 🟢 Indian food marks
Veg / egg / non-veg marks, Jain, vegan, gluten-free and spicy labels, size-based prices (10″ / 12″), "Ask today's price" and "Sold out today".

</td>
<td valign="top">

### 💬 "Ask about this"
Each dish has a WhatsApp link that opens with *"I'd like to ask about the {dish}"* already typed.

</td>
<td valign="top">

### ✏️ Owner editor
A private `/admin` to change dishes, prices, photos, sections, contact details, hours and an announcement bar. Guests see it on their next page load.

</td>
</tr>
<tr>
<td valign="top">

### 📦 Inventory without logging
Stock is *calculated* from dish sales × recipes, so the chef never logs each use. Status badges, reorder alerts and days left for every ingredient.

</td>
<td valign="top">

### 📈 7-day forecast
Predicts each dish's sales from the last 4 same weekdays, turns that into ingredient need, and writes **today's order** grouped by supplier, with a ₹ estimate.

</td>
<td valign="top">

### 🧮 Variance & loss in ₹
Evening counts against expected stock show waste and missing stock in rupees, per item, with charts. Variance feeds a correction factor back into the predictions.

</td>
</tr>
<tr>
<td valign="top">

### 📥 Billing import
Upload the billing system's item-wise export (CSV or Excel `.xlsx`). Columns, date format and item names are guessed, and matches are remembered.

</td>
<td valign="top">

### 📱 Responsive & accessible
Designed for phone, tablet and desktop. Keyboard-friendly lightbox and menu, visible focus, alt text, WCAG AA contrast, and reduced-motion support.

</td>
<td valign="top">

### 🛡️ Secure by default
No forms, so no spam surface. Constant-time password check, signed HttpOnly session, rate-limited sign-in, CSP and HSTS headers.

</td>
</tr>
</table>

<br>

## ✦ Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/menu.jpg" alt="Menu page: the Wood-fired Pizza section with a large outlined 02, a pizza photo and dishes with dotted price leaders and size prices"></td>
<td width="50%"><img src="docs/screenshots/gallery.jpg" alt="Gallery page: filter chips above a grid of interior, bar and food photos"></td>
</tr>
<tr>
<td align="center"><sub><b>Menu</b> · sticky chips, filters, hover-to-preview photo</sub></td>
<td align="center"><sub><b>Gallery</b> · filterable grid with a lightbox</sub></td>
</tr>
</table>

<img src="docs/screenshots/talk-to-us.jpg" alt="'No forms. Just talk to us.' section with WhatsApp and Call buttons beside the opening hours" width="100%">
<p align="center"><sub><b>Just talk to us</b> · call and WhatsApp instead of a booking form</sub></p>

<br>

<div align="center">
<table>
<tr>
<td><img src="docs/screenshots/mobile-hero.jpg" alt="Mobile hero" width="240"></td>
<td><img src="docs/screenshots/mobile-nav.jpg" alt="Mobile navigation open, with Call us and Chat on WhatsApp buttons" width="240"></td>
<td><img src="docs/screenshots/mobile-menu.jpg" alt="Mobile menu with round dish thumbnails and Ask about this links" width="240"></td>
</tr>
<tr>
<td align="center"><sub>Mobile hero</sub></td>
<td align="center"><sub>Navigation</sub></td>
<td align="center"><sub>Menu</sub></td>
</tr>
</table>
</div>

<details>
<summary><b>View the "Plates we're known for" section</b></summary>
<br>
<img src="docs/screenshots/signature.jpg" alt="Chef's selection: five dishes (Ember Skewers, Margherita, Truffle Cacio e Pepe, Ember Steak Frites, Espresso Tiramisu) in an editorial photo grid with prices" width="100%">
</details>

<details>
<summary><b>View the owner editor and inventory pages</b></summary>
<br>
<img src="docs/screenshots/admin.jpg" alt="Owner editor: the Small Plates section open, editing Ember Skewers with name, food type and description fields" width="100%">
<p align="center"><sub><b>/admin</b> · menu editor</sub></p>
<img src="docs/screenshots/inventory.jpg" alt="Stock dashboard: OUT, CRITICAL, LOW and OK counters, reorder alerts for paneer, prawns and mozzarella, and a dish sold without a recipe" width="100%">
<p align="center"><sub><b>/admin/inventory</b> · stock dashboard</sub></p>
<img src="docs/screenshots/forecast.jpg" alt="Forecast & orders: today's suggested order grouped by supplier, with quantities, rupee estimates and Copy list buttons" width="100%">
<p align="center"><sub><b>Forecast</b> · today's order by supplier</sub></p>
<img src="docs/screenshots/variance.jpg" alt="Variance report: estimated ₹25,517 loss over 30 days and a bar chart of loss per ingredient" width="100%">
<p align="center"><sub><b>Variance</b> · where the money goes</sub></p>
</details>

<br>

## ✦ The whole system

```mermaid
flowchart TB
    Guest(["Guest<br/>phone or laptop"])
    Owner(["Owner / manager"])

    subgraph Vercel["Vercel · Next.js 16"]
        Pages["Public pages · static, prerendered<br/>home · menu · about · gallery · contact"]
        Admin["/admin<br/>menu, contact & hours editor"]
        Inv["/admin/inventory<br/>dashboard · forecast · count · import · variance"]
        Actions["Server actions<br/>session check → validate → save"]
        Calc["lib/inventory/calculations.ts<br/>usage · stock · forecast · variance"]
    end

    Store[("JSON store<br/>Upstash Redis on Vercel<br/>.data/*.json locally")]

    Phone(["📞 Phone dialler"])
    WA(["💬 WhatsApp chat<br/>hello message pre-filled"])

    Guest -->|opens| Pages
    Pages -->|tel: link| Phone
    Pages -->|wa.me link| WA
    Owner -->|password| Admin
    Owner -->|same sign-in| Inv
    Admin --> Actions
    Inv --> Actions
    Actions --> Store
    Store -->|"'use cache' · tag site-content"| Pages
    Store --> Calc
    Calc --> Inv
```

The public site never takes a booking or stores anything about a guest. Contact happens in the phone's own dialler or in WhatsApp. Everything the owner changes is a JSON document in one store, and the public pages read it through Next.js's cache, which is refreshed with `updateTag` on every save.

### The pages

| Route | What's on it |
|:--|:--|
| `/` | Hero, dish marquee, story, chef's selection (from the live menu), quote band, sample reviews (demo only), "just talk to us" band with hours, gallery teaser |
| `/menu` | Chef's picks rail and the menu explorer |
| `/about` | Story, three pillars, "a day at the fire" timeline |
| `/gallery` | Filterable masonry gallery with a keyboard-friendly lightbox |
| `/contact` | Call / WhatsApp / email / Instagram cards, hours, address, map, directions |
| `/privacy-policy` · `/terms` | Written from what the site actually does (no forms, no tracking) |
| `/admin` | Owner editor. Not linked anywhere, `noindex`, password-protected |
| `/admin/inventory` | Inventory & stock alerts. Same password, separate pages |

<details>
<summary><b>Everything on the menu page</b></summary>
<br>

- **Chef's picks rail**: swipeable cards of the dishes the owner flagged.
- **Sticky toolbar**: numbered section chips that highlight as you scroll, live search, and filters (Pure veg, Chef's picks, Spicy, Vegan, Gluten-free, Jain). A filter only appears if some dish matches it.
- **Editorial sections**: a big outlined number and a sticky photo that switches to whichever dish you hover, next to the dishes with dotted price leaders.
- **Indian veg / egg / non-veg marks**, size-based prices, "Ask today's price", "Sold out today" and label pills.
- **"Ask about this"** opens WhatsApp with the dish name already typed.
- Dishes without a photo get a typographic placeholder. On mobile, each row shows a round thumbnail.

</details>

<br>

## ✦ The owner editor

The owner signs in at `/admin` with `ADMIN_PASSWORD`. It isn't linked anywhere on the site and search engines are told not to index it.

| Tab | What the owner can do |
|:--|:--|
| **Menu** | Add, rename, reorder or delete sections. Edit each dish: name, description, price (one price, sizes, or "ask"), food type, labels and photo (a pasted link or the built-in library). Mark it Chef's pick, Sold out today or Hidden. Duplicate a dish or move it to another section. |
| **Contact & hours** | Phone, WhatsApp number, the WhatsApp hello message (with a *Test this link* button), address, map search, email, Instagram, opening hours, and an announcement bar shown on every page. |

```mermaid
flowchart LR
    O(["Owner"]) -->|opens /admin| L{"Signed in?"}
    L -->|no| P["Password<br/>ADMIN_PASSWORD"]
    P -->|correct| E
    L -->|yes| E["Menu · Contact & hours"]
    E -->|Save| C["Server checks<br/>session · every field · no newer save"]
    C -->|ok| S[("site-content<br/>Redis or .data file")]
    S -->|updateTag| G(["Guests see it<br/>on their next page load"])
    C -->|problem| M["Error names the exact place<br/>nothing overwritten"]
```

- **Save checks everything first.** Errors name the exact place, e.g. *Breakfast → "Shakshuka" → price 1 must be a number above 0*.
- **Discard** undoes unsaved changes, and you're warned before leaving the page with unsaved changes.
- **Restore** puts back anything deleted from the starting menu, in its original position.
- If the menu was changed in another tab or on another device since you opened it, Save refuses rather than overwrite that change.

<br>

## ✦ Inventory & stock alerts

Shows which raw materials (milk, cheese, paneer…) are running low **without the chef logging every use**. Usage is *calculated* from dish sales × recipes. Open it from the **Inventory** button in the `/admin` header.

| Page | What it does |
|:--|:--|
| **Dashboard** | Expected stock, average use per day, days left, reorder point and an OUT / CRITICAL / LOW / OK badge for every ingredient, problems first. Reorder alerts, and warnings about dishes sold without a recipe and days with no sales entered. |
| **Forecast** | After 28 days of sales: each dish's likely sales for the next 7 days, ingredient need per day, when each ingredient runs out, and **Order today**: quantities by supplier, a ₹ estimate and a **Copy list** button to paste into a message. |
| **Ingredients** | Unit (g / ml / pcs, with kg and L converted), opening stock and date, safety stock, supplier lead time, "count it every evening". Deleting one that's in use asks first and lists where. |
| **Recipes** | Pick a dish from the live menu and set how much of each ingredient one serving uses. Dishes without a recipe are flagged. |
| **Daily count** | The closing count, built for a phone. Each box is pre-filled with tonight's expected stock, so staff change only what differs. "Counted by" is remembered on the device, and the day's variance shows after saving. |
| **Sales** | Type in a day's servings per dish. Saving a day replaces that day's typed-in numbers, so it also fixes mistakes. Missing days are marked. |
| **Import** | Upload the billing system's item-wise export (CSV or `.xlsx`). Pick the heading row, columns and date format (all guessed), match item names to dishes or mark them "not a dish". Days that already have sales are replaced or skipped. |
| **Purchases** | Supplier deliveries: quantity, optional ₹ cost and supplier. |
| **Variance** | The last 30 days of counts: estimated ₹ loss, a loss-per-item bar chart, a day-by-day chart (with a table view), and per item the variance, % of usage, correction factor and average price. |

```mermaid
flowchart LR
    Bill["Billing export<br/>CSV / .xlsx"] -->|Import| Sales[("Sales<br/>servings per dish per day")]
    Typed["Typed-in sales"] --> Sales
    Sales --> Usage["Usage<br/>servings × recipe"]
    Recipes[("Recipes")] --> Usage
    Usage --> Stock["Expected stock"]
    Deliveries[("Purchases")] --> Stock
    Counts[("Evening counts")] --> Stock
    Counts --> Var["Variance · ₹ loss<br/>correction factor"]
    Var -.->|× usage| Stock
    Stock --> Dash["Dashboard<br/>status · days left · alerts"]
    Sales --> Fc["Forecast<br/>last 4 same weekdays"]
    Fc --> Order["Order today<br/>by supplier"]
    Stock --> Order
```

<details>
<summary><b>The maths</b> (all in <code>lib/inventory/calculations.ts</code>, unit-tested)</summary>
<br>

| Quantity | Formula |
|:--|:--|
| Usage | Σ servings sold × quantity per serving |
| Expected stock | last count (or opening stock) + deliveries since − usage since |
| Avg per day | usage over the last 14 days of sales (fewer if less data) |
| Reorder point | avg per day × lead time + safety stock |
| Status | OUT ≤ 0 · CRITICAL ≤ safety stock · LOW ≤ reorder point |
| Days left | expected stock ÷ avg per day ("—" when nothing is used) |
| Variance | expected closing stock (without the correction) − counted stock. Positive means less on the shelf than the sales explain |
| Variance % | variance ÷ usage since the previous count × 100 |
| Correction factor | 1 + average variance % of the last 14 counts ÷ 100, kept between 1.0 and 1.5. Expected stock, average use and the count pre-fill multiply usage by it; the variance itself never does |
| ₹ loss | variance × average price paid per g / ml / pc over the last 90 days of deliveries with a cost |

The variance log is rebuilt from the data after every change (a count, an import, a recipe edit…), so a count saved before that day's sales arrived is corrected once they do.

</details>

<details>
<summary><b>The forecast</b></summary>
<br>

| Quantity | Formula |
|:--|:--|
| Dish forecast for a day | average servings on the last 4 same weekdays that have sales (a day the dish wasn't sold counts as 0; a weekday never open gives 0) |
| Ingredient need | forecast servings × recipe × correction factor. Ingredients are never forecast directly |
| Stock tonight | expected stock − the forecast for days whose sales aren't entered yet (usually just today) |
| Suggested order | max(0, need over the lead time from tomorrow + safety stock − stock tonight), with stock below zero counted as 0. A shortfall under 1% of (need + safety stock) is too small to order. Rounded up to a whole piece, or the next 1 / 10 / 100 g or ml (below 100, below 1,000, above) |

</details>

<details>
<summary><b>How a save and an import flow through the code</b></summary>
<br>

**A save:** form (client component) → server action in `app/admin/inventory/actions.ts` (checks the session, validates with `lib/inventory/validate.ts`) → `lib/inventory/store.ts` saves that one collection → the variance log is rebuilt → the page refreshes and runs `buildInventoryReport()` / `countSheet()` / `varianceReport()`.

**An import:** the file is read in the browser, with no library (`lib/inventory/import.ts` for CSV, `lib/inventory/xlsx.ts` for Excel using the browser's own unzip and XML parser) → rows → the owner's column, date-format and name choices → totals per day per dish. Only those totals, the replace/skip choices and the matches to remember go to the `importSales` action. It checks them all again, and refuses if a day already has sales and no choice was made for it (another device may have added them meanwhile). Replacing a day removes its sales from every source, typed-in ones included, so a day can't be counted twice.

**Storage:** one JSON document per collection (`inventory-ingredients`, `-recipes`, `-sales`, `-purchases`, `-counts`, `-variance`, `-aliases`). A save only rewrites its own collection. Quantities are stored in g / ml / pcs at full precision and shown to 1 decimal place. Dates are IST days.

</details>

> [!TIP]
> **Try it with sample data.** On an empty inventory the dashboard offers **Load sample data**: an 8-week simulation of the restaurant, generated for the current date (`lib/inventory/seed.ts`). It has 32 ingredients with ₹ prices from made-up local suppliers, recipes for 32 of 33 dishes (the Ember Thali has none, on purpose, to show the warning), busier weekends and paydays, late deliveries, sold-out evenings, and evening counts with realistic waste. The last 2 days are left out: get them from **Import → Sample billing export (CSV)**, laid out like a real billing export with title lines, DD/MM/YYYY dates, packing charges and a Grand Total line. **Start over** (bottom of the dashboard, type `DELETE`) removes all inventory data and leaves the menu alone.

<br>

## ✦ Quick start

```powershell
npm install
copy .env.example .env.local   # then set ADMIN_PASSWORD (10+ characters)
npm run dev                    # → http://localhost:3000, editor at /admin
```

| Command | Description |
|:--|:--|
| `npm run dev` | Start the development server |
| `npm run build` · `npm start` | Production build · serve it |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint (Next.js rules) |
| `npm test` | 102 unit tests (Vitest) |
| `npm run check` | Typecheck, lint and tests together: run before pushing |

> Requires **Node.js 20.9+** (CI uses Node 22). Every push runs typecheck, lint, tests and a build on GitHub Actions (`.github/workflows/ci.yml`).

### Environment variables

| Variable | Required | Description |
|:--|:--:|:--|
| `ADMIN_PASSWORD` | ✅ for `/admin` | 10+ characters. Changing it signs everyone out |
| `UPSTASH_REDIS_REST_URL` · `_TOKEN` | ✅ on Vercel | Where owner edits are stored. Vercel's `KV_REST_API_URL` / `_TOKEN` names work too |
| `SITE_CONTENT_STORE` | — | `file` or `redis`, to force one |
| `NEXT_PUBLIC_SITE_URL` | — | Used for the sitemap and social share links. Vercel's production domain is used if empty |

> [!IMPORTANT]
> `.env.local` is git-ignored. Never commit real credentials. Environment changes on Vercel need a **redeploy**.

<details>
<summary><b>Where data is stored</b></summary>
<br>

JSON documents via `lib/json-store.ts`: the menu and contact details are one, inventory has one per collection. The first available store is used:

1. **Upstash Redis**, when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set (or Vercel's `KV_REST_API_*` names).
2. **Local files**, `.data/site-content.json` and `.data/inventory-*.json`, on any host with a writable disk.

`data/menu.ts` and `data/site.ts` hold the starting content and are the fallback if storage can't be read.

</details>

<br>

## ✦ Deploying to Vercel

1. Push the repo to GitHub. When you connect Vercel, give it access to **only this repository**.
2. Import the project in Vercel.
3. **Storage → Create → Upstash Redis** (free tier) and connect it to the project. This adds the `KV_REST_API_*` variables. Vercel's disk is read-only, so the editor needs this.
4. **Settings → Environment Variables**: add `ADMIN_PASSWORD`.
5. Redeploy, open `/admin`, and set the real phone and WhatsApp numbers.

> [!NOTE]
> **Phone and WhatsApp start empty.** Their buttons stay hidden until a number is set at `/admin`, so a fresh demo never dials a stranger.

<br>

## ✦ Reusing it for a real client

| What | Where |
|:--|:--|
| Name, tagline, city, hero | [`data/site.ts`](data/site.ts) |
| Turn off demo mode (banner, sample reviews, `noindex`) | [`data/site.ts`](data/site.ts) → `demo.enabled: false` |
| Menu | **`/admin`**, or [`data/menu.ts`](data/menu.ts) as the starting menu |
| Photos | [`data/photos.ts`](data/photos.ts). Put the client's own in `public/images/` and use `/images/…` paths |
| Colours and fonts | [`app/globals.css`](app/globals.css) → `@theme`, and [`app/layout.tsx`](app/layout.tsx) |
| Logo and brand name | `components/icons.tsx`, `SiteHeader.tsx`, `Footer.tsx`, `app/opengraph-image.tsx` |
| Legal pages | `/privacy-policy`, `/terms`: review them with the client |

<details>
<summary><b>Design system</b></summary>

<br>

| Token | Hex | Use |
|:--|:--|:--|
| Ink | `#0E0C0A` | Page background |
| Coal | `#16120F` | Alternate sections |
| Char | `#211B16` | Raised surfaces |
| Line | `#3A2F26` | Hairlines and borders |
| Cream | `#F4ECE1` | Main text |
| Muted | `#B6A796` | Secondary text |
| Ember | `#EC7A43` | Accent text, focus rings, lines |
| Ember deep | `#B9461A` | Button fill (white text 5.3 : 1) |
| Olive · Chili · Egg | `#A5B872` · `#E0564F` · `#E5B84B` | Veg · non-veg · egg marks |

**Type:** Fraunces (display) · Manrope (body), loaded with `next/font`.
**Motion:** hero rise, slow image settle, dish marquee and scroll reveals, all turned off under `prefers-reduced-motion`. All text colours pass WCAG AA on the dark background.

</details>

<br>

## ✦ Project structure

```
app/
├── (site)/                     Public pages: home · menu · about · gallery · contact · legal
├── admin/                      /admin: sign-in + menu & contact editor (server actions)
│   └── inventory/              dashboard · forecast · ingredients · recipes · count
│                               sales · import · purchases · variance
├── globals.css                 Design tokens (@theme) + component styles
├── layout.tsx                  Fonts, metadata
├── opengraph-image.tsx         Link-preview image
└── sitemap.ts · robots.ts · icon.svg · not-found.tsx
components/                     SiteHeader · Footer · ContactButtons · GalleryGrid
                                Photo · Reveal · PageHero · menu/ · admin/
data/
├── menu.ts                     Starting menu (the owner's saved menu replaces it)
├── photos.ts                   Photo library
└── site.ts                     Business settings + demo switch
lib/
├── json-store.ts               Redis → local file
├── content-store.ts            Cached menu & contact content
├── site-content.ts             Checks everything saved from /admin
├── admin-auth.ts               Password + signed session cookie
├── admin-guard.ts              Session check for every admin page and action
└── inventory/                  calculations · forecast · import · xlsx · seed
                                store · validate · units · dates
tests/                          Vitest: admin sign-in, content, inventory phases 1–3
docs/screenshots/               Images used in this README
```

<br>

## ✦ Security & privacy

- **No forms, so no email service and no spam surface.** The privacy policy says exactly that.
- The password is compared in constant time. The session is an HttpOnly, SameSite=Strict cookie scoped to `/admin`, signed with an HMAC keyed from the password, so changing the password signs everyone out. Sessions last 12 hours.
- Sign-in is limited to 5 failed attempts per IP per 15 minutes.
- Every save re-checks the session on the server and validates everything again. The same applies to every inventory page and action (`lib/admin-guard.ts`).
- Security headers: Content-Security-Policy, HSTS and `X-Frame-Options`, plus `noindex` and `no-store` on `/admin`.
- No analytics or tracking cookies.

<br>

## ✦ Testing

<details>
<summary><b>102 unit tests, and what was checked in a browser</b></summary>
<br>

| Suite | Tests | Covers |
|:--|:--:|:--|
| `admin-auth` · `site-content` | 24 | Content validation, ids, restore, phone and WhatsApp links, the session cookie, password change and lockout |
| `inventory-calculations` | 38 | The worked cheese example (3,200 g usage, 6,800 g closing, 600 g / 18.75 % variance, 4,700 g reorder point), counts and missing days, negative stock, dishes without recipes, the correction-factor clamp, units, validation, IST dates and the sample data |
| `inventory-phase2` | 27 | CSV quoting, BOM and delimiters; heading and column guessing; four date formats; name matching; bad rows, sizes, returns and future dates; Excel cells and dates; the variance log, count pre-fill and ₹ cost; end to end, the sample export imports to exactly the simulated sales |
| `inventory-forecast` | 13 | The same-weekday average, ingredient need through recipes and the correction factor, the 1% order tolerance, the 27 / 28-day threshold, missing sales tonight, stock below zero, longer lead times, order rounding, and busier weekends in the sample café |

**Checked in a browser** on desktop and at 375 px: every page with no console errors; mobile navigation (focus trap, Esc to close); menu filters, search, section highlight and hover preview; admin wrong password, sign-in and validation errors; edits to sections, dishes, prices, sold-out and contact numbers showing on the public site immediately (in `next dev` and `next start`); `tel:` and `wa.me` links; the map. The import with an Excel file and a CSV (remembered matches, "Skip all" and "Replace all" with no double counting), a closing count on a phone-sized screen, the variance report and the forecast, with no horizontal scrolling.

**Not tested:** a real Vercel deployment with Upstash, the call and WhatsApp links on a real phone, and an export from a specific billing product. The import was tested with the sample export's layout and an `.xlsx` written by a script, not by Excel itself.

</details>

<br>

## ✦ Credits

Photography from [Unsplash](https://unsplash.com), used under the Unsplash License; each photo was checked by eye so the dish names match. Replace it with the restaurant's own photos for a real client.
Icons by [Lucide](https://lucide.dev) · Fonts from [Google Fonts](https://fonts.google.com). Gujarat is a dry state, so the drinks list is coffee and zero-proof coolers.

<br>

<div align="center">

**OLIVE & EMBER**
<br>
<sub>One fire. Two kitchens.</sub>
<br><br>
<sub>A concept website with sample content · © 2026</sub>

</div>
