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

**Security**

- The password is compared in constant time.
- The session is an HttpOnly, SameSite=Strict cookie scoped to `/admin`, signed with an HMAC keyed from the password, so changing the password signs everyone out. Sessions last 12 hours.
- Sign-in is limited to 5 failed attempts per IP per 15 minutes.
- Every save re-checks the session on the server, and the server validates everything again.

**Storage:** one JSON document. The first available of these is used:

1. **Upstash Redis**, when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set (or Vercel's `KV_REST_API_*` names).
2. **A local file**, `.data/site-content.json`, on any host with a writable disk.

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
- **Not tested:** a real Vercel deployment with Upstash, and opening the call and WhatsApp links on a real phone.

Photography: [Unsplash](https://unsplash.com) (Unsplash licence).
