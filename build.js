// Wall Aura — build script (no dependencies).
// Generates index.html from template.html + products.json + settings.json,
// and config.js from the Vercel env vars (anon key only — never service_role).
// Run: node build.js
const fs = require('fs');
const path = require('path');

const products = JSON.parse(fs.readFileSync(path.join(__dirname, 'products.json'), 'utf8'));
const settings = JSON.parse(fs.readFileSync(path.join(__dirname, 'settings.json'), 'utf8'));

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rs = (n) => 'Rs ' + Number(n).toLocaleString('en-US');
const fromPrice = (p) => Math.min(...p.sizes.map((s) => s.price));
const best5 = products.filter((p) => p.collections.includes('Best 5'));
const collections = ['Shop All', 'Best 5', 'Islamic Calligraphy', 'Nature & Landscape', 'Abstract & Modern', 'Anime, Gaming & Pop Culture', 'Motivational & Office', 'Personalised & House Signs'];

function photoHtml(p) {
  if (p.imageUrl) {
    // onerror: if a Supabase photo is not uploaded yet, fall back to the
    // honest steel placeholder instead of a broken image.
    return `<div class="photo"><img src="${esc(p.imageUrl)}" alt="${esc(p.title)}" loading="lazy" onerror="this.outerHTML='<span>${esc((p.motif || p.title).slice(0, 1).toUpperCase())}</span><small>CNC-cut steel</small>'"></div>`;
  }
  // No confident real photo exists for this product yet: an honest,
  // elegant steel placeholder on a light card — never a fake product photo.
  return `<div class="photo" aria-label="${esc(p.title)} — CNC-cut steel"><span>${esc((p.motif || p.title).slice(0, 1).toUpperCase())}</span><small>CNC-cut steel</small></div>`;
}

function card(p) {
  const sizes = p.sizes.map((s) => `${esc(s.label)} — ${rs(s.price)}`).join(' · ');
  const finishes = p.finishes.map(esc).join(', ');
  const badge = p.collections.includes('Best 5') ? '<span class="badge">★ Best 5</span>' : '';
  return `<article class="card" data-id="${p.id}" data-collections="${esc(p.collections.join('|'))}">
  ${photoHtml(p)}
  <div class="card-body">
    <h3>${esc(p.title)} ${badge}</h3>
    <p class="desc">${esc(p.description)}</p>
    <p class="price">from ${rs(fromPrice(p))}</p>
    <p class="meta">${esc(p.material)} · ${esc(p.thickness)} · ${p.leadTimeDays} days</p>
    <p class="sizes">${sizes}</p>
    <p class="finishes">Finishes: ${finishes}</p>
    <a class="btn view" href="#product-${esc(p.slug)}">View &amp; add to cart</a>
  </div>
</article>`;
}

// Cards: photo + name + price + a Buy Now button. The photo/name/price
// area links to the product page; Buy Now adds the default options
// (Medium, Black, qty 1) and goes straight to checkout (see app.js).
function homeCard(p) {
  return `<article class="card card-home" data-id="${p.id}" data-collections="${esc(p.collections.join('|'))}">
  <a class="card-main" href="#product-${esc(p.slug)}">
  ${photoHtml(p)}
  <div class="card-body">
    <h3>${esc(p.title)}</h3>
    <p class="price">from ${rs(fromPrice(p))}</p>
  </div>
  </a>
  <button class="btn buy-now-card" type="button" data-buy="${p.id}">Buy Now</button>
</article>`;
}

const tileCollections = [
  { name: 'Islamic Calligraphy', wide: true },
  { name: 'Nature & Landscape', wide: false },
  { name: 'Abstract & Modern', wide: false },
  { name: 'Anime, Gaming & Pop Culture', wide: true },
];
const tiles = tileCollections.map((t) => {
  const n = products.filter((p) => p.collections.includes(t.name)).length;
  return `<button class="tile${t.wide ? ' tile-wide' : ''}" type="button" data-explore="${esc(t.name)}"><strong>${esc(t.name)}</strong><span>${n} designs</span></button>`;
}).join('\n');

// New Arrivals: the 4 newest designs (highest ids).
const newArrivals = [35, 34, 33, 32]
  .map((id) => products.find((p) => p.id === id))
  .filter(Boolean);
const newGrid = newArrivals.map(homeCard).join('\n');

const grid = products.map(homeCard).join('\n');
const best5grid = best5.map(homeCard).join('\n');
const islamicGrid = products.filter((p) => p.collections.includes('Islamic Calligraphy')).map(homeCard).join('\n');
const natureGrid = products.filter((p) => p.collections.includes('Nature & Landscape')).slice(0, 4).map(homeCard).join('\n');
const best5grid2 = best5.map(homeCard).join('\n');
const chips = collections.map((c, i) => `<button class="chip${i === 0 ? ' on' : ''}" data-filter="${esc(c)}">${esc(c)}</button>`).join('\n');

let html = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
// Use replaceAll: several placeholders (notably __PRODUCT_COUNT__) occur
// more than once in template.html, and String.replace() only replaces the
// first occurrence, leaving a literal "__PRODUCT_COUNT__" in the live page.
html = html
  .replaceAll('__STORE_NAME__', esc(settings.storeName))
  .replaceAll('__ANNOUNCEMENT__', esc(settings.announcement))
  .replaceAll('__DELIVERY_FEE__', rs(settings.deliveryFee))
  .replaceAll('__FREE_ABOVE__', rs(settings.freeDeliveryAbove))
  .replaceAll('__PRODUCT_COUNT__', String(products.length))
  .replaceAll('__CHIPS__', chips)
  .replaceAll('__COLLECTION_TILES__', tiles)
  .replaceAll('__NEW_GRID__', newGrid)
  .replaceAll('__BEST5_GRID__', best5grid)
  .replaceAll('__ISLAMIC_GRID__', islamicGrid)
  .replaceAll('__NATURE_GRID__', natureGrid)
  .replaceAll('__BEST5_GRID2__', best5grid2)
  .replaceAll('__PRODUCT_GRID__', grid)
  .replaceAll('__EMBEDDED_DATA__', JSON.stringify({ products, settings }));
if (html.includes('__')) {
  const leftover = [...new Set(html.match(/__[A-Z0-9_]+__/g) || [])];
  if (leftover.length) throw new Error('Unreplaced placeholders in index.html: ' + leftover.join(', '));
}
fs.writeFileSync(path.join(__dirname, 'index.html'), html);

const cfg = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
};
fs.writeFileSync(
  path.join(__dirname, 'config.js'),
  'window.WALL_AURA_CONFIG = ' + JSON.stringify(cfg) + ';\n'
);
console.log(`Built index.html with ${products.length} products (Best 5: ${best5.length}), config supabaseUrl=${cfg.supabaseUrl ? 'set' : 'MISSING'}, anonKey=${cfg.supabaseAnonKey ? 'set' : 'MISSING'}`);
