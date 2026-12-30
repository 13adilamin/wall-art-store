# Wall Aura — Vercel shop (Supabase-backed)

Steel CNC wall art shop. 31 designs, PKR prices, cart, COD + bank transfer
checkout, delivery Rs 500, free above Rs 15,000.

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
  (17 photos need re-upload, 14 products have no photo). The shop shows a
  plain steel placeholder, never a fake product photo.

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
