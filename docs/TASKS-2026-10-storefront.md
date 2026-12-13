# Storefront task queue (started 18 Oct 2026)

Owner's request, worked one task at a time so a session can stop at any point and the next one
picks up from the first unchecked box. Update this file as each step finishes (commit it).

Order: **A → B → C** (owner: "do 2 first, then 1 and 3"). B and C both touch the home page,
so they ship together after A.

## A. Bundle page (owner's item 2)

A "bundle" is a normal Medusa product whose page shows a checklist of other products' variants
instead of its own variant picker; each ticked item is its own cart line. Today it is configured in
code (`src/lib/data/product-bundles.ts`, keyed by handle `navratri-poojas-online`).

- [x] A0. Checkbox bundle on the Navratri page, live (commit f7122e6); description sections and
      slokas (e883412, 0cf81ac).
- [x] A1. Low-fidelity layouts to discuss: sticky booking card on the right, rich content on the
      left, one section per bundled pooja, photos spread through the scroll, mobile bottom bar.
      Owner picked Option 1 (18 Oct).
- [x] A1b. Clickable version on localhost: `templates/bundle-spread.tsx` (sticky card, story sections per
      pooja with synced "Add to my selection", photos spread, mobile bottom bar). Committed, NOT pushed.
      Waiting for owner's review. If approved, generalise as "product page spread" for all products (A5).
- [ ] A2. Name and config: call it a "Pooja Bundle" in the UI/code; move the item list from code
      to product metadata (`metadata.bundle_items` = ordered variant IDs + labels) so bundles can be
      made in Medusa admin without a deploy. No change to Medusa's own data model.
- [x] A3. Built: one shared layout `templates/product-spread.tsx` (bundle mode + normal mode).
- [ ] A4. Test: desktop + mobile, INR (/in) and USD, add 1 and several items, cart lines, checkout
      reaches payment. Owner pushes to main; verify live.
- [x] A5. (18 Oct, owner approved and asked to push) Applied to ALL product pages, language switcher +
      translations kept, 3:2 no-crop SafeImage, plain descriptions' "Who is it for?"-style lines become sections.
      Was: If owner likes it: "product page spread" layout for every product page (sticky add-to-cart
      card, description sections with gallery photos spread through). Storefront-only; reads standard fields.

## B. Home page: videos and featured products (owner's item 1)

- [x] B1. Move "Recent videos" up to sit right after the Ask Parihara chat section.
- [x] B2. (done 18 Oct: seasonal feature card from SEASONAL_CALENDAR or product metadata featured_until/featured_label, + 4 core top sellers in FEATURED_HANDLES) Replace the static featured grid with a curated rotation: a fixed core of 4–5 top
      sellers plus a seasonal slot (e.g. Navratri bundle, a planetary transit) that is switched by
      date window or by Medusa collection/metadata, not code. Decide carousel vs grid in A1-style
      low-fi first.
- [x] B3. Test on mobile and desktop; owner pushes; verify live.

## C. Home page: new blog posts (owner's item 3)

Finding (18 Oct): the home page has **no** blog section, so scheduled posts are not advertised there.

- [x] C1. "From the blog" section with the latest 3 published posts, a "New" tag on posts from the
      last 7 days, link to /blog. Only posts already live (respect the schedule).
- [x] C2. Ship together with B; verify live.

## Also done 18 Oct
- Favicon from the vector emblem (public/favicon.ico, src/app/icon.png, apple-icon.png).
- Removed the 'brand-new website' launch banner.

## Still open
- A2: move bundle config from code to product metadata (needs Medusa unlock).
- Core top sellers list is a guess (current 3 + Sudarshana); confirm from order data.

## D. Conversion fixes from the 18 Oct site review (docs/SITE-REVIEW-2026-10-18.md)

P0 (leaks):
- [x] D1. GA4 purchase tracking (+ add_to_cart, begin_checkout) with value/currency.
- [x] D2. Cart: don't require devotee name for prasadam-only carts; make it skippable for poojas.
- [x] D3. Show shipping upfront on prasadam pages and in the cart (or price as delivered / 2-bottle course).
- [x] D4. Mobile product page order: photo before booking card; hide sticky bar while card visible; button copy by product type.
- [x] D5. Bugs: /af/checkout country code; "Medusa catalog" copy; double "| PariharaOnline" title; cart thumbnail + "Default variant"; mobile header overflow; mobile add-to-cart confirmation.
- [ ] D6. GA: exclude bot traffic (Singapore/China data-centre).
P1 (trust/fit): D7 home first screen; D8 fertility hub; D9 real reviews; D10 "what happens after you book" timeline; D11 browse page redesign.
P2 (repeat revenue): D12 festival calendar; D13 WhatsApp cart follow-up; D14 journey bundles; D15 language for trust lines.

### Owner's scope for D (18 Oct)
Do: all P0 (D1–D5; D6 is a GA admin setting, ask first), with these specifics:
- D2: name skippable; star stays visible as optional in cart; order-confirmed page gets a "send names/star on WhatsApp" button with the order number.
- D3: show the estimated $32 international prasadam shipping only to non-India (USD) visitors, before checkout.
- M. Mobile-first polish: world-class mobile UX (Nike-level): show-more truncation for long text, images grouped
  into a swipe gallery on mobile, compact header, clear sticky CTA, big tap targets.
- P1: ONLY D11 (lighter browse page with need filters). P2: ONLY D12 (festival calendar). Skip the rest for now.

### Done 18–19 Oct (overnight, owner approved pushing)
- D1 GA4 purchase / add_to_cart / begin_checkout. D2 names optional, star visible, WhatsApp sankalpam prompt on
  order-confirmed. D3 shipping estimate (non-India) on product card + cart. D4 mobile product page (gallery first,
  slim sticky bar after card, read-more folding, wording by type, added toast). D5 /af checkout bug, Medusa wording,
  doubled titles, cart thumbnail/variant, header (search/cart/sign-in tap targets; sign-in in side menu on phones).
- D11 browse page with need chips. D12 /calendar. Home top sellers from real orders (oil, ghee, Rahu-Ketu, Shirdi udi).
- Speed: Indic fonts not preloaded, Clarity lazyOnload, AVIF/WebP + 30-day image cache, tap-to-load YouTube.
Open: D6 GA bot filter (GA admin setting, ask owner); "test-product" and "sample-bundle-product" are public in the store.

## E. Digital Aarti (started 19 Oct 2026) — LOCAL ONLY until owner approves

Tech: HTML5 layers (sanctum bg + transparent deity murti, moved by phone tilt/mouse for depth) + one
<canvas> (flame glow, embers, petals) + Web Audio (bell, conch, drone made in code: no recordings).
No 3D engine. Pages 404 unless `NEXT_PUBLIC_AARTI_EXP=1` (set only in .env.local).
Files: `src/lib/data/aarti.ts` (deities, IST aarti times, blessings, follow-up products),
`src/modules/aarti/components/aarti-experience.tsx`, `src/modules/aarti/lib/sounds.ts`,
`src/app/[countryCode]/(main)/aarti/{page,[slug]/page}.tsx`, art via `scripts/aarti-images.mjs` → `public/aarti/`.

- [x] E1. Phase 1 build: Shirdi Sai Baba (4 daily aartis) + Friday Mahalakshmi. Begin darshan → ring bell,
      offer flowers, wave aarti (3 circles, flame follows finger), break coconut → completion card (blessing,
      WhatsApp share, real udi / coconut / Lakshmi homam). Next-aarti countdown in the visitor's time.
- [x] E1b. (19 Oct, owner away, full autonomy) Immersive rebuild: aarti performs by itself (recording + flame
      circling the deity with a light trail), devotee joins on top (bell ripples, 3D-tumbling marigold/rose/lotus
      petals with gold glints, take the aarti plate, coconut). "Offer your prayer" paper chit placed at the feet
      (kept on the device). "Send a blessing" (birthday/anniversary/exams/new beginning/health): canvas card +
      WhatsApp share; the link opens the darshan greeting the recipient by name (?for=&from=&o=). Original
      paintings kept (owner rejected a brighter regenerated set); golden warmth via animated light layers.
      Test recordings committed in public/aarti/audio/ (owner will replace with original recordings).
- [ ] E2. Owner review on phone; then decide go-live (remove the flag, add to nav/footer, sitemap).
- [ ] E3. Chant audio: our own recordings (priests) per deity → `chantSrc` in aarti.ts. No copyrighted recordings.

Backlog (revisit next build):
- Phase 2: "Bring the darshan home" AR (WebXR on Android, Quick Look/USDZ on iPhone).
- Phase 3: step-by-step home pooja guides (Satyanarayana, Varalakshmi, Diwali Lakshmi pooja) with item lists.
- Real "devotees with you now" counter (needs a tiny backend; never fake numbers).
- Installable app (PWA) + reminder notifications before aarti times; daily streak.
- More deities: Kashi evening aarti (Shiva), Hanuman Chalisa (Tue/Sat), Durga evening chanting (Navratri),
  Krishna, Tirupati evening (not Suprabhatam). Never imply official temple affiliation.
- Monetise later: real coconut / pooja bookings from the completion card (no ₹5 micro-payments).

## Queued for the next real site change (owner, 16 Dec 2026)
- [ ] Soft 404: missing pages (/products/<unknown>, /blog/<unknown>) render a "404" page but answer HTTP 200. Return a real 404 status (Next.js `notFound()` in the product and blog routes, check the not-found boundary). Google treats these as soft 404s. Do it together with the next pushed change, not on its own.
