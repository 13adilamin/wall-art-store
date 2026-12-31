// Wall Aura shop — hash-routed pages in the Figma SHOP.CO template style.
// Home stays Maishop-style. Other pages (Shop/Category, Product Detail,
// Cart, Checkout) follow the Figma template layout, adapted to Wall Aura:
// no fake stars, discounts, old prices, reviews or brands.
// Orders / custom requests POST to Supabase when configured; otherwise
// they are saved on this device and the customer is told to confirm by DM.
(function () {
  const embedded = JSON.parse(document.getElementById('embedded-data').textContent);
  let products = embedded.products.filter((p) => p.active !== false);
  let settings = embedded.settings;
  let supabase = null;
  const cfg = window.WALL_AURA_CONFIG || {};
  if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
    supabase = { url: cfg.supabaseUrl.replace(/\/$/, ''), key: cfg.supabaseAnonKey };
  }
  const rs = (n) => 'Rs ' + Number(n).toLocaleString('en-US');
  // Reference numbers in the same format as the Supabase defaults
  // ('WA-' / 'CR-' + YYYYMMDD + '-' + 4 random digits). The shop
  // generates them client-side because anon cannot read the row back.
  const genRef = (prefix) => prefix + '-' + new Date().toISOString().slice(0, 10).replaceAll('-', '') + '-' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const slugify = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const fromPrice = (p) => Math.min(...p.sizes.map((s) => s.price));
  // Custom size: per-sq-ft rate for this product, else the Manager's
  // default rate, else 0 (no custom size offered for this product).
  const customRateFor = (p) => {
    const own = Number(p.customPricePerSqft) || 0;
    if (own > 0) return own;
    return Number(settings.defaultCustomRatePerSqft) || 0;
  };
  const SIZE_NAMES = ['Small', 'Medium', 'Large', 'XL'];
  // Exactly two finish variants — Black and Golden. The user has no
  // other colours. Black uses the product's own photo; Golden uses the
  // recolored variant picture shipped with the site (variants/<slug>-gold.webp,
  // WebP at 800px max so the deploy stays light).
  const VARIANTS = [
    { id: 'black', name: 'Black', colour: '#111111' },
    { id: 'gold', name: 'Golden', colour: '#B39A4A' },
  ];
  const variantUrl = (p, variant) => (!variant || variant === 'black') ? p.imageUrl : 'variants/' + p.slug + '-gold.webp';
  const variantName = (variant) => (VARIANTS.find((v) => v.id === variant) || VARIANTS[0]).name;
  // WhatsApp orders — the shop's number (user gave it 30 Dec 2026).
  // Floating button + detail/cart buttons open wa.me with a prefilled
  // order message; cards never get a WhatsApp button (whole-card click
  // must open the detail page).
  const WA_NUMBER = '923091707791';
  const WA_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
  const waLink = (msg) => 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg);
  // Mobile wallets — both on the same number, title Adil Amin (user gave
  // both 30 Dec 2026). Shown in checkout when picked; TID saved with the
  // order (see placeOrder — the DB needs wallet-payment-methods.sql first).
  const WALLET = {
    easypaisa: { label: 'Easypaisa', number: '03091707791', title: 'Adil Amin' },
    jazzcash: { label: 'JazzCash', number: '03091707791', title: 'Adil Amin' },
  };
  const PAY_LABELS = { cod: 'Cash on Delivery', bank_transfer: 'Bank Transfer', easypaisa: 'Easypaisa', jazzcash: 'JazzCash' };
  const ALL_COLLECTIONS = ['Shop All', 'Best 5', 'Islamic Calligraphy', 'Nature & Landscape', 'Abstract & Modern', 'Anime, Gaming & Pop Culture', 'Motivational & Office', 'Personalised & House Signs', 'Living Room Statement Pieces', 'Trees & Botanical', 'Terrace & Outdoor', 'Tall & Narrow — Entryway', 'Cabin & Mountain', 'Mediterranean', 'Islamic Articles', 'Logos', 'Personalised Name', 'Address Signs', 'Home Signs'];

  async function sb(path, opts) {
    const o = opts || {};
    const r = await fetch(supabase.url + '/rest/v1/' + path, {
      method: o.method || 'GET',
      body: o.body,
      headers: Object.assign(
        { apikey: supabase.key, Authorization: 'Bearer ' + supabase.key, 'Content-Type': 'application/json' },
        o.headers || {}
      ),
    });
    if (!r.ok) {
      const t = await r.text();
      throw new Error('Supabase ' + r.status + (t ? ': ' + t.slice(0, 300) : ''));
    }
    // return=minimal POSTs answer 201 with an empty body — no JSON to parse.
    const text = await r.text();
    return text ? JSON.parse(text) : null;
  }

  async function loadLive() {
    if (!supabase) return;
    try {
      const [ps, st] = await Promise.all([
        sb('products?select=*&active=eq.true&order=legacy_id'),
        sb('settings?id=eq.1&select=*'),
      ]);
      if (Array.isArray(ps) && ps.length) {
        // Keep the embedded photo when Supabase has none for a product
        // (the 14 previews are hosted with the site until their Supabase
        // image_url is set) — otherwise the card falls back to a letter.
        const embeddedById = Object.fromEntries(embedded.products.map((x) => [x.id, x]));
        products = ps.map((p) => ({
          id: p.legacy_id, title: p.title, slug: p.slug, description: p.description,
          category: p.category, collections: p.collections || [], material: p.material,
          thickness: p.thickness, finishes: p.finishes || [], sizes: p.sizes || [],
          customPricePerSqft: p.custom_price_per_sqft ?? null,
          leadTimeDays: p.lead_time_days, mounting: p.mounting, placement: p.placement_line,
          motif: p.motif, personalised: p.personalised, featured: p.featured,
          active: p.active, imageUrl: p.image_url || (embeddedById[p.legacy_id] && embeddedById[p.legacy_id].imageUrl) || null,
        }));
      }
      if (Array.isArray(st) && st.length) {
        settings = {
          storeName: st[0].store_name, announcement: st[0].announcement,
          announceSpeedSec: st[0].announce_speed_sec ?? 40,
          marqueeSpeedSec: st[0].marquee_speed_sec ?? 120,
          circlesSpeedSec: st[0].circles_speed_sec ?? 60,
          circlesScrollOn: st[0].circles_scroll_on ?? true,
          defaultCustomRatePerSqft: st[0].default_custom_rate_per_sqft ?? 0,
          deliveryFee: st[0].delivery_fee, freeDeliveryAbove: st[0].free_delivery_above,
          finishes: st[0].finishes, customNameSizes: st[0].custom_name_sizes,
        };
      }
      renderAll();
      $('#dataSource').textContent = 'Live data: Supabase — ' + products.length + ' designs.';
    } catch (e) {
      $('#dataSource').textContent = 'Catalogue: seed data — live Supabase could not be reached (' + e.message + '). Prices are the store prices.';
    }
  }


  // ---------- Home Page Editor (Manager homepage.json) ----------
  // The Manager's Home Page Editor publishes a layout to Supabase
  // Storage (wall-aura-media/homepage.json). When it exists, the home
  // sections follow it — order, show/hide, titles, and which products
  // in which order. When it is missing or invalid, the hardcoded home
  // below is used exactly as before, so the site never breaks.
  const HOMEPAGE_URL = 'https://vjdbirdrxrjbegqrjtaj.supabase.co/storage/v1/object/public/wall-aura-media/homepage.json';
  const CIRCLE_REPS = { 'Islamic Calligraphy': 1, 'Nature & Landscape': 6, 'Trees & Botanical': 7, 'Abstract & Modern': 3, 'Anime, Gaming & Pop Culture': 13, 'Motivational & Office': 5, 'Living Room Statement Pieces': 34, 'Cabin & Mountain': 36, 'Mediterranean': 46, 'Islamic Articles': 56, 'Logos': 84 };
  let homepageConfig = null;
  const dynamicSections = new Map();
  const normName = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const activeProducts = () => products.filter((p) => p.active !== false);
  const byIds = (ids) => (Array.isArray(ids) ? ids : []).map((id) => activeProducts().find((p) => p.id === Number(id))).filter(Boolean);
  const byCollection = (name) => activeProducts().filter((p) => (p.collections || []).some((c) => normName(c) === normName(name)));

  async function loadHomepage() {
    try {
      const r = await fetch(HOMEPAGE_URL + '?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const cfg = await r.json();
      if (!cfg || cfg.version !== 1 || !Array.isArray(cfg.sections) || !cfg.sections.length) return;
      homepageConfig = cfg;
      renderHomeGrids();
    } catch (e) { /* no homepage.json yet — keep the hardcoded home */ }
  }

  function renderCircles() {
    const nav = document.querySelector('.cat-circles');
    if (!nav || !homepageConfig || !Array.isArray(homepageConfig.circles)) return;
    const seen = new Set();
    let html = '';
    homepageConfig.circles.forEach((c) => {
      if (!c || !c.collection || c.visible === false) return;
      const key = normName(c.collection);
      if (seen.has(key)) return;
      seen.add(key);
      const name = c.collection;
      const repEntry = Object.entries(CIRCLE_REPS).find(([k]) => normName(k) === key);
      const rep = (repEntry && activeProducts().find((p) => p.id === repEntry[1])) || byCollection(name).find((p) => p.imageUrl) || byCollection(name)[0];
      const img = rep && rep.imageUrl ? `<img src="${esc(rep.imageUrl)}" alt="${esc(name)}" loading="lazy" draggable="false">` : '';
      html += `<a class="cat-circle" href="#collection-${slugify(name)}"><span class="cat-circle-photo">${img}</span><span class="cat-circle-name">${esc(name)}</span></a>
`;
    });
    nav.innerHTML = html;
    nav.style.display = html ? '' : 'none';
    // Re-double the set for auto-scroll: without this, replacing the
    // circles here destroys the doubled .circles-set structure the
    // driver needs, so the row bunches up (gap 0) and stops scrolling
    // (no set to measure). This runs whenever the circles are
    // re-rendered, including when homepage.json loads after boot.
    applyCirclesScroll();
  }

  // ---------- shared bits ----------
  function photoHtml(p, cls) {
    if (p.imageUrl) {
      return `<div class="photo ${cls || ''}"><img src="${esc(p.imageUrl)}" alt="${esc(p.title)}" loading="lazy" draggable="false" onerror="this.outerHTML='<span>${esc((p.motif || p.title).slice(0, 1).toUpperCase())}</span><small>CNC-cut steel</small>'"></div>`;
    }
    return `<div class="photo ${cls || ''}" aria-label="${esc(p.title)} — CNC-cut steel"><span>${esc((p.motif || p.title).slice(0, 1).toUpperCase())}</span><small>CNC-cut steel</small></div>`;
  }
  // Detail-page photo for a variant. Black is the product's own photo;
  // Golden is the recolored variant picture. If a Golden picture is
  // missing it falls back to the Black photo (and the Golden option is
  // disabled by wireDetail) — never a broken image.
  function variantPhotoHtml(p, variant, cls) {
    const src = variantUrl(p, variant);
    if (!src) return photoHtml(p, cls);
    if (variant !== 'black' && p.imageUrl) {
      return `<div class="photo ${cls || ''}"><img src="${esc(src)}" alt="${esc(p.title)} — ${esc(variantName(variant))}" loading="eager" fetchpriority="high" draggable="false" onerror="this.onerror=null;this.src='${esc(p.imageUrl)}'"></div>`;
    }
    return photoHtml(p, cls);
  }
  // (The variant thumbnails beside the picture were removed — the
  // picture is full-width now; variants switch via Choose Finish.)
  // One card rule everywhere (home, shop, "You Might Also Like", search):
  // photo + name + price only, and the whole card is one link to the
  // product page — description, sizes, finishes and buttons live there.
  function card(p) { return homeCard(p); }
  // Home cards: photo + name + price only; the whole card is one link
  // to the product page (details live there, not on the card).
  function homeCard(p) {
    return `<article class="card card-home" data-id="${p.id}" data-collections="${esc(p.collections.join('|'))}">
    <a class="card-main" href="#product-${esc(p.slug)}">
      ${photoHtml(p)}
      <div class="card-body"><h3>${esc(p.title)}</h3>
      <p class="price">from ${rs(fromPrice(p))}</p></div>
    </a>
    <button class="btn buy-now-card" type="button" data-buy="${p.id}">Buy Now</button></article>`;
  }
  // Card Buy Now: default options (Medium size, Black finish, qty 1)
  // straight to checkout — no size/finish was picked on the card.
  function buyNowCard(id) {
    const p = products.find((x) => x.id === Number(id));
    if (!p) return;
    const size = p.sizes[1] || p.sizes[Math.floor(p.sizes.length / 2)] || p.sizes[0];
    if (!size) return;
    addToCart(p, size, 'Black', 1);
    location.hash = '#checkout';
  }
  // Auto-scrolling designs row: the same home cards, twice in a row —
  // the second set (aria-hidden) makes the JS scroll loop seamless.
  // Card clicks and Buy Now are handled by the delegated body handler,
  // exactly like every other card on the site.
  let marqueeSetW = 0;
  function measureMarquee() {
    const track = document.getElementById('marqueeTrack');
    const set = track && track.querySelector('.marquee-set');
    marqueeSetW = set ? set.offsetWidth : 0;
  }
  function renderMarquee() {
    const track = $('#marqueeTrack');
    if (!track) return;
    const set = activeProducts().map(homeCard).join('');
    track.innerHTML = '<div class="marquee-set">' + set + '</div><div class="marquee-set" aria-hidden="true">' + set + '</div>';
    measureMarquee();
  }
  // Circle categories row: auto-scrolls infinitely like the designs
  // row when circlesScrollOn is true (Manager). Off = today's row:
  // swipe by hand on mobile, wrapped and centred on desktop. The
  // set is doubled inside a .circles-track (second set aria-hidden)
  // so the transform loop wraps seamlessly; re-applying rebuilds
  // from the first set only, so toggling on/off never duplicates
  // the circles.
  let circlesSetW = 0;
  function measureCircles() {
    const nav = document.querySelector('.cat-circles');
    const set = nav && nav.querySelector('.circles-set');
    circlesSetW = set ? set.offsetWidth : 0;
  }
  function applyCirclesScroll() {
    const nav = document.querySelector('.cat-circles');
    if (!nav) return;
    const firstSet = nav.querySelector('.circles-set');
    const items = firstSet ? Array.from(firstSet.children) : Array.from(nav.querySelectorAll('.cat-circle'));
    if (!items.length) return;
    const setHtml = items.map((el) => el.outerHTML).join('');
    const on = settings.circlesScrollOn !== false;
    nav.classList.toggle('autoscroll', on);
    nav.classList.toggle('no-autoscroll', !on);
    nav.innerHTML = on
      ? '<div class="circles-track"><div class="circles-set">' + setHtml + '</div><div class="circles-set" aria-hidden="true">' + setHtml + '</div></div>'
      : setHtml;
    measureCircles();
  }
  function renderHomeGrids() {
    const set = (sel, list) => { const el = $(sel); if (el) el.innerHTML = list.map(homeCard).join(''); };
    const active = activeProducts();

    // No homepage.json yet (or it failed to load): the hardcoded home,
    // exactly as before — but only active products, so an OFF product
    // never shows, even when the live catalogue falls back to seed data.
    if (!homepageConfig) {
      const best5 = active.filter((p) => p.collections.includes('Best 5'));
      const islamic = active.filter((p) => p.collections.includes('Islamic Calligraphy'));
      const nature = active.filter((p) => p.collections.includes('Nature & Landscape'));
      const newIds = [35, 34, 33, 32];
      set('#islamicGrid', islamic);
      set('#best5Grid', best5);
      set('#natureGrid', nature.slice(0, 4));
      set('#best5Grid2', best5);
      const ng = $('#newGrid');
      if (ng) ng.innerHTML = newIds.map((id) => active.find((p) => p.id === id)).filter(Boolean).map(homeCard).join('');
      set('#productGrid', active);
      renderMarquee();
      applyHomeFilter(document.querySelector('.chip.on')?.dataset.filter || 'Shop All');
      applyHomeSearch();
      return;
    }

    // Homepage.json layout from the Manager: sections in its order.
    renderCircles();
    const home = document.getElementById('view-home');
    const anchor = document.getElementById('custom');
    const ordered = [];
    const usedKeys = new Set();

    const resolveList = (sec) => {
      let list = [];
      if (Array.isArray(sec.productIds) && sec.productIds.length) list = byIds(sec.productIds);
      else if (sec.type === 'collection' && sec.collection) list = byCollection(sec.collection);
      else if (sec.type === 'best5') list = active.filter((p) => p.collections.includes('Best 5') || p.featured);
      else if (sec.type === 'new') list = [...active].sort((a, b) => b.id - a.id).slice(0, 4);
      else if (sec.type === 'marquee' || sec.type === 'all') list = active;
      else if (sec.type === 'custom') list = byIds(sec.productIds);
      if (typeof sec.limit === 'number' && sec.limit >= 0) list = list.slice(0, sec.limit);
      return list;
    };

    // Map a Manager section onto a home section: first by its title
    // (the Manager titles are the home titles), then by type.
    const known = [
      { match: (sec) => sec.type === 'marquee', section: '#marquee-section', grid: null },
      { match: (sec) => normName(sec.title) === normName('Islamic Calligraphy') || (sec.type === 'collection' && normName(sec.collection) === normName('Islamic Calligraphy')), section: '#islamic', grid: '#islamicGrid' },
      { match: (sec) => normName(sec.title) === normName('Top Selling'), section: '#bestsellers', grid: '#best5Grid' },
      { match: (sec) => normName(sec.title) === normName('Nature & Landscape') || (sec.type === 'collection' && normName(sec.collection) === normName('Nature & Landscape')), section: '#nature', grid: '#natureGrid' },
      { match: (sec) => normName(sec.title) === normName('Best 5'), section: '#best5', grid: '#best5Grid2' },
      { match: (sec) => normName(sec.title) === normName('New Arrivals'), section: '#new', grid: '#newGrid' },
      { match: (sec) => sec.type === 'browse', section: '#collections', grid: null },
      { match: (sec) => sec.type === 'all', section: '#all-designs', grid: '#productGrid' },
    ];

    const dynamicFor = (sec) => {
      const key = String(sec.id || sec.title || sec.type);
      usedKeys.add(key);
      let el = dynamicSections.get(key);
      if (!el) {
        el = document.createElement('section');
        el.className = 'section wrap';
        el.innerHTML = `<h2 class="section-title"></h2><p class="sec-note"></p><div class="grid grid-4"></div><p class="center"><a class="btn outline" href="#shop">View All</a></p>`;
        dynamicSections.set(key, el);
      }
      return el;
    };

    homepageConfig.sections.forEach((sec) => {
      if (!sec || typeof sec !== 'object') return;
      let knownEntry = null;
      try { knownEntry = known.find((k) => k.match(sec)) || null; } catch (e) { knownEntry = null; }
      let sectionEl = knownEntry ? document.querySelector(knownEntry.section) : null;
      let gridEl = null;
      if (!sectionEl) {
        sectionEl = dynamicFor(sec);
        gridEl = sectionEl.querySelector('.grid');
        const link = sectionEl.querySelector('.center a');
        if (link) link.href = sec.collection ? '#collection-' + slugify(sec.collection) : '#shop';
      } else if (knownEntry.grid) {
        gridEl = document.querySelector(knownEntry.grid);
      }
      if (!sectionEl) return;
      sectionEl.hidden = sec.visible === false;
      const h2 = sectionEl.querySelector('h2.section-title, h2');
      if (h2 && sec.title) h2.textContent = sec.title;
      if (sec.type === 'all' && h2 && sec.title) h2.textContent = sec.title + ' — ' + active.length;
      const note = sectionEl.querySelector('p.sec-note');
      if (note && sec.subtitle) note.textContent = sec.subtitle;
      if (sec.type === 'marquee') renderMarquee();
      else if (sec.type !== 'browse' && gridEl) gridEl.innerHTML = resolveList(sec).map(homeCard).join('');
      if (home && anchor) home.insertBefore(sectionEl, anchor);
      else if (home) home.appendChild(sectionEl);
      ordered.push(sectionEl);
    });

    // Sections the layout does not list stay hidden; stale custom
    // sections from an older layout are removed.
    ['#marquee-section', '#islamic', '#bestsellers', '#nature', '#best5', '#new', '#collections', '#all-designs'].forEach((sel) => {
      const el = document.querySelector(sel);
      if (el && !ordered.includes(el)) el.hidden = true;
    });
    [...dynamicSections.entries()].forEach(([key, el]) => {
      if (!usedKeys.has(key)) { el.remove(); dynamicSections.delete(key); }
    });

    applyHomeFilter(document.querySelector('.chip.on')?.dataset.filter || 'Shop All');
    applyHomeSearch();
  }

  function applyHomeFilter(name) {
    document.querySelectorAll('#productGrid .card').forEach((el) => {
      const cols = (el.dataset.collections || '').split('|');
      el.style.display = (name === 'Shop All' || cols.includes(name)) ? '' : 'none';
    });
  }
  function applyHomeSearch() {
    const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    if (!q) return;
    document.querySelectorAll('#productGrid .card').forEach((el) => {
      const title = (el.querySelector('h3')?.textContent || '').toLowerCase();
      if (!title.includes(q)) el.style.display = 'none';
    });
  }

  // ---------- cart ----------
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('wall-aura-cart') || '[]'); } catch (e) { cart = []; }
  const saveCart = () => localStorage.setItem('wall-aura-cart', JSON.stringify(cart));
  const cartCount = () => cart.reduce((a, l) => a + l.qty, 0);
  const cartSubtotal = () => cart.reduce((a, l) => a + l.unitPrice * l.qty, 0);
  const deliveryFeeFor = (sub) => (sub >= settings.freeDeliveryAbove || sub === 0 ? 0 : settings.deliveryFee);
  function addToCart(p, size, finish, qty) {
    const ex = cart.find((l) => l.productId === p.id && l.size === size.label && l.finish === finish);
    if (ex) ex.qty += qty; else cart.push({ productId: p.id, title: p.title, slug: p.slug, size: size.label, finish, unitPrice: size.price, qty });
    saveCart(); renderCart();
  }
  function renderCart() {
    $('#cartCount').textContent = cartCount();
    const c2 = $('#cartCount2'); if (c2) c2.textContent = cartCount();
    const box = $('#cartItems');
    if (!box) return;
    if (!cart.length) { box.innerHTML = '<p>Your cart is empty.</p>'; $('#cartTotals').textContent = ''; return; }
    box.innerHTML = cart.map((l, i) => `<div class="cart-line"><span>${esc(l.title)} — ${esc(l.size)} · ${esc(l.finish)} × ${l.qty}</span><span>${rs(l.unitPrice * l.qty)} <button data-rm="${i}" type="button">×</button></span></div>`).join('');
    const sub = cartSubtotal();
    const fee = deliveryFeeFor(sub);
    $('#cartTotals').textContent = `Subtotal ${rs(sub)} · Delivery ${fee === 0 ? 'FREE' : rs(fee)} · Total ${rs(sub + fee)}`;
  }

  // ---------- shop / category view ----------
  const PER_PAGE = 12;
  // No finish filter: every product is available in the same two
  // variants (Black / Golden), so there is nothing to filter by.
  const shopState = { collection: 'Shop All', sizes: new Set(), priceMax: 40000, sort: 'popular', page: 1, q: '' };
  function sizeIndexOf(p, sizeLabel) { return p.sizes.findIndex((s) => s.label === sizeLabel); }
  function filteredProducts() {
    let list = products.filter((p) => {
      if (shopState.collection !== 'Shop All' && !p.collections.includes(shopState.collection)) return false;
      if (shopState.sizes.size && ![...shopState.sizes].some((name) => {
        const idx = SIZE_NAMES.indexOf(name);
        return idx >= 0 && idx < p.sizes.length;
      })) return false;
      if (fromPrice(p) > shopState.priceMax) return false;
      if (shopState.q && !p.title.toLowerCase().includes(shopState.q)) return false;
      return true;
    });
    if (shopState.sort === 'price-asc') list = [...list].sort((a, b) => fromPrice(a) - fromPrice(b));
    else if (shopState.sort === 'price-desc') list = [...list].sort((a, b) => fromPrice(b) - fromPrice(a));
    else if (shopState.sort === 'name') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    else if (shopState.sort === 'newest') list = [...list].sort((a, b) => b.id - a.id);
    else list = [...list].sort((a, b) => (b.collections.includes('Best 5') - a.collections.includes('Best 5')) || (a.id - b.id));
    return list;
  }
  // Side panel categories — every collection on its own line, one
  // link per row, with its design count. Re-rendered with the live
  // catalogue, so counts stay right after Supabase loads.
  function renderSidePanel() {
    const nav = $('#sidePanelNav');
    if (!nav) return;
    nav.innerHTML = ALL_COLLECTIONS.map((c) => {
      const n = c === 'Shop All' ? products.length
        : c === 'Best 5' ? products.filter((p) => (p.collections || []).includes('Best 5')).length
        : products.filter((p) => (p.collections || []).includes(c)).length;
      const href = c === 'Shop All' ? '#shop' : '#collection-' + slugify(c);
      return `<a class="side-panel-link${shopState.collection === c ? ' on' : ''}" href="${href}"><span>${esc(c)}</span><span class="side-panel-count">${n}</span></a>`;
    }).join('');
  }
  function renderShopFilters() {
    $('#filterCollections').innerHTML = ALL_COLLECTIONS.map((c) =>
      `<button class="filter-item${shopState.collection === c ? ' on' : ''}" type="button" data-collection="${esc(c)}">${esc(c)}</button>`).join('');
    $('#filterSizes').innerHTML = SIZE_NAMES.map((s) =>
      `<button class="pill${shopState.sizes.has(s) ? ' on' : ''}" type="button" data-size="${esc(s)}">${esc(s)}</button>`).join('');
    $('#priceMax').value = shopState.priceMax;
    $('#priceMaxLabel').textContent = rs(shopState.priceMax);
    const minP = Math.min(...products.map(fromPrice));
    $('#priceRangeNote').textContent = 'Prices from ' + rs(minP) + ' — showing designs from ' + rs(minP) + ' up to your limit.';
  }
  function renderShop() {
    renderShopFilters();
    renderSidePanel();
    const list = filteredProducts();
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    if (shopState.page > pages) shopState.page = pages;
    const start = (shopState.page - 1) * PER_PAGE;
    const pageItems = list.slice(start, start + PER_PAGE);
    $('#shopTitle').textContent = shopState.collection === 'Shop All' ? 'Shop' : shopState.collection;
    $('#shopCrumb').textContent = shopState.collection;
    $('#shopCount').textContent = list.length
      ? `Showing ${start + 1}–${start + pageItems.length} of ${list.length} products`
      : 'Showing 0 of 0 products';
    $('#shopGrid').innerHTML = pageItems.map(card).join('');
    $('#shopEmpty').hidden = list.length > 0;
    let pg = '';
    if (pages > 1) {
      pg += `<button class="page-btn" type="button" data-page="${shopState.page - 1}" ${shopState.page === 1 ? 'disabled' : ''}>‹ Prev</button>`;
      for (let i = 1; i <= pages; i++) pg += `<button class="page-btn${i === shopState.page ? ' on' : ''}" type="button" data-page="${i}">${i}</button>`;
      pg += `<button class="page-btn" type="button" data-page="${shopState.page + 1}" ${shopState.page === pages ? 'disabled' : ''}>Next ›</button>`;
    }
    $('#pagination').innerHTML = pg;
  }

  // ---------- product detail view ----------
  let detailSel = null; // {p, size, finish, qty, thumb}
  // Rolling price on the product detail page: when the size (or a custom
  // size) changes, the digits roll up/down to the new value over ~450ms
  // instead of swapping instantly. The "Rs " prefix and thousand commas
  // stay as rs() formats them — only the digits roll, through real
  // intermediate prices. Respects prefers-reduced-motion: with reduced
  // motion on, the price changes instantly with no animation.
  let displayedPrice = 0;
  let priceRaf = 0;
  function rollPrice(to) {
    const el = document.getElementById('detailPrice');
    if (!el) return;
    const from = displayedPrice;
    displayedPrice = to;
    if (from === to || !from) { el.textContent = rs(to); return; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = rs(to); return; }
    cancelAnimationFrame(priceRaf);
    const start = performance.now(), dur = 450;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = rs(Math.round(from + (to - from) * eased));
      if (t < 1) priceRaf = requestAnimationFrame(tick);
    };
    priceRaf = requestAnimationFrame(tick);
  }
  function renderDetail(slug) {
    const p = products.find((x) => x.slug === slug);
    const body = $('#detailBody');
    if (!p) {
      body.innerHTML = `<nav class="crumbs"><a href="#home">Home</a> <span>/</span> <span>Product not found</span></nav><p class="sec-note">That design is not listed. <a href="#shop">Browse all designs</a>.</p>`;
      return;
    }
    detailSel = { p, size: p.sizes[Math.floor(p.sizes.length / 2)] || p.sizes[0], variant: 'black', qty: 1 };
    displayedPrice = detailSel.size.price; // first paint shows it instantly; rolls only on later changes
    const primary = p.collections.find((c) => c !== 'Shop All' && c !== 'Best 5') || 'Shop All';
    // Custom size (Manager rate, Rs per sq ft): the customer types any
    // width × height in inches or feet — whichever suits them — and
    // the price is calculated live from the area.
    const customRate = customRateFor(p);
    const customGroupHtml = customRate > 0 ? `
        <div class="opt-group"><h3>Custom Size</h3>
        <p class="tiny">Any size you want — ${rs(customRate)} per sq ft, price calculated as you type.</p>
        <div class="pill-row" id="customUnits">
          <button class="pill on" type="button" data-unit="in">Inches</button>
          <button class="pill" type="button" data-unit="ft">Feet</button>
        </div>
        <div class="custom-size-row">
          <label><span id="customWLabel">Width (inches)</span><input id="customW" type="number" min="6" max="120" step="0.5" inputmode="decimal" placeholder="36"></label>
          <span class="custom-x">×</span>
          <label><span id="customHLabel">Height (inches)</span><input id="customH" type="number" min="6" max="120" step="0.5" inputmode="decimal" placeholder="24"></label>
        </div>
        <p class="tiny" id="customPriceLine">Enter width and height (6–120 inches, or 0.5–10 feet).</p>
        <button class="pill custom-apply" type="button" id="customApply" disabled>Use this size</button>
        </div>` : '';
    const faqSizeAnswer = customRate > 0
      ? 'Yes — type any width × height in inches or feet under Custom Size above, and the price is calculated per sq ft.'
      : 'Yes — pick the closest size above, or send a custom request with the size you need.';
    // "You Might Also Like": only products from this product's own
    // category — never padded with other categories.
    const also = products.filter((x) => x.id !== p.id && x.category === p.category);
    body.innerHTML = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a> <span>/</span> <a href="#shop">Shop</a> <span>/</span> <a href="#collection-${slugify(primary)}">${esc(primary)}</a> <span>/</span> <span>${esc(p.title)}</span></nav>
    <div class="buy-box">
      <div class="buy-media">
        <div class="main-photo" id="detailMain">${variantPhotoHtml(p, 'black', 'main')}</div>
        <p class="tiny zoom-hint">Tap the picture to see it full-screen</p>
      </div>
      <div class="buy-info">
        <h1 class="detail-title">${esc(p.title.toUpperCase())}</h1>
        <p class="price detail-price" id="detailPrice">${rs(detailSel.size.price)}</p>
        <p class="desc">${esc(p.description)}</p>
        <p class="meta">${esc(p.material)} · ${esc(p.thickness)} · ${p.leadTimeDays} days to make · ${esc(p.placement || '')}</p>
        <div class="opt-group"><h3>Choose Finish</h3><div class="pill-row" id="detailFinishes">
          ${VARIANTS.map((v) => `<button class="pill finish-pill${v.id === 'black' ? ' on' : ''}" type="button" data-variant="${v.id}"><span class="dot" style="background:${v.colour}"></span>${esc(v.name)}</button>`).join('')}
        </div><p class="tiny" id="variantNote"></p></div>
        <div class="opt-group"><h3>Choose Size</h3><div class="pill-row" id="detailSizes">
          ${p.sizes.map((s) => `<button class="pill size-pill${s.label === detailSel.size.label ? ' on' : ''}" type="button" data-size="${esc(s.label)}">${esc(s.label)} — ${rs(s.price)}</button>`).join('')}
        </div></div>
        ${customGroupHtml}
        <div class="buy-actions">
          <div class="buy-row">
            <div class="qty" role="group" aria-label="Quantity">
              <button type="button" id="qtyMinus" aria-label="Decrease quantity">−</button><span id="qtyVal">1</span><button type="button" id="qtyPlus" aria-label="Increase quantity">+</button>
            </div>
            <button class="btn buy-btn" type="button" id="detailAdd">Add to Cart</button>
          </div>
          <button class="btn buy-now" type="button" id="detailBuyNow">Buy Now</button>
          <button class="btn wa-btn" type="button" id="detailWa">${WA_SVG} Order on WhatsApp</button>
        </div>
        <p class="tiny">Made to order in Pakistan · Cash on Delivery · Delivery ${rs(settings.deliveryFee)}, free above ${rs(settings.freeDeliveryAbove)}</p>
      </div>
    </div>
    <div class="tabs" role="tablist">
      <button class="tab on" type="button" data-tab="details" role="tab">Product Details</button>
      <button class="tab" type="button" data-tab="delivery" role="tab">Delivery &amp; Returns</button>
      <button class="tab" type="button" data-tab="faq" role="tab">FAQs</button>
    </div>
    <div class="tab-panel" id="tab-details">
      <p><strong>Material:</strong> ${esc(p.material)} · <strong>Thickness:</strong> ${esc(p.thickness)}</p>
      <p><strong>Mounting:</strong> ${esc(p.mounting || 'Hardware included.')}</p>
      <p><strong>Where it works:</strong> ${esc(p.placement || '')}</p>
      <p><strong>Lead time:</strong> ${p.leadTimeDays} days — every piece is cut to order, never from a shelf.</p>
      <p><strong>Finishes:</strong> Black, Golden — same price in both finishes.</p>
    </div>
    <div class="tab-panel" id="tab-delivery" hidden>
      <p><strong>Delivery:</strong> ${rs(settings.deliveryFee)} across Pakistan, free above ${rs(settings.freeDeliveryAbove)}. Your piece is made to order in ${p.leadTimeDays} days, then dispatched.</p>
      <p><strong>Payment:</strong> Cash on Delivery, bank transfer, Easypaisa or JazzCash (03091707791 — Adil Amin).</p>
      <p><strong>Returns:</strong> every piece is made to order for you, so please check the size and finish before ordering. If a piece arrives damaged, tell Wall Aura with photos and it will be remade.</p>
    </div>
    <div class="tab-panel" id="tab-faq" hidden>
      <p><strong>Can I get a different size?</strong> ${faqSizeAnswer}</p>
      <p><strong>Do you share a proof first?</strong> For custom and personalised pieces, yes — production starts only after you approve the proof.</p>
      <p><strong>How does it hang?</strong> ${esc(p.mounting || 'Hardware included.')}</p>
      <p><strong>No reviews yet.</strong> Wall Aura has no customer reviews for this piece yet.</p>
    </div>
    <section class="section"><h2 class="section-title">You Might Also Like</h2><div class="grid grid-4">${also.slice(0, 4).map(card).join('')}</div></section>`;
    wireDetail();
  }
  function photoThumb(p) {
    if (p.imageUrl) return `<img src="${esc(p.imageUrl)}" alt="${esc(p.title)}" draggable="false">`;
    return `<span>${esc((p.motif || p.title).slice(0, 1).toUpperCase())}</span>`;
  }
  function wireDetail() {
    const p = detailSel.p;
    // Tap the big picture to zoom: full-screen lightbox of the finish
    // currently shown. Tap anywhere, the × button, or Esc to close.
    const openZoom = () => {
      const img = document.querySelector('#detailMain img');
      if (!img || !img.getAttribute('src')) return;
      const box = document.createElement('div');
      box.className = 'lightbox';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', p.title + ' — full picture');
      box.innerHTML = `<button class="lightbox-close" type="button" aria-label="Close">×</button><img src="${esc(img.getAttribute('src'))}" alt="${esc(p.title)}" draggable="false">`;
      const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
      const onKey = (e) => { if (e.key === 'Escape') close(); };
      box.addEventListener('click', close);
      document.addEventListener('keydown', onKey);
      document.body.appendChild(box);
    };
    document.getElementById('detailMain').addEventListener('click', openZoom);
    const setVariant = (v) => {
      detailSel.variant = v;
      document.querySelectorAll('#detailFinishes .finish-pill').forEach((x) => x.classList.toggle('on', x.dataset.variant === v));
      $('#detailMain').innerHTML = variantPhotoHtml(p, v, 'main');
    };
    document.querySelectorAll('#detailFinishes .finish-pill').forEach((b) => b.addEventListener('click', () => setVariant(b.dataset.variant)));
    // If this design has no Golden picture yet, disable that option
    // honestly instead of showing the Black photo as Golden.
    const goldCheck = new Image();
    goldCheck.onerror = () => {
      document.querySelectorAll('#detailFinishes [data-variant="gold"]').forEach((b) => { b.disabled = true; b.classList.add('unavailable'); });
      const note = $('#variantNote');
      if (note) note.textContent = 'Golden picture coming soon for this design — Black is available now.';
    };
    goldCheck.src = variantUrl(p, 'gold');
    document.querySelectorAll('#detailSizes .size-pill').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('#detailSizes .size-pill').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      detailSel.size = p.sizes.find((s) => s.label === b.dataset.size) || p.sizes[0];
      rollPrice(detailSel.size.price);
    }));
    // Custom size: inches or feet, whichever the customer prefers.
    // Price = area in sq ft × the Manager's per-sq-ft rate, live as
    // they type. Switching units converts what they already typed.
    const customRate = customRateFor(p);
    const cw = document.getElementById('customW'), ch = document.getElementById('customH'),
      cp = document.getElementById('customPriceLine'), ca = document.getElementById('customApply'),
      cu = document.getElementById('customUnits');
    if (cw && ch && cp && ca) {
      let customUnit = 'in';
      const refreshCustom = () => {
        const w = parseFloat(cw.value), h = parseFloat(ch.value);
        const wIn = customUnit === 'ft' ? w * 12 : w, hIn = customUnit === 'ft' ? h * 12 : h;
        const ok = wIn >= 6 && wIn <= 120 && hIn >= 6 && hIn <= 120;
        if (!ok) {
          cp.textContent = customUnit === 'ft' ? 'Enter width and height (0.5–10 feet).' : 'Enter width and height (6–120 inches).';
          ca.disabled = true; ca.textContent = 'Use this size'; return;
        }
        const sqft = (wIn * hIn / 144);
        const price = Math.round(sqft * customRate);
        const shown = customUnit === 'ft' ? (w + ' ft × ' + h + ' ft') : (w + '″ × ' + h + '″');
        cp.textContent = shown + ' = ' + sqft.toFixed(2) + ' sq ft × ' + rs(customRate) + ' = ' + rs(price);
        ca.disabled = false;
        ca.textContent = 'Use this size — ' + rs(price);
        ca.dataset.price = price;
        ca.dataset.label = 'Custom ' + shown;
      };
      const setUnit = (u) => {
        if (u === customUnit) return;
        customUnit = u;
        document.querySelectorAll('#customUnits .pill').forEach((x) => x.classList.toggle('on', x.dataset.unit === u));
        document.getElementById('customWLabel').textContent = u === 'ft' ? 'Width (feet)' : 'Width (inches)';
        document.getElementById('customHLabel').textContent = u === 'ft' ? 'Height (feet)' : 'Height (inches)';
        const convert = (el) => { const v = parseFloat(el.value); if (v) el.value = u === 'ft' ? Math.round(v / 12 * 100) / 100 : Math.round(v * 12 * 100) / 100; };
        convert(cw); convert(ch);
        cw.min = u === 'ft' ? 0.5 : 6; cw.max = u === 'ft' ? 10 : 120; cw.step = u === 'ft' ? 0.25 : 0.5; cw.placeholder = u === 'ft' ? '3' : '36';
        ch.min = cw.min; ch.max = cw.max; ch.step = cw.step; ch.placeholder = u === 'ft' ? '2' : '24';
        refreshCustom();
      };
      if (cu) cu.querySelectorAll('.pill').forEach((b) => b.addEventListener('click', () => setUnit(b.dataset.unit)));
      cw.addEventListener('input', refreshCustom);
      ch.addEventListener('input', refreshCustom);
      ca.addEventListener('click', () => {
        const price = Number(ca.dataset.price) || 0;
        if (!price) return;
        detailSel.size = { label: ca.dataset.label, price };
        document.querySelectorAll('#detailSizes .size-pill').forEach((x) => x.classList.remove('on'));
        rollPrice(price);
      });
    }
    $('#qtyMinus').addEventListener('click', () => { detailSel.qty = Math.max(1, detailSel.qty - 1); $('#qtyVal').textContent = detailSel.qty; });
    $('#qtyPlus').addEventListener('click', () => { detailSel.qty = Math.min(9, detailSel.qty + 1); $('#qtyVal').textContent = detailSel.qty; });
    $('#detailAdd').addEventListener('click', () => {
      addToCart(p, detailSel.size, variantName(detailSel.variant), detailSel.qty);
      location.hash = '#cart';
    });
    // Buy Now: same item, straight to checkout — no cart page in between.
    $('#detailBuyNow').addEventListener('click', () => {
      addToCart(p, detailSel.size, variantName(detailSel.variant), detailSel.qty);
      location.hash = '#checkout';
    });
    // Order on WhatsApp: prefilled message with this product, the size
    // and finish picked here, qty and total — opens wa.me in a new tab.
    $('#detailWa').addEventListener('click', () => {
      const fee = deliveryFeeFor(detailSel.size.price * detailSel.qty);
      const msg = [
        'Assalam-o-Alaikum Wall Aura!',
        'I want to order:',
        detailSel.p.title + ' — ' + detailSel.size.label + ', ' + variantName(detailSel.variant) + ' finish',
        'Qty: ' + detailSel.qty + ' — ' + rs(detailSel.size.price * detailSel.qty),
        'Delivery: ' + (fee === 0 ? 'FREE' : rs(fee)),
        'Total: ' + rs(detailSel.size.price * detailSel.qty + fee),
        'Please confirm my order. Thank you!',
      ].join('\n');
      window.open(waLink(msg), '_blank');
    });
    document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      ['details', 'delivery', 'faq'].forEach((t) => { $('#tab-' + t).hidden = t !== b.dataset.tab; });
    }));
  }

  // ---------- cart page ----------
  function summaryHtml(sub, fee) {
    return `<div class="summary">
      <h2>Order Summary</h2>
      <p><span>Subtotal</span><strong>${rs(sub)}</strong></p>
      <p><span>Delivery Fee</span><strong>${fee === 0 ? 'FREE' : rs(fee)}</strong></p>
      <hr>
      <p class="total"><span>Total</span><strong>${rs(sub + fee)}</strong></p>
      <p class="tiny">Cash on Delivery · Bank Transfer · Easypaisa · JazzCash · Delivery ${rs(settings.deliveryFee)}, free above ${rs(settings.freeDeliveryAbove)}</p>
    </div>`;
  }
  function renderCartPage() {
    const body = $('#cartPageBody');
    if (!cart.length) {
      body.innerHTML = `<p class="sec-note">Your cart is empty.</p><p class="center"><a class="btn big" href="#shop">Continue Shopping</a></p>`;
      return;
    }
    const sub = cartSubtotal();
    const fee = deliveryFeeFor(sub);
    body.innerHTML = `<div class="cart-layout">
      <div class="cart-items">${cart.map((l, i) => {
        const p = products.find((x) => x.id === l.productId);
        return `<div class="cart-item">
          <a class="cart-thumb" href="#product-${esc(l.slug || (p && p.slug) || '')}">${p ? photoThumb(p) : '<span>·</span>'}</a>
          <div class="cart-item-info"><h3>${esc(l.title)}</h3><p class="meta">${esc(l.size)} · ${esc(l.finish)}</p>
          <div class="qty small"><button type="button" data-qty="${i}|-1" aria-label="Decrease quantity">−</button><span>${l.qty}</span><button type="button" data-qty="${i}|1" aria-label="Increase quantity">+</button></div></div>
          <div class="cart-item-right"><strong>${rs(l.unitPrice * l.qty)}</strong><button class="bin" type="button" data-rm="${i}" aria-label="Remove ${esc(l.title)}">🗑</button></div>
        </div>`;
      }).join('')}</div>
      <div class="cart-summary">${summaryHtml(sub, fee)}
        <a class="btn big full" href="#checkout">Go to Checkout →</a>
        <div class="wa-order">
          <label class="tiny" for="waPayMethod">Paying by (for WhatsApp order)</label>
          <select id="waPayMethod" class="wa-pay-select" aria-label="Payment method for WhatsApp order">
            <option value="cod">Cash on Delivery</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="easypaisa">Easypaisa</option>
            <option value="jazzcash">JazzCash</option>
          </select>
          <button class="btn wa-btn full" type="button" id="cartWa">${WA_SVG} Order via WhatsApp</button>
        </div>
        <p class="center"><a href="#shop">Continue Shopping</a></p>
      </div>
    </div>`;
    $('#cartWa').addEventListener('click', () => window.open(waLink(cartWaMessage()), '_blank'));
  }
  // Cart WhatsApp message: every line item, subtotal, delivery, total and
  // the payment method picked above. Name/phone come from the checkout
  // form if the customer already typed them there; otherwise blank lines
  // for them to fill in on WhatsApp.
  function cartWaMessage() {
    const sub = cartSubtotal();
    const fee = deliveryFeeFor(sub);
    const payVal = (document.getElementById('waPayMethod') || {}).value || 'cod';
    const lines = ['Assalam-o-Alaikum Wall Aura!', 'I want to order:'];
    cart.forEach((l, i) => lines.push((i + 1) + '. ' + l.title + ' — ' + l.size + ', ' + l.finish + ' × ' + l.qty + ' — ' + rs(l.unitPrice * l.qty)));
    lines.push('Subtotal: ' + rs(sub));
    lines.push('Delivery: ' + (fee === 0 ? 'FREE' : rs(fee)));
    lines.push('Total: ' + rs(sub + fee));
    lines.push('Payment: ' + (PAY_LABELS[payVal] || 'Cash on Delivery'));
    const coName = document.querySelector('#checkoutForm input[name="name"]');
    const coPhone = document.querySelector('#checkoutForm input[name="phone"]');
    lines.push('Name: ' + (coName && coName.value.trim() ? coName.value.trim() : ''));
    lines.push('Phone: ' + (coPhone && coPhone.value.trim() ? coPhone.value.trim() : ''));
    lines.push('Please confirm my order. Thank you!');
    return lines.join('\n');
  }

  // ---------- checkout page ----------
  let lastOrderRef = '';
  function renderCheckout() {
    const body = $('#checkoutBody');
    if (lastOrderRef) {
      body.innerHTML = `<div class="confirm"><h2>Thank you — your order is placed.</h2><p>Order ref: <strong>${esc(lastOrderRef)}</strong></p><p>Wall Aura will confirm on WhatsApp. Payment as you chose.</p><p class="center"><a class="btn big" href="#shop">Continue Shopping</a></p></div>`;
      return;
    }
    if (!cart.length) {
      body.innerHTML = `<p class="sec-note">Your cart is empty — add a design first.</p><p class="center"><a class="btn big" href="#shop">Shop Designs</a></p>`;
      return;
    }
    const sub = cartSubtotal();
    const fee = deliveryFeeFor(sub);
    body.innerHTML = `<div class="checkout-layout">
      <div class="cart-summary checkout-summary"><div class="summary">
        <h2>Your Order</h2>
        <div class="checkout-items">${cart.map((l) => {
          const p = products.find((x) => x.id === l.productId);
          return `<div class="cart-item checkout-item">
            <a class="cart-thumb" href="#product-${esc(l.slug || (p && p.slug) || '')}">${p ? photoThumb(p) : '<span>·</span>'}</a>
            <div class="cart-item-info"><h3>${esc(l.title)}</h3><p class="meta">${esc(l.size)} · ${esc(l.finish)}</p><p class="meta">Qty ${l.qty}</p></div>
            <div class="cart-item-right"><strong>${rs(l.unitPrice * l.qty)}</strong></div>
          </div>`;
        }).join('')}</div>
        <div class="edit-cart"><a href="#cart">Edit cart →</a></div>
        <hr>
        <p><span>Subtotal</span><strong>${rs(sub)}</strong></p>
        <p><span>Delivery Fee</span><strong>${fee === 0 ? 'FREE' : rs(fee)}</strong></p>
        <hr>
        <p class="total"><span>Total</span><strong>${rs(sub + fee)}</strong></p>
        <p class="tiny">Cash on Delivery · Bank Transfer · Easypaisa · JazzCash · Delivery ${rs(settings.deliveryFee)}, free above ${rs(settings.freeDeliveryAbove)}</p>
      </div></div>
      <form id="checkoutForm" class="checkout-form">
        <h2>Your details</h2>
        <input name="name" required placeholder="Your name" autocomplete="name">
        <input name="phone" required placeholder="Phone / WhatsApp" autocomplete="tel" inputmode="tel">
        <input name="address" required placeholder="Delivery address" autocomplete="street-address">
        <input name="city" required placeholder="City" autocomplete="address-level2">
        <h2>Payment method</h2>
        <label class="pay-card"><input type="radio" name="payment" value="cod" checked><span><strong>Cash on Delivery</strong><small>Pay when your piece arrives.</small></span></label>
        <label class="pay-card"><input type="radio" name="payment" value="bank_transfer"><span><strong>Bank Transfer</strong><small>Details shared after you place the order.</small></span></label>
        <label class="pay-card"><input type="radio" name="payment" value="easypaisa"><span><strong>Easypaisa</strong><small>Send to 03091707791 (Adil Amin), then paste the TID below.</small></span></label>
        <label class="pay-card"><input type="radio" name="payment" value="jazzcash"><span><strong>JazzCash</strong><small>Send to 03091707791 (Adil Amin), then paste the TID below.</small></span></label>
        <div class="wallet-box" id="walletBox" hidden>
          <p><strong id="walletName">Easypaisa</strong></p>
          <p class="wallet-num"><strong>03091707791</strong><span>(Adil Amin)</span><button class="copy-btn" type="button" id="walletCopy">Copy number</button></p>
          <input name="txn_id" id="txnId" placeholder="Transaction ID (TID) — paste after paying" autocomplete="off">
          <p class="tiny">Pay first, then paste the TID here so we can match your payment.</p>
        </div>
        <textarea name="notes" placeholder="Notes (optional)"></textarea>
        <button class="btn big full" type="submit">Place Order</button>
        <p id="orderMsg" class="msg"></p>
      </form>
    </div>`;
    // Wallet payment box: shows the Easypaisa/JazzCash account when one
    // of them is picked, with a copy button for the number.
    const walletBox = body.querySelector('#walletBox');
    const walletName = body.querySelector('#walletName');
    const walletCopy = body.querySelector('#walletCopy');
    const syncWallet = () => {
      const pay = body.querySelector('input[name="payment"]:checked')?.value;
      const w = WALLET[pay];
      if (walletBox) walletBox.hidden = !w;
      if (w && walletName) walletName.textContent = w.label;
    };
    body.querySelectorAll('input[name="payment"]').forEach((r) => r.addEventListener('change', syncWallet));
    syncWallet();
    if (walletCopy) walletCopy.addEventListener('click', async () => {
      const num = '03091707791';
      try { await navigator.clipboard.writeText(num); }
      catch (e) {
        const ta = document.createElement('textarea'); ta.value = num; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e2) {}
        ta.remove();
      }
      walletCopy.textContent = 'Copied ✓';
      setTimeout(() => { walletCopy.textContent = 'Copy number'; }, 2000);
    });
  }
  async function placeOrder(form) {
    if (!cart.length) return;
    const f = new FormData(form);
    const sub = cartSubtotal();
    const fee = deliveryFeeFor(sub);
    // Mobile wallets: the wallet method + TID always go in the notes, so
    // they survive even if the DB does not have the txn_id column yet.
    const payMethod = f.get('payment');
    const txnId = (f.get('txn_id') || '').trim();
    let orderNotes = f.get('notes') || '';
    if (payMethod === 'easypaisa' || payMethod === 'jazzcash') {
      const w = WALLET[payMethod];
      orderNotes = (orderNotes ? orderNotes + ' | ' : '') + (txnId ? 'Paid via ' + w.label + ', TID: ' + txnId : 'Paying via ' + w.label + ' (TID to follow)');
    }
    const order = {
      // Order number generated here, in the DB default's format:
      // anon may INSERT orders but may not SELECT them back, so asking
      // PostgREST to return the inserted row (return=representation)
      // fails with 401 even though the insert succeeds. With
      // return=minimal the insert returns 201 — never grant SELECT
      // on orders to anon, or every customer's order would be public.
      order_number: genRef('WA'),
      customer_name: f.get('name'), customer_phone: f.get('phone'),
      customer_address: f.get('address'), customer_city: f.get('city'),
      items: cart.map((l) => ({ product_id: l.productId, title: l.title, size_label: l.size, finish: l.finish, quantity: l.qty, unit_price: l.unitPrice, line_total: l.unitPrice * l.qty })),
      subtotal: sub, delivery_fee: fee, total: sub + fee,
      payment_method: payMethod, notes: orderNotes,
      ...(txnId ? { txn_id: txnId } : {}),
    };
    const msg = $('#orderMsg'); if (msg) msg.textContent = 'Placing your order…';
    if (supabase) {
      try {
        await sb('orders', { method: 'POST', body: JSON.stringify(order), headers: { Prefer: 'return=minimal' } });
      } catch (err) {
        // Wallet methods need a wider payment_method check and a txn_id
        // column in Supabase (see wallet-payment-methods.sql). Until that
        // SQL runs, save as bank_transfer — the wallet method and TID are
        // already in the order notes, so nothing is lost.
        if (payMethod === 'easypaisa' || payMethod === 'jazzcash') {
          const fallback = Object.assign({}, order, { payment_method: 'bank_transfer' });
          delete fallback.txn_id;
          try {
            await sb('orders', { method: 'POST', body: JSON.stringify(fallback), headers: { Prefer: 'return=minimal' } });
          } catch (err2) {
            if (msg) msg.textContent = 'Could not save the order online (' + err2.message + '). Please DM / WhatsApp Wall Aura with your cart instead.';
            return;
          }
        } else {
          if (msg) msg.textContent = 'Could not save the order online (' + err.message + '). Please DM / WhatsApp Wall Aura with your cart instead.';
          return;
        }
      }
      lastOrderRef = order.order_number;
      cart = []; saveCart(); renderCart(); renderCheckout(); window.scrollTo(0, 0);
      return;
    }
    lastOrderRef = order.order_number;
    const saved = JSON.parse(localStorage.getItem('wall-aura-orders') || '[]');
    saved.push(Object.assign({ ref: lastOrderRef, at: new Date().toISOString() }, order));
    localStorage.setItem('wall-aura-orders', JSON.stringify(saved));
    cart = []; saveCart(); renderCart(); renderCheckout(); window.scrollTo(0, 0);
  }

  // ---------- router ----------
  const VIEWS = { home: 'view-home', shop: 'view-shop', detail: 'view-detail', cart: 'view-cart', checkout: 'view-checkout' };
  function showView(name) {
    Object.entries(VIEWS).forEach(([k, id]) => { document.getElementById(id).hidden = k !== name; });
    document.body.classList.toggle('is-home', name === 'home');
    $('#cartDrawer').hidden = true;
  }
  function route() {
    const hash = location.hash || '#home';
    if (hash.startsWith('#product-')) {
      showView('detail'); renderDetail(decodeURIComponent(hash.slice(9))); document.title = 'Wall Aura — Product';
      window.scrollTo(0, 0); return;
    }
    if (hash === '#cart') { showView('cart'); renderCartPage(); window.scrollTo(0, 0); return; }
    if (hash === '#checkout') { showView('checkout'); renderCheckout(); window.scrollTo(0, 0); return; }
    if (hash === '#shop' || hash.startsWith('#collection-')) {
      if (hash.startsWith('#collection-')) {
        const slug = decodeURIComponent(hash.slice(12));
        const found = ALL_COLLECTIONS.find((c) => slugify(c) === slug);
        shopState.collection = found || 'Shop All';
      } else if (hash === '#shop') { shopState.collection = 'Shop All'; }
      shopState.page = 1;
      showView('shop'); renderShop(); window.scrollTo(0, 0); return;
    }
    // Home (including in-page anchors #home-new, #home-bestsellers, #home-collections, #home-custom)
    showView('home');
    const anchor = hash.startsWith('#home-') ? hash.slice(6) : (hash === '#home' || hash === '#top' ? null : hash.slice(1));
    if (anchor) {
      const el = document.getElementById(anchor);
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 50);
    } else if (hash === '#home' || hash === '' || hash === '#top') {
      window.scrollTo(0, 0);
    }
  }
  // Announcement ticker text comes from settings (Manager > Shop
  // Settings or Home Page Editor), exactly as the owner wrote it —
  // the whole top line is theirs to write, anything at all. Only
  // when it is empty does the delivery line show instead.
  // Announcement ticker: one copy of the line is one set — the track
  // holds two identical copies, so the transform loop wraps by the
  // first copy's width. Re-measured whenever the text changes (a font
  // or text change moves the wrap point), on resize and when fonts
  // finish loading.
  let announceSetW = 0;
  function measureAnnounce() {
    const track = document.querySelector('.announce-track');
    const first = track && track.children[0];
    announceSetW = first ? first.offsetWidth : 0;
  }
  function applyAnnouncement() {
    const msg = (settings.announcement && settings.announcement.trim())
      ? settings.announcement
      : 'Delivery ' + rs(settings.deliveryFee) + ', free above ' + rs(settings.freeDeliveryAbove);
    document.querySelectorAll('.announce-msg').forEach((el) => { el.textContent = msg; });
    measureAnnounce();
  }
  function renderAll() {
    applyAnnouncement();
    renderHomeGrids();
    renderSidePanel();
    applyCirclesScroll();
    const hash = location.hash || '#home';
    if (hash.startsWith('#product-')) renderDetail(decodeURIComponent(hash.slice(9)));
    else if (hash === '#cart') renderCartPage();
    else if (hash === '#checkout') renderCheckout();
    else if (hash === '#shop' || hash.startsWith('#collection-')) renderShop();
    renderCart();
  }

  // ---------- static wiring ----------
  document.getElementById('chips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    document.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
    b.classList.add('on'); applyHomeFilter(b.dataset.filter);
  });
  document.body.addEventListener('click', (e) => {
    const buy = e.target.closest('[data-buy]'); if (buy) { buyNowCard(buy.dataset.buy); return; }
    // STANDING RULE: clicking ANYWHERE on a product card, on any page,
    // opens that product's detail page. The only exception is the
    // Buy Now button above, which goes straight to checkout. No card
    // has a dead area: even the margins around the button navigate.
    const cardEl = e.target.closest('.card[data-id]');
    if (cardEl) { const p = products.find((x) => x.id === Number(cardEl.dataset.id)); if (p) location.hash = '#product-' + p.slug; return; }
    const ex = e.target.closest('[data-explore]'); if (ex) { location.hash = '#collection-' + slugify(ex.dataset.explore); return; }
    const rm = e.target.closest('[data-rm]'); if (rm) { cart.splice(Number(rm.dataset.rm), 1); saveCart(); renderCart(); renderCartPage(); return; }
    const q = e.target.closest('[data-qty]');
    if (q) {
      const [i, d] = q.dataset.qty.split('|').map(Number);
      cart[i].qty = Math.max(1, Math.min(9, cart[i].qty + d));
      saveCart(); renderCart(); renderCartPage(); return;
    }
    const pg = e.target.closest('[data-page]'); if (pg && !pg.disabled) { shopState.page = Number(pg.dataset.page); renderShop(); return; }
    // Shop-filter controls only — the detail page reuses data-size /
    // data-finish attributes for its own pills, so scope to the panel.
    const inFilters = !!e.target.closest('#filtersPanel');
    const col = inFilters && e.target.closest('[data-collection]'); if (col) { shopState.collection = col.dataset.collection; shopState.page = 1; renderShop(); return; }
    const sz = inFilters && e.target.closest('[data-size]'); if (sz) {
      const s = sz.dataset.size;
      shopState.sizes.has(s) ? shopState.sizes.delete(s) : shopState.sizes.add(s);
      shopState.page = 1; renderShop(); return;
    }
  });
  $('#sortSelect').addEventListener('change', (e) => { shopState.sort = e.target.value; shopState.page = 1; renderShop(); });
  $('#priceMax').addEventListener('input', (e) => { $('#priceMaxLabel').textContent = rs(Number(e.target.value)); });
  $('#priceMax').addEventListener('change', (e) => { shopState.priceMax = Number(e.target.value); shopState.page = 1; renderShop(); });
  $('#clearFilters').addEventListener('click', () => {
    shopState.collection = 'Shop All'; shopState.sizes.clear();
    shopState.priceMax = 40000; shopState.sort = 'popular'; shopState.page = 1; shopState.q = '';
    $('#sortSelect').value = 'popular'; renderShop();
  });
  $('#applyFilters').addEventListener('click', () => { renderShop(); $('#shopLayout').classList.remove('filters-open'); $('#filtersBtn').setAttribute('aria-expanded', 'false'); });
  $('#filtersBtn').addEventListener('click', () => {
    const open = $('#shopLayout').classList.toggle('filters-open');
    $('#filtersBtn').setAttribute('aria-expanded', String(open));
  });
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    shopState.q = q; shopState.page = 1;
    if (q) { if (!location.hash.startsWith('#shop') && !location.hash.startsWith('#collection-')) location.hash = '#shop'; else renderShop(); }
    applyHomeFilter(document.querySelector('.chip.on')?.dataset.filter || 'Shop All');
    applyHomeSearch();
  });
  // Smooth auto-scroll core — one rAF loop for the designs marquee,
  // the circles row and the announcement ticker. The old code moved
  // scrollLeft every frame: each write forces the browser to lay out
  // and repaint the row on the main thread, which is what made the
  // motion step and stutter ("ruk ruk") on phones. A translate3d on
  // the moving track is composited, sub-pixel, and needs no layout
  // at all inside the frame loop: the offset is a plain float,
  // wrapped by modulo so the loop point is seamless, and the speed
  // comes from delta time so it does not depend on the frame rate.
  // setW and speed are cached values — the loop never reads layout.
  // track may be an element or a getter (circles rebuild their track
  // on every home render); a stale node is re-resolved as soon as it
  // is no longer connected.
  function smoothLoop(track, opts) {
    let trackEl = typeof track === 'function' ? null : track;
    let offset = 0, lastTs = 0;
    const resolve = () => {
      if (typeof track !== 'function') return trackEl;
      if (!trackEl || !trackEl.isConnected) trackEl = track();
      return trackEl;
    };
    const step = (ts) => {
      const dt = lastTs ? Math.min(100, ts - lastTs) : 0;
      lastTs = ts;
      const el = resolve();
      const w = opts.setW();
      if (el && w > 0) {
        if (!opts.paused()) offset += opts.speedPx() * (dt / 1000);
        offset = ((offset % w) + w) % w;
        el.style.transform = 'translate3d(' + (-offset) + 'px,0,0)';
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return {
      get offset() { return offset; },
      set offset(v) { offset = v; }
    };
  }
  // Marquee driver: auto-scroll + drag by hand. The row is NO LONGER
  // a native scroller — it moves with translate3d through smoothLoop
  // above, and a hand drag moves the same offset by pointer events,
  // so the row follows the finger exactly and the auto-scroll resumes
  // from where the hand left it. While a hand holds it (tap-and-hold,
  // drag or hover) it stops; 2 seconds after the hand leaves it
  // scrolls again on its own. Out of view it stops (battery);
  // reduced motion = manual only.
  const marquee = document.getElementById('marquee');
  if (marquee) {
    const track = document.getElementById('marqueeTrack');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let paused = false, inView = true, resumeTimer = null;
    const speedSec = () => Math.max(20, Number(settings.marqueeSpeedSec) || 120);
    const loop = smoothLoop(track, {
      setW: () => marqueeSetW,
      speedPx: () => marqueeSetW / speedSec(),
      paused: () => reduced || paused || !inView
    });
    // Touch the row and it stops for 2 seconds, then scrolls again
    // on its own. A new touch clears the pending resume, so holding
    // it never lets it restart under the hand.
    const hold = () => { if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; } paused = true; marquee.classList.add('paused'); };
    const release = () => { if (resumeTimer) clearTimeout(resumeTimer); resumeTimer = setTimeout(() => { paused = false; marquee.classList.remove('paused'); resumeTimer = null; }, 2000); };
    // Drag by hand: a pointer drag moves the same offset the loop
    // animates. A real drag never opens the card underneath it.
    let dragX = 0, dragOff = 0, dragged = false;
    marquee.addEventListener('pointerdown', (e) => {
      hold();
      dragX = e.clientX; dragOff = loop.offset; dragged = false;
      try { marquee.setPointerCapture(e.pointerId); } catch (_) {}
    });
    marquee.addEventListener('pointermove', (e) => {
      if (e.buttons !== 1) return;
      const dx = e.clientX - dragX;
      if (Math.abs(dx) > 6) dragged = true;
      if (dragged) loop.offset = dragOff - dx;
    });
    marquee.addEventListener('pointerup', release);
    // Touch drag: the browser cancels the pointer stream when it
    // takes over scrolling, so pointerup never fires — without this
    // the row stayed paused forever after a hand swipe.
    marquee.addEventListener('pointercancel', release);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    marquee.addEventListener('mouseenter', hold);
    marquee.addEventListener('mouseleave', release);
    marquee.addEventListener('click', (e) => {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
    }, true);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => entries.forEach((en) => { inView = en.isIntersecting; if (inView) measureMarquee(); })).observe(marquee);
    }
    window.addEventListener('resize', measureMarquee);
    measureMarquee();
  }
  // Circles driver: the same transform loop as the marquee, on its
  // own speed and on/off from settings (Manager). While a hand holds
  // it the row stops; the moment the hand leaves it scrolls again.
  // The track is re-created by applyCirclesScroll() on every home
  // render, so the loop takes it as a getter and re-resolves it when
  // the old node is gone, instead of holding a stale element.
  const circlesNav = document.querySelector('.cat-circles');
  if (circlesNav) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let paused = false, inView = true, resumeTimer = null;
    const circlesOn = () => settings.circlesScrollOn !== false;
    const speedSec = () => Math.max(10, Number(settings.circlesSpeedSec) || 60);
    const loop = smoothLoop(() => circlesNav.querySelector('.circles-track'), {
      setW: () => circlesSetW,
      speedPx: () => circlesSetW / speedSec(),
      paused: () => reduced || paused || !inView || !circlesOn()
    });
    // Touch the row and it stops for 2 seconds, then scrolls again
    // on its own. A new touch clears the pending resume, so holding
    // it never lets it restart under the hand.
    const hold = () => { if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; } paused = true; circlesNav.classList.add('paused'); };
    const release = () => { if (resumeTimer) clearTimeout(resumeTimer); resumeTimer = setTimeout(() => { paused = false; circlesNav.classList.remove('paused'); resumeTimer = null; }, 2000); };
    // Drag it back and forth by hand (touch swipe or mouse drag):
    // a pointer drag moves the same offset the loop animates, so the
    // row follows the hand exactly. A real drag never opens the
    // circle underneath it. When auto-scroll is off there is no
    // track — the row scrolls natively by hand instead.
    let dragX = 0, dragOff = 0, dragged = false;
    circlesNav.addEventListener('pointerdown', (e) => {
      hold();
      dragX = e.clientX; dragOff = loop.offset; dragged = false;
      if (circlesOn()) { try { circlesNav.setPointerCapture(e.pointerId); } catch (_) {} }
    });
    circlesNav.addEventListener('pointermove', (e) => {
      if (!circlesOn() || e.buttons !== 1) return;
      const dx = e.clientX - dragX;
      if (Math.abs(dx) > 6) dragged = true;
      if (dragged) loop.offset = dragOff - dx;
    });
    circlesNav.addEventListener('pointerup', release);
    // Touch drag: the browser cancels the pointer stream when it
    // takes over scrolling, so pointerup never fires — without this
    // the row stayed paused forever after a hand swipe.
    circlesNav.addEventListener('pointercancel', release);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    circlesNav.addEventListener('mouseenter', hold);
    circlesNav.addEventListener('mouseleave', release);
    circlesNav.addEventListener('click', (e) => {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
    }, true);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => entries.forEach((en) => { inView = en.isIntersecting; if (inView) measureCircles(); })).observe(circlesNav);
    }
    window.addEventListener('resize', measureCircles);
    applyCirclesScroll();
  }
  // Announcement ticker driver: the same smooth transform loop.
  // Speed is the Manager setting — one copy width per
  // announceSpeedSec seconds (40s by default), the same speed the
  // old CSS animation ran at, only the motion is now sub-pixel
  // smooth with no restart jumps. Reduced motion = still.
  const announceTrack = document.querySelector('.announce-track');
  if (announceTrack) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    smoothLoop(announceTrack, {
      setW: () => announceSetW,
      speedPx: () => announceSetW / Math.max(10, Number(settings.announceSpeedSec) || 40),
      paused: () => reduced
    });
    window.addEventListener('resize', measureAnnounce);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAnnounce);
    measureAnnounce();
  }
  // Search in the header: tapping the search icon turns the navbar
  // itself into the search bar, right where it is — the page never
  // scrolls to the top (focus uses preventScroll). Enter, the ×
  // button, or tapping the icon again turns it back into the navbar;
  // the search itself already applied live while typing (see the
  // #searchInput handler above).
  const closeHeaderSearch = () => {
    document.querySelector('.top').classList.remove('searching');
    $('#searchBtn').setAttribute('aria-expanded', 'false');
    const si = document.getElementById('searchInput');
    if (si) si.blur();
  };
  $('#searchBtn').addEventListener('click', () => {
    const topEl = document.querySelector('.top');
    const open = !topEl.classList.contains('searching');
    topEl.classList.toggle('searching', open);
    $('#searchBtn').setAttribute('aria-expanded', String(open));
    if (open) { const si = $('#searchInput'); if (si) si.focus({ preventScroll: true }); }
  });
  $('#searchClose').addEventListener('click', closeHeaderSearch);
  document.getElementById('searchInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); closeHeaderSearch(); }
    if (e.key === 'Escape') closeHeaderSearch();
  });
  // Note: [data-rm] removal is handled once by the delegated body
  // click handler above (which also refreshes the cart page); no
  // separate #cartItems listener, or items would be removed twice.
  $('#cartBtn').addEventListener('click', () => { renderCart(); $('#cartDrawer').hidden = false; });
  // Background scroll lock — overflow:hidden on html/body NAHI lagana:
  // Chrome/Android mein html ya body par overflow:hidden lagte hi
  // sticky navbar kaam karna band kar deta hai — page thoda neeche
  // scroll karke panel kholo to navbar upar se gayab ho jata hai
  // (user ki screenshot wali shikayat). Is liye scroll ko touchmove /
  // wheel events rok kar band karte hain: panel ke andar se aane wale
  // event ko chhod dete hain (uski list scroll hoti rahe), baaki har
  // jagah se aane wala scroll rok dete hain.
  const panelScrollLock = (e) => {
    const t = e.target;
    if (t && t.closest && t.closest('#sidePanel')) return;
    e.preventDefault();
  };
  const menuBtn = $('#menuBtn');
  const sidePanel = $('#sidePanel');
  const sideOverlay = $('#sidePanelOverlay');
  const closeSidePanel = () => {
    if (!sidePanel.classList.contains('open')) return;
    sidePanel.classList.remove('open');
    sidePanel.setAttribute('aria-hidden', 'true');
    menuBtn.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Open categories menu');
    sideOverlay.classList.remove('show');
    setTimeout(() => { sideOverlay.hidden = true; }, 350);
    document.removeEventListener('touchmove', panelScrollLock, { passive: false });
    document.removeEventListener('wheel', panelScrollLock, { passive: false });
    document.body.classList.remove('side-panel-open');
    // Panel ki inline top/height wapas CSS wali default par.
    sidePanel.style.top = '';
    sidePanel.style.height = '';
    // Navbar pill: it was forced into pill form while the panel was
    // open — on close, give it back to the scroll position (pill only
    // if the page is actually scrolled, otherwise attached again).
    if (window.scrollY <= 8) document.querySelector('.top').classList.remove('scrolled');
  };
  const openSidePanel = () => {
    renderSidePanel();
    sidePanel.classList.add('open');
    sidePanel.setAttribute('aria-hidden', 'false');
    menuBtn.classList.add('open');
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.setAttribute('aria-label', 'Close categories menu');
    sideOverlay.hidden = false;
    requestAnimationFrame(() => sideOverlay.classList.add('show'));
    // Neeche wala (page peeche wala) scroll ruk jaye jab panel khula
    // ho — event rok kar, overflow:hidden lagaye baghair (wohi
    // overflow navbar ko gayab kar deta tha).
    document.addEventListener('touchmove', panelScrollLock, { passive: false });
    document.addEventListener('wheel', panelScrollLock, { passive: false });
    document.body.classList.add('side-panel-open');
    // Panel open hote hi navbar pill ban jaye — chahe page upar hi ho:
    // pill floating lagegi, panel uske neeche se khulega.
    document.querySelector('.top').classList.add('scrolled');
    // Panel har page par, har scroll position par navbar ke bilkul
    // neeche se khule — upar wali thodi si jagah mein navbar, uske
    // neeche categories panel, har jagah ek hi format. Pill ki final
    // position se naapa jata hai: announcement panel khulte hi chhup
    // jata hai (CSS: body.side-panel-open .announce{display:none}),
    // is liye uski height 0 gini jati hai — warna home page par page
    // ke upar hone se announcement pill ko ~33px neeche dhakel deta
    // aur screen ki position product page jaisi nahi banti. Phir
    // pill ka drop + navbar ki height + panel gap. Drop aur gap
    // dono CSS wali ek hi rule (:root --pill-drop / --panel-gap) se
    // padhe jate hain — yahan hardcode nahi, taaki format kabhi
    // alag na ho. CSS wala top (76px/84px) fallback rehta hai agar
    // ye na chal paye.
    const topEl = document.querySelector('.top');
    const announceH = 0;
    const rootStyle = getComputedStyle(document.documentElement);
    const pillDrop = parseFloat(rootStyle.getPropertyValue('--pill-drop')) || 12;
    const panelGap = parseFloat(rootStyle.getPropertyValue('--panel-gap')) || 8;
    const panelTop = Math.ceil(announceH + pillDrop + topEl.offsetHeight + panelGap);
    sidePanel.style.top = panelTop + 'px';
    sidePanel.style.height = 'calc(100dvh - ' + panelTop + 'px - 16px)';
  };
  menuBtn.addEventListener('click', () => {
    if (sidePanel.classList.contains('open')) closeSidePanel();
    else openSidePanel();
  });
  sideOverlay.addEventListener('click', closeSidePanel);
  sidePanel.addEventListener('click', (e) => { if (e.target.closest('a')) closeSidePanel(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSidePanel(); });
  $('#cartClose').addEventListener('click', () => { $('#cartDrawer').hidden = true; });
  $('#viewCartLink').addEventListener('click', () => { $('#cartDrawer').hidden = true; });
  $('#drawerCheckoutLink').addEventListener('click', () => { $('#cartDrawer').hidden = true; });

  // Custom Design picture upload (optional): up to 3 images, JPG/PNG/WebP,
  // max 5MB each. Pictures go to the public `custom-requests` Storage
  // bucket and their URLs are saved on the custom request
  // (reference_image_urls; reference_image_url keeps the first one, which
  // the Manager view already shows). Upload needs the bucket + an anon
  // insert policy in Supabase (see custom-requests-images.sql) — until
  // that is in place the upload fails and the customer can still send the
  // request without pictures; the request itself never breaks.
  const CUSTOM_IMG = { bucket: 'custom-requests', maxFiles: 3, maxBytes: 5 * 1024 * 1024, types: ['image/jpeg', 'image/png', 'image/webp'] };
  let customFiles = [];
  let customSendWithoutImages = false;

  function renderCustomPreviews() {
    const box = $('#customPreviews'); if (!box) return;
    box.innerHTML = '';
    customFiles.forEach((file, i) => {
      const d = document.createElement('span');
      d.className = 'custom-preview';
      const img = document.createElement('img');
      img.draggable = false;
      img.src = URL.createObjectURL(file);
      img.alt = file.name;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.setAttribute('aria-label', 'Remove ' + file.name);
      rm.textContent = '×';
      rm.addEventListener('click', () => { customFiles.splice(i, 1); renderCustomPreviews(); });
      d.appendChild(img); d.appendChild(rm);
      box.appendChild(d);
    });
  }

  function customUploadNote(msg) {
    const el = $('#customUploadMsg'); if (!el) return;
    el.hidden = !msg; el.textContent = msg || '';
  }

  function addCustomFiles(list) {
    const notes = [];
    for (const file of list) {
      if (!CUSTOM_IMG.types.includes(file.type)) { notes.push(file.name + ': only JPG, PNG or WebP.'); continue; }
      if (file.size > CUSTOM_IMG.maxBytes) { notes.push(file.name + ': bigger than 5MB.'); continue; }
      if (customFiles.length >= CUSTOM_IMG.maxFiles) { notes.push('Only 3 pictures — the rest were skipped.'); break; }
      customFiles.push(file);
    }
    customSendWithoutImages = false;
    const sw = $('#customSendWithout'); if (sw) sw.hidden = true;
    customUploadNote(notes.join(' '));
    renderCustomPreviews();
  }

  async function uploadCustomImages(ref) {
    const urls = [];
    for (let i = 0; i < customFiles.length; i++) {
      const file = customFiles[i];
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = ref + '/' + Date.now() + '-' + (i + 1) + '.' + ext;
      const r = await fetch(supabase.url + '/storage/v1/object/' + CUSTOM_IMG.bucket + '/' + path, {
        method: 'POST',
        headers: { apikey: supabase.key, Authorization: 'Bearer ' + supabase.key, 'Content-Type': file.type || 'image/jpeg' },
        body: file,
      });
      if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error('Supabase ' + r.status + (t ? ': ' + t.slice(0, 200) : '')); }
      urls.push(supabase.url + '/storage/v1/object/public/' + CUSTOM_IMG.bucket + '/' + path);
    }
    return urls;
  }

  // Custom Design picture picker.
  const customImagesInput = $('#customImages');
  if (customImagesInput) customImagesInput.addEventListener('change', () => { addCustomFiles(customImagesInput.files); customImagesInput.value = ''; });
  const customSendWithoutBtn = $('#customSendWithout');
  if (customSendWithoutBtn) customSendWithoutBtn.addEventListener('click', () => { customSendWithoutImages = true; customSendWithoutBtn.hidden = true; $('#customForm').requestSubmit(); });

  // Forms: custom (static) and checkout (rendered dynamically) — delegate submit.
  document.addEventListener('submit', async (e) => {
    if (e.target.id === 'checkoutForm') { e.preventDefault(); await placeOrder(e.target); return; }
    if (e.target.id === 'customForm') {
      e.preventDefault();
      const f = new FormData(e.target);
      const req = {
        customer_name: f.get('name'), customer_phone: f.get('phone'),
        category: f.get('category'), concept: f.get('concept'),
        dimensions: f.get('dimensions') || '', placement: f.get('placement') || '',
      };
      const submitBtn = $('#customSubmit');
      if (submitBtn) submitBtn.disabled = true;
      $('#customMsg').textContent = 'Sending…';
      if (supabase) {
        try {
          // Same as orders: anon can insert custom requests but cannot
          // read them back, so return=representation fails with 401.
          // Generate the request number here and use return=minimal.
          req.request_number = genRef('CR');
          if (!customSendWithoutImages && customFiles.length) {
            $('#customMsg').textContent = 'Uploading your picture(s)…';
            let imageUrls = [];
            try {
              imageUrls = await uploadCustomImages(req.request_number);
            } catch (upErr) {
              // Pictures failed, but the request itself must still be
              // sendable: let the customer retry, or send without pictures.
              $('#customMsg').textContent = 'Your picture could not be uploaded (' + upErr.message + '). You can tap Send again to retry, or send the request without pictures.';
              $('#customSendWithout').hidden = false;
              if (submitBtn) submitBtn.disabled = false;
              return;
            }
            if (imageUrls.length) { req.reference_image_url = imageUrls[0]; req.reference_image_urls = imageUrls; }
          }
          try {
            await sb('custom_requests', { method: 'POST', body: JSON.stringify(req), headers: { Prefer: 'return=minimal' } });
          } catch (insErr) {
            // reference_image_urls is new — if the database does not have
            // the column yet, retry with just the first picture URL.
            if (req.reference_image_urls && String(insErr.message).includes('reference_image_urls')) {
              delete req.reference_image_urls;
              await sb('custom_requests', { method: 'POST', body: JSON.stringify(req), headers: { Prefer: 'return=minimal' } });
            } else throw insErr;
          }
          $('#customMsg').textContent = 'Request sent — ' + req.request_number + '. Wall Aura will reply with a proof and a quote.';
          e.target.reset(); customFiles = []; renderCustomPreviews(); customUploadNote(''); customSendWithoutImages = false;
          const sw = $('#customSendWithout'); if (sw) sw.hidden = true;
          if (submitBtn) submitBtn.disabled = false;
          return;
        } catch (err) {
          $('#customMsg').textContent = 'Could not send online (' + err.message + '). Please DM / WhatsApp Wall Aura instead.';
          if (submitBtn) submitBtn.disabled = false;
          return;
        }
      }
      $('#customMsg').textContent = 'Request noted on this device — online saving is not connected yet, so please DM / WhatsApp Wall Aura with your idea to confirm.';
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // Hero video fallback: if our own video cannot load, show the CSS disc hero.
  const heroVideo = document.querySelector('.hero-video');
  if (heroVideo) {
    if (window.matchMedia('(max-width: 768px)').matches) heroVideo.poster = 'https://vjdbirdrxrjbegqrjtaj.supabase.co/storage/v1/object/public/wall-aura-media/hero-poster-portrait.jpg';
    const noVideo = () => { const h = document.querySelector('.hero'); if (h) h.classList.add('hero-no-video'); };
    // Nudge autoplay: muted + playsinline should auto-play, but some
    // mobile browsers need an explicit play() once the video can play.
    const tryPlay = () => { if (heroVideo.paused) heroVideo.play().catch(() => {}); };
    heroVideo.addEventListener('canplay', tryPlay);
    tryPlay();
    heroVideo.addEventListener('error', noVideo);
    const srcs = heroVideo.querySelectorAll('source');
    srcs.forEach((src, i) => src.addEventListener('error', () => { if (i === srcs.length - 1) noVideo(); }));
    setTimeout(() => { if (heroVideo.readyState < 2 && heroVideo.networkState === 3) noVideo(); }, 4000);
  }
  // Image-download protection (deterrent, not a lock): block the
  // right-click "Save image" menu and drag-out on every picture on
  // every page — home cards, detail photo, circles, marquee, "You
  // Might Also Like", cart thumbnails, lightbox, custom previews.
  // Delegated, so it covers pictures rendered later too. Only <img>
  // is blocked: right-click elsewhere, taps, scrolling, cart,
  // checkout and the WhatsApp button all work as before. Screenshots
  // and fetching an image URL from page source cannot be blocked.
  document.addEventListener('contextmenu', (e) => { if (e.target && e.target.closest && e.target.closest('img')) e.preventDefault(); });
  document.addEventListener('dragstart', (e) => { if (e.target && e.target.closest && e.target.closest('img')) e.preventDefault(); });
  // Floating glass pill navbar: at the top of the page the header stays
  // attached, full-width; once the page is scrolled it floats a little
  // below the top edge with rounded ends, like the search pill
  // (see .top.scrolled in styles.css).
  const header = document.querySelector('.top');
  // Hysteresis (on past 24px, off below 8px) so the pill never
  // flickers when the page hovers near the threshold.
  const onScrollHeader = () => {
    if (!header) return;
    const y = window.scrollY;
    if (y > 24) header.classList.add('scrolled');
    else if (y < 8) header.classList.remove('scrolled');
  };
  window.addEventListener('scroll', onScrollHeader, { passive: true });
  onScrollHeader();
  window.addEventListener('hashchange', route);
  $('#dataSource').textContent = supabase
    ? 'Live data: Supabase — ' + products.length + ' designs.'
    : 'Catalogue: seed data (31 designs) — prices are the store prices.';
  renderHomeGrids();
  renderSidePanel();
  renderCart();
  route();
  loadLive();
  loadHomepage();
})();
