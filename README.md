# Wall Aura — Vercel shop (Supabase-backed)

Steel CNC wall art shop. 31 designs, PKR prices, cart, COD + bank transfer
checkout, delivery Rs 500, free above Rs 15,000.

## Design (redesigned 30 Dec 2026 — Maishop-style home)

- Home, Maishop-style: thin announcement bar (COD / delivery), white
  sticky header with serif WALL AURA wordmark, pill search box (filters
  the shop grid) and cart, full-width photographic-style hero with dark
  overlay, centred serif headline in capitals ("Transforming Walls Into
  Art.") + one CTA "Shop Now", New Arrivals (4 newest designs), Top
  Selling (Best 5), "Browse by Collection" mosaic tiles (Islamic,
  Nature, Abstract, Anime & Gaming), all 31 designs with filter chips.
- No testimonials: Wall Aura has no real customer reviews yet, so none
  are invented. No discounts or star ratings: prices are the real
  from-prices only.
- Custom Design ("Something that exists nowhere else"), black newsletter
  banner, light-grey 5-column footer.
- All other pages follow the Figma SHOP.CO template (layout/style only):
  hash-routed views — Shop/Category page with a 295px filter sidebar
  (collection, price up to, finish swatches, size, sort, 12 per page,
  pagination; the sidebar is a filter drawer on mobile, matching the
  Figma 390px mobile Frames: detail/cart stack, filters become a drawer),
  Product Detail page (thumbnails, Choose Finish, Choose Size with real
  PKR prices, quantity stepper, Add to Cart, Product Details / Delivery
  & Returns / FAQs tabs, You Might Also Like), Cart page (line items with
  quantity steppers, Order Summary with subtotal / delivery / total), and
  a Checkout page in the same style (customer form, COD / Bank Transfer
  cards, order summary, confirmation with order ref). No Figma checkout
  frame exists — checkout was designed in the same style. No fake stars,
  discounts, old prices, reviews or brands anywhere.
- 35 products (31 + 4 new original nature designs, ids 32–35: Pinecone &
  Pine Branches, Mountain Lake Panorama, Stag Under the Moon, Owl on
  Blossom Branch). They are New Arrivals on the home page. Their photos
  live in `images/<slug>.webp` in this repo and in the Supabase
  `product-images` bucket; `products.json` points at the Supabase URLs.
  If a Supabase photo is missing, the card falls back to the steel
  placeholder instead of a broken image.
- Hero video: `hero-video.mp4` (11s, 1280x720, our own 4 new designs,
  slow zoom/fades) plays as the hero background — autoplay, muted, loop,
  playsinline, preload="metadata", dark overlay so the headline stays
  readable, `hero-poster.jpg` poster and a CSS-disc fallback if the video
  fails to load. The Wild Haven video is NOT used anywhere.
- Mobile-first: designed for 360–430px phones, 1-column cards on small
  phones / 2 on larger phones / 4 on desktop, min 44px tap targets,
  horizontally scrollable filters, full-screen product modal and cart
  drawer on mobile, sticky bottom Shop/Cart bar on mobile, hero uses
  100svh so the headline and CTA are never cropped. System fonts only
  (serif stack for headings, no font downloads), zero external requests
  except Supabase, images lazy-loaded.
- Layout/style inspiration only: no Maishop, Figma-template, Wild Haven
  or Canvona text, logos, photos, videos or code were copied. All copy,
  products and prices are Wall Aura's own.

## How it works

- `products.json` / `settings.json` are the catalogue copied from
  `workspace/wall-aura-supabase/seed.sql` (35 products, 1 settings row;
  ids 32–35 are in `workspace/wall-aura-photos/supabase-new-designs.sql`
  for the live Supabase table).
  `build.js` renders them into `index.html` at build time, so the shop
  opens fast and shows all 31 products even before Supabase is connected.
- At runtime, `app.js` tries Supabase first (if configured) and re-renders
  from live data. Orders and custom requests POST to Supabase when
  configured; otherwise they are saved on the customer's device and the
  customer is told to confirm by DM/WhatsApp.
- Photos: 17 of the original 31 products have real photos in Supabase
  (`product-images` bucket, `image_url` set); the other 14 show an
  elegant steel placeholder (initial + "CNC-cut steel"), never a fake
  product photo. The 4 new designs (32–35) have photos in the same bucket.
  The hero is our own video (see above), with a CSS-only steel disc
  motif as its fallback.

## Environment variables (Vercel > Project > Settings > Environment Variables)

```
NEXT_PUBLIC_SUPABASE_URL=https://vjdbirdrxrjbegqrjtaj.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key — Dashboard > Project Settings > API>
```

Only the anon/public key goes here. **Never** put the `service_role` key in
this repo, in Vercel, or in any client-side code — it bypasses all Row
Level Security.

## Build

```
node build.js   # generates index.html + config.js
```

Vercel runs the same command (`vercel.json`).
