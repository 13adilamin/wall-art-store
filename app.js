// Wall Aura shop — reads live data from Supabase when configured,
// otherwise uses the embedded catalogue (seed.sql, 31 products).
// Orders / custom requests POST to Supabase when configured; otherwise
// they are saved on this device and the customer is told to confirm by DM.
(function () {
  const embedded = JSON.parse(document.getElementById('embedded-data').textContent);
  let products = embedded.products;
  let settings = embedded.settings;
  let supabase = null;
  const cfg = window.WALL_AURA_CONFIG || {};
  if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
    supabase = { url: cfg.supabaseUrl.replace(/\/$/, ''), key: cfg.supabaseAnonKey };
  }
  const rs = (n) => 'Rs ' + Number(n).toLocaleString('en-US');
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
    if (!r.ok) throw new Error('Supabase ' + r.status);
    return r.json();
  }

  async function loadLive() {
    if (!supabase) return;
    try {
      const [ps, st] = await Promise.all([
        sb('products?select=*&active=eq.true&order=legacy_id'),
        sb('settings?id=eq.1&select=*'),
      ]);
      if (Array.isArray(ps) && ps.length) {
        products = ps.map((p) => ({
          id: p.legacy_id, title: p.title, slug: p.slug, description: p.description,
          category: p.category, collections: p.collections || [], material: p.material,
          thickness: p.thickness, finishes: p.finishes || [], sizes: p.sizes || [],
          leadTimeDays: p.lead_time_days, mounting: p.mounting, placement: p.placement_line,
          motif: p.motif, personalised: p.personalised, featured: p.featured,
          active: p.active, imageUrl: p.image_url,
        }));
      }
      if (Array.isArray(st) && st.length) {
        settings = {
          storeName: st[0].store_name, announcement: st[0].announcement,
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

  function card(p) {
    const sizes = p.sizes.map((s) => esc(s.label) + ' — ' + rs(s.price)).join(' · ');
    const badge = p.collections.includes('Best 5') ? '<span class="badge">★ Best 5</span>' : '';
    const photo = p.imageUrl
      ? `<div class="photo"><img src="${esc(p.imageUrl)}" alt="${esc(p.title)}" loading="lazy"></div>`
      : `<div class="photo" aria-label="${esc(p.title)} — CNC-cut steel"><span>${esc((p.motif || p.title).slice(0, 1).toUpperCase())}</span><small>CNC-cut steel</small></div>`;
    return `<article class="card" data-id="${p.id}" data-collections="${esc(p.collections.join('|'))}">
      ${photo}
      <div class="card-body"><h3>${esc(p.title)} ${badge}</h3>
      <p class="desc">${esc(p.description)}</p>
      <p class="price">from ${rs(Math.min(...p.sizes.map((s) => s.price)))}</p>
      <p class="meta">${esc(p.material)} · ${esc(p.thickness)} · ${p.leadTimeDays} din</p>
      <p class="sizes">${sizes}</p>
      <p class="finishes">Finishes: ${esc(p.finishes.join(', '))}</p>
      <button class="btn view" data-view="${p.id}">View &amp; add to cart</button></div></article>`;
  }
  function renderAll() {
    const best5 = products.filter((p) => p.collections.includes('Best 5'));
    const newIds = [31, 30, 29, 28];
    const newGrid = document.getElementById('newGrid');
    if (newGrid) newGrid.innerHTML = newIds.map((id) => products.find((p) => p.id === id)).filter(Boolean).map(card).join('');
    $('#best5Grid').innerHTML = best5.map(card).join('');
    $('#productGrid').innerHTML = products.map(card).join('');
    applyFilter(document.querySelector('.chip.on')?.dataset.filter || 'Shop All');
    applySearch();
  }
  function applySearch() {
    const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    document.querySelectorAll('#productGrid .card').forEach((el) => {
      if (!q) return;
      const title = (el.querySelector('h3')?.textContent || '').toLowerCase();
      if (!title.includes(q)) el.style.display = 'none';
    });
  }
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.addEventListener('input', () => {
    applyFilter(document.querySelector('.chip.on')?.dataset.filter || 'Shop All');
    applySearch();
    if (searchInput.value.trim()) document.getElementById('shop').scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  });
  // Newsletter: local thank-you only (no list exists yet).
  const newsForm = document.getElementById('newsForm');
  if (newsForm) newsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    document.getElementById('newsMsg').textContent = 'Thank you — you are subscribed. Wall Aura will share new designs here first.';
    e.target.reset();
  });
  function applyFilter(name) {
    document.querySelectorAll('#productGrid .card').forEach((el) => {
      const cols = (el.dataset.collections || '').split('|');
      el.style.display = (name === 'Shop All' || cols.includes(name)) ? '' : 'none';
    });
  }
  document.getElementById('chips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    document.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
    b.classList.add('on'); applyFilter(b.dataset.filter);
  });
  // Collection tiles + "Explore Living Room Art" filter the showcase.
  document.body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-explore]'); if (!b) return;
    const name = b.dataset.explore;
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.filter === name));
    applyFilter(name);
    document.getElementById('shop').scrollIntoView?.({ behavior: 'smooth' });
  });

  // ---- cart ----
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('wall-aura-cart') || '[]'); } catch (e) { cart = []; }
  const saveCart = () => localStorage.setItem('wall-aura-cart', JSON.stringify(cart));
  const cartCount = () => cart.reduce((a, l) => a + l.qty, 0);
  const cartSubtotal = () => cart.reduce((a, l) => a + l.unitPrice * l.qty, 0);
  function renderCart() {
    $('#cartCount').textContent = cartCount();
    const c2 = $('#cartCount2'); if (c2) c2.textContent = cartCount();
    const box = $('#cartItems');
    if (!cart.length) { box.innerHTML = '<p>Your cart is empty.</p>'; $('#cartTotals').textContent = ''; return; }
    box.innerHTML = cart.map((l, i) => `<div class="cart-line"><span>${esc(l.title)} — ${esc(l.size)} · ${esc(l.finish)} × ${l.qty}</span><span>${rs(l.unitPrice * l.qty)} <button data-rm="${i}">×</button></span></div>`).join('');
    const sub = cartSubtotal();
    const fee = sub >= settings.freeDeliveryAbove ? 0 : settings.deliveryFee;
    $('#cartTotals').textContent = `Subtotal ${rs(sub)} · Delivery ${fee === 0 ? 'FREE' : rs(fee)} · Total ${rs(sub + fee)}`;
  }
  $('#cartItems').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rm]'); if (!b) return;
    cart.splice(Number(b.dataset.rm), 1); saveCart(); renderCart();
  });
  $('#cartBtn').addEventListener('click', () => { renderCart(); $('#cartDrawer').hidden = false; });
  const cb2 = $('#cartBtn2'); if (cb2) cb2.addEventListener('click', () => { renderCart(); $('#cartDrawer').hidden = false; });
  $('#cartClose').addEventListener('click', () => { $('#cartDrawer').hidden = true; });

  // ---- product modal ----
  let sel = null;
  document.body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]'); if (!b) return;
    const p = products.find((x) => x.id === Number(b.dataset.view)); if (!p) return;
    sel = { p, size: p.sizes[Math.floor(p.sizes.length / 2)] || p.sizes[0], finish: p.finishes[0] || '' };
    $('#modalBody').innerHTML = `
      <h2>${esc(p.title)}</h2><p class="desc">${esc(p.description)}</p>
      <p class="meta">${esc(p.material)} · ${esc(p.thickness)} · ${p.leadTimeDays} din · ${esc(p.placement || '')}</p>
      <label>Size<br><select id="mSize">${p.sizes.map((s) => `<option value="${s.price}">${esc(s.label)} — ${rs(s.price)}</option>`).join('')}</select></label>
      <label>Finish<br><select id="mFinish">${p.finishes.map((f) => `<option>${esc(f)}</option>`).join('')}</select></label>
      <p class="price" id="mPrice"></p>
      <button class="btn big" id="mAdd">Add to cart</button>`;
    const upd = () => { sel.size = p.sizes.find((s) => String(s.price) === $('#mSize').value) || p.sizes[0]; $('#mPrice').textContent = rs(sel.size.price); };
    $('#mSize').addEventListener('change', upd);
    $('#mFinish').addEventListener('change', () => { sel.finish = $('#mFinish').value; });
    $('#mSize').value = String(sel.size.price); upd();
    $('#mAdd').addEventListener('click', () => {
      cart.push({ productId: p.id, title: p.title, size: sel.size.label, finish: sel.finish, unitPrice: sel.size.price, qty: 1 });
      saveCart(); renderCart(); $('#productModal').hidden = true;
      $('#cartDrawer').hidden = false;
    });
    $('#productModal').hidden = false;
  });
  $('#modalClose').addEventListener('click', () => { $('#productModal').hidden = true; });

  // ---- checkout ----
  $('#checkoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!cart.length) { $('#orderMsg').textContent = 'Your cart is empty.'; return; }
    const f = new FormData(e.target);
    const sub = cartSubtotal();
    const fee = sub >= settings.freeDeliveryAbove ? 0 : settings.deliveryFee;
    const order = {
      customer_name: f.get('name'), customer_phone: f.get('phone'),
      customer_address: f.get('address'), customer_city: f.get('city'),
      items: cart.map((l) => ({ product_id: l.productId, title: l.title, size_label: l.size, finish: l.finish, quantity: l.qty, unit_price: l.unitPrice, line_total: l.unitPrice * l.qty })),
      subtotal: sub, delivery_fee: fee, total: sub + fee,
      payment_method: f.get('payment'), notes: f.get('notes') || '',
    };
    $('#orderMsg').textContent = 'Placing your order…';
    if (supabase) {
      try {
        const saved = await sb('orders', { method: 'POST', body: JSON.stringify(order), headers: { Prefer: 'return=representation' } });
        const num = (saved && saved[0] && saved[0].order_number) || 'saved';
        cart = []; saveCart(); renderCart();
        $('#orderMsg').textContent = 'Order placed — ' + num + '. Wall Aura will confirm on WhatsApp. Thank you!';
        return;
      } catch (err) {
        $('#orderMsg').textContent = 'Could not save the order online (' + err.message + '). Please DM / WhatsApp Wall Aura with your cart instead.';
        return;
      }
    }
    const ref = 'WA-LOCAL-' + Date.now().toString().slice(-6);
    const saved = JSON.parse(localStorage.getItem('wall-aura-orders') || '[]');
    saved.push(Object.assign({ ref, at: new Date().toISOString() }, order));
    localStorage.setItem('wall-aura-orders', JSON.stringify(saved));
    cart = []; saveCart(); renderCart();
    $('#orderMsg').textContent = 'Order noted — ref ' + ref + '. Online order saving is not connected yet, so please DM / WhatsApp Wall Aura with this ref to confirm.';
  });

  // ---- custom request ----
  $('#customForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const req = {
      customer_name: f.get('name'), customer_phone: f.get('phone'),
      category: f.get('category'), concept: f.get('concept'),
      dimensions: f.get('dimensions') || '', placement: f.get('placement') || '',
    };
    $('#customMsg').textContent = 'Sending…';
    if (supabase) {
      try {
        const saved = await sb('custom_requests', { method: 'POST', body: JSON.stringify(req), headers: { Prefer: 'return=representation' } });
        const num = (saved && saved[0] && saved[0].request_number) || 'saved';
        $('#customMsg').textContent = 'Request sent — ' + num + '. Wall Aura will reply with a proof and a quote.';
        e.target.reset(); return;
      } catch (err) {
        $('#customMsg').textContent = 'Could not send online (' + err.message + '). Please DM / WhatsApp Wall Aura instead.';
        return;
      }
    }
    $('#customMsg').textContent = 'Request noted on this device — online saving is not connected yet, so please DM / WhatsApp Wall Aura with your idea to confirm.';
  });

  $('#dataSource').textContent = supabase
    ? 'Live data: Supabase — ' + products.length + ' designs.'
    : 'Catalogue: seed data (31 designs) — prices are the store prices.';
  renderCart();
  loadLive();
})();
