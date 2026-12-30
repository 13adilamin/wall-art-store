# Wall Aura — Vercel shop (Supabase-backed)

Steel CNC wall art shop. 31 designs, PKR prices, cart, COD + bank transfer
checkout, delivery Rs 500, free above Rs 15,000.

## Design (redesigned 30 Dec 2026)

- Home, Wild Haven-style order: announcement bar, sticky nav, full-screen
  hero ("Transforming Walls Into Art." + one CTA), Living Room Statement
  Pieces feature, "Steel In Every Form" (4 USPs), collection tiles.
- Product showcase, Canvona-style: clean light band, large image-first
  cards, filter chips, Best 5 row first, then all 31 designs.
- Custom Design ("Something that exists nowhere else"), trust badges, footer.
- Mobile-first: designed for 360–430px phones, 1-column cards on small
  phones / 2 on larger phones / 3 on desktop, min 44px tap targets,
  horizontally scrollable filters, full-screen product modal and cart
  drawer on mobile, sticky bottom Shop/Cart bar on mobile, hero uses
  100svh so the headline and CTA are never cropped. System fonts only,
  zero external requests except Supabase, images lazy-loaded.
- Layout/style inspiration only: no Wild Haven or Canvona text, logos,
  photos, videos or code were copied. All copy, products and prices are
  Wall Aura's own.

## How it works

- `products.json` / `settings.json` are the catalogue copied from
  `workspace/wall-aura-supabase/seed.sql` (31 products, 1 settings row).
  `build.js` renders them into `index.html` at build time, so the shop
  opens fast and shows all 31 products even before Supabase is connected.
- At runtime, `app.js` tries Supabase first (if configured) and re-renders
  from live data. Orders and custom requests POST to Supabase when
  configured; otherwise they are saved on the customer's device and the
  customer is told to confirm by DM/WhatsApp.
- No product photos yet: all 31 `image_url` values are NULL in the seed
  (17 photos need re-upload, 14 products have no photo). The shop shows an
  elegant steel placeholder (initial + "CNC-cut steel"), never a fake
  product photo. The workspace photos were inspected on 30 Dec 2026 and
  none matched a product confidently: the 1–20 JPEGs are unlisted Islamic
  review designs, the three web-picks are a neon sign / framed poster /
  floral bulb image, and the Tree of Life wall shot is AI-generated — so
  none of them is used as a product photo or hero image. The hero visual
  is CSS-only (steel disc motif), not a photo.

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
