/* Dola Fashion v4 — VIEWS layer (all non-home pages).
   Contract: window.VIEWS[route](params) -> HTML string; window.AFTER[route](params) wires events.
   Data: window.DOLA.* · Core: esc/fmtBDT/state/saveState/outfitMath/bagTotals/toast/modal/flyToBag.
   Security: every interpolation is esc()'d; no inline handlers/styles; honeypot + double-submit guards. */
(function () {
  'use strict';
  var W = window;

  /* ================= helpers ================= */
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) {
    if (W.esc) return W.esc(s);
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) {
    n = Math.round(+n || 0);
    if (W.fmtBDT) return W.fmtBDT(n);
    return '৳' + n.toLocaleString('en-IN');
  }
  function B(p) { return W.B ? W.B(p) : ('/' + String(p || '').replace(/^\//, '')); }
  function nav(url) { if (W.navigate) W.navigate(url); else W.location.assign(url); }
  function G(name, fb) {
    var d = W.DOLA || {};
    if (d[name] != null) return d[name];
    if (W[name] != null) return W[name];
    return fb;
  }
  function S() {
    if (!W.state || typeof W.state !== 'object') W.state = {};
    var s = W.state;
    if (!Array.isArray(s.bag)) s.bag = [];
    if (!Array.isArray(s.wishlist)) s.wishlist = [];
    if (!Array.isArray(s.orders)) s.orders = [];
    if (!Array.isArray(s.bookings)) s.bookings = [];
    if (!s.role) s.role = 'guest';
    if (!s.settings || typeof s.settings !== 'object') s.settings = {};
    return s;
  }
  /* Views-layer extras (bookDraft, payments, leads…) live beside core state:
     core shapeState() drops unknown fields on reload, so extras persist under
     their own key and merge back on load. */
  var EXTRAS_KEY = 'dola-v4-views';
  var EXTRA_KEYS = ['bookDraft', 'payments', 'leads', 'myReviews', 'measurements', 'addresses', 'myGiftCodes', 'lastOrder', 'giftCards', '_viewsSeeded', 'recentIds', 'catalogueOverrides', 'helpfulReviews', 'helpfulVoted'];
  function loadExtras() {
    try {
      var raw = localStorage.getItem(EXTRAS_KEY);
      if (!raw) return;
      var ex = JSON.parse(raw), s = S();
      /* Only fill keys that are absent: core setState()/shapeState() can drop
         extras from the live object, and persist() must never wipe the stored
         copy because of that. Explicit nulls (reset-demo) stay cleared. */
      EXTRA_KEYS.forEach(function (k) { if (s[k] === undefined && ex[k] != null) s[k] = ex[k]; });
      applyCatalogueOverrides();
    } catch (e) { /* extras are optional */ }
  }
  function applyCatalogueOverrides() {
    var ov = S().catalogueOverrides; if (!ov) return;
    Object.keys(ov.products || {}).forEach(function (id) {
      var p = productOf(id), o = ov.products[id]; if (!p || !o) return;
      if (typeof o.price === 'number' && o.price > 0) { p.price = o.price; p.salePrice = Math.round(o.price * (1 - (p.discount || 0) / 100)); }
      if (typeof o.active === 'boolean') p.active = o.active;
    });
    Object.keys(ov.designs || {}).forEach(function (id) {
      var d = designOf(id), o = ov.designs[id]; if (!d || !o) return;
      if (typeof o.active === 'boolean') d.active = o.active;
    });
    Object.keys(ov.coupons || {}).forEach(function (code) {
      var c = coupons().filter(function (x) { return x.code === code; })[0];
      if (c && typeof ov.coupons[code].active === 'boolean') c.active = ov.coupons[code].active;
    });
  }
  function saveOverride(kind, id, patch) {
    var s = S(); s.catalogueOverrides = s.catalogueOverrides || { products: {}, designs: {}, coupons: {} };
    s.catalogueOverrides[kind] = s.catalogueOverrides[kind] || {};
    s.catalogueOverrides[kind][id] = Object.assign({}, s.catalogueOverrides[kind][id], patch);
  }
  function persist() {
    loadExtras();
    if (W.saveState) {
      var savedOk = true;
      try { savedOk = W.saveState() !== false; } catch (e) { savedOk = false; }
      if (!savedOk && !persist._warned) { persist._warned = true; setTimeout(function () { toast('Storage is full', 'Your changes could not be saved in this browser.'); }, 50); }
    }
    try {
      var s = S(), ex = {};
      EXTRA_KEYS.forEach(function (k) { if (s[k] != null) ex[k] = s[k]; });
      localStorage.setItem(EXTRAS_KEY, JSON.stringify(ex));
    } catch (e) { /* storage unavailable */ }
  }
  function counts() { if (W.updateCounts) { try { W.updateCounts(); } catch (e) { /* ignore */ } } }
  function toast(msg, sub) {
    if (W.toast) { try { W.toast(msg, sub); return; } catch (e) { /* local fallback */ } }
    var stack = document.getElementById('toastStack');
    if (!stack) { stack = document.createElement('div'); stack.className = 'toast-stack'; stack.id = 'toastStack'; document.body.appendChild(stack); }
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    var chk = document.createElement('span'); chk.className = 't-check';
    chk.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M4 12.5 9.5 18 20 6" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var body = document.createElement('div');
    var b = document.createElement('b'); b.textContent = msg; body.appendChild(b);
    if (sub) { var p = document.createElement('p'); p.textContent = sub; body.appendChild(p); }
    var bar = document.createElement('span'); bar.className = 't-bar';
    t.appendChild(chk); t.appendChild(body); t.appendChild(bar); stack.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 380); }, 3600);
  }
  function openModal(html) {
    if (W.openModal) { try { W.openModal(html); var box = $('#modalRoot .modal-box') || $('#modalRoot'); if (box) { $$('.modal-x', box).forEach(function (x) { x.remove(); }); wire(box); } return; } catch (e) { /* local fallback */ } }
    var root = document.getElementById('modalRoot');
    if (!root) { root = document.createElement('div'); root.id = 'modalRoot'; document.body.appendChild(root); }
    root.innerHTML = '<div class="modal-veil open" data-veil><div class="modal-box" role="dialog" aria-modal="true">' + html + '</div></div>';
    var veil = $('[data-veil]', root);
    veil.addEventListener('click', function (ev) { if (ev.target === veil) closeModal(); });
    document.addEventListener('keydown', escClose);
    wire($('.modal-box', root));
    var first = $('.modal-box button, .modal-box [href], .modal-box input, .modal-box select', root);
    if (first) first.focus();
  }
  function escClose(ev) { if (ev.key === 'Escape') closeModal(); }
  function closeModal() {
    if (W.closeModal) { try { W.closeModal(); } catch (e) { /* ignore */ } }
    var root = document.getElementById('modalRoot');
    if (root) root.innerHTML = '';
    document.removeEventListener('keydown', escClose);
  }
  function fly(el) { if (W.flyToBag && el) { try { W.flyToBag(el); } catch (e) { /* ignore */ } } }
  function odo(el, val) {
    if (!el) return;
    if (W.odometer) { try { W.odometer(el, val); return; } catch (e) { /* fall through */ } }
    el.textContent = fmt(val);
  }
  function isNum(n) { return typeof n === 'number' && isFinite(n); }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDaysISO(n, fromISO) {
    var d = fromISO ? new Date(fromISO + 'T00:00:00') : new Date();
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function workingAdd(n) { var d = new Date(); var added = 0; while (added < n) { d.setDate(d.getDate() + 1); if (d.getDay() !== 5) added++; } return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function daysLeft(dateStr) { return Math.ceil((new Date(dateStr + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 864e5); }
  function normPhone(p) { return String(p || '').replace(/[\s-]/g, ''); }
  function validBDPhone(p) { return /^(\+?880|0)1[3-9]\d{8}$/.test(normPhone(p)); }
  function validEmail(e) { return !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e).trim()); }
  function stars(r) { var f = Math.max(0, Math.min(5, Math.round(+r || 0))); return '★★★★★'.slice(0, f) + '☆☆☆☆☆'.slice(0, 5 - f); }

  /* ================= data accessors (defensive over DOLA.*) ================= */
  var DEF_STITCHING = { 'Kurti': 500, 'Three Piece': 900, 'Dress': 1200, 'Bridal': 2200, 'Other Custom Outfit': 2200 };
  var DEF_FABRICS = [
    { name: 'Cotton Lawn', price: 850, img: 'fabric-cotton', note: 'Soft, breathable everyday cotton' },
    { name: 'Linen', price: 1100, img: 'fabric-cotton', note: 'Washed linen, cool and structured' },
    { name: 'Georgette', price: 1300, img: 'fabric-georgette', note: 'Flowing drape with a soft sheen' },
    { name: 'Organza', price: 2100, img: 'fabric-organza', note: 'Light, crisp, delicate shimmer' },
    { name: 'Silk Jacquard', price: 2400, img: 'fabric-silk', note: 'Rich woven pattern, festive shine' },
    { name: 'Katan', price: 3800, img: 'fabric-silk', note: 'Handwoven silk for celebrations' },
    { name: 'Jamdani', price: 4600, img: 'fabric-jamdani', note: 'Dhakai handloom heritage weave' },
    { name: 'My own fabric', price: 0, img: 'fabric-cotton', note: 'We collect it at your visit' }
  ];
  var DEF_COLORS = [
    { name: 'Rose', hex: '#b76e79' }, { name: 'Emerald', hex: '#2f6b57' }, { name: 'Indigo', hex: '#34456f' },
    { name: 'Maroon', hex: '#7a2e3a' }, { name: 'Mustard', hex: '#c59a2f' }, { name: 'Ivory', hex: '#e8dcc4' },
    { name: 'Teal', hex: '#2c6e78' }, { name: 'Noir', hex: '#2a2522' }, { name: 'Sage', hex: '#8a9a7b' }, { name: 'Blush', hex: '#d9a79a' }
  ];
  var DEF_ZONES = ['Uttara', 'Gulshan', 'Banani', 'Baridhara', 'Bashundhara', 'Dhanmondi', 'Mohammadpur', 'Mirpur'];
  var DEF_AREAS = DEF_ZONES.concat(['Old Dhaka', 'Savar', 'Keraniganj', 'Outside Dhaka']);
  var DEF_SLOTS = ['10:00 – 11:30 AM', '12:00 – 1:30 PM', '3:00 – 4:30 PM', '5:00 – 6:30 PM'];
  var FLOWS = {
    custom: ['Confirmed', 'Measurement', 'Design Approval', 'Production', 'QC', 'Packaging', 'Delivery', 'Delivered'],
    ready: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered']
  };
  var FIELD_STEPS = ['Receive Assignment', 'Accept Assignment', 'Contact Customer', 'Confirm Appointment', 'Start Visit', 'Complete Measurement Form', 'Obtain Customer Approval', 'Submit Measurement', 'Complete Visit'];
  var MEASURE_GROUPS = {
    'Upper Body': ['Shoulder', 'Bust', 'Under Bust', 'Waist', 'Hip', 'Armhole', 'Sleeve Length', 'Sleeve Opening', 'Neck Width', 'Front Neck Depth', 'Back Neck Depth'],
    'Lower Body': ['Waist', 'Hip', 'Thigh', 'Knee', 'Ankle', 'Trouser Length', 'Inseam', 'Bottom Opening'],
    'Dress': ['Full Length', 'Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve', 'Neck']
  };
  var MEASURE_DEFAULTS = {
    'Upper Body.Shoulder': 14.5, 'Upper Body.Bust': 36, 'Upper Body.Under Bust': 31, 'Upper Body.Waist': 30, 'Upper Body.Hip': 39,
    'Upper Body.Armhole': 17, 'Upper Body.Sleeve Length': 21, 'Upper Body.Sleeve Opening': 9, 'Upper Body.Neck Width': 6.5,
    'Upper Body.Front Neck Depth': 7, 'Upper Body.Back Neck Depth': 5, 'Lower Body.Waist': 30, 'Lower Body.Hip': 39,
    'Lower Body.Thigh': 22, 'Lower Body.Knee': 15, 'Lower Body.Ankle': 10, 'Lower Body.Trouser Length': 38, 'Lower Body.Inseam': 28,
    'Lower Body.Bottom Opening': 13, 'Dress.Full Length': 46, 'Dress.Chest': 36, 'Dress.Waist': 30, 'Dress.Hip': 39,
    'Dress.Shoulder': 14.5, 'Dress.Sleeve': 20, 'Dress.Neck': 14
  };
  var SIZE_GUIDE = [
    { size: 'S', bust: 36, waist: 30, hip: 38, gbust: 38, gwaist: 32, ghip: 40 },
    { size: 'M', bust: 38, waist: 32, hip: 40, gbust: 40, gwaist: 34, ghip: 42 },
    { size: 'L', bust: 40, waist: 34, hip: 42, gbust: 42, gwaist: 36, ghip: 44 },
    { size: 'XL', bust: 42, waist: 36, hip: 44, gbust: 44, gwaist: 38, ghip: 46 }
  ];
  var MEASURE_STEPS = [
    ['Bust', 'Upper Body.Bust', 'Tape around the fullest part of the bust, level all around. Keep it snug, not tight.', 50, 30],
    ['Waist', 'Upper Body.Waist', 'Around the natural waist — the narrowest point. Keep one finger loose.', 50, 46],
    ['Hip', 'Upper Body.Hip', 'Around the fullest part of the hips, feet together.', 50, 60],
    ['Shoulder', 'Upper Body.Shoulder', 'From one shoulder point to the other, across the back.', 50, 18],
    ['Sleeve Length', 'Upper Body.Sleeve Length', 'Shoulder point to wrist, arm slightly bent.', 74, 40],
    ['Armhole', 'Upper Body.Armhole', 'Around the armhole where the sleeve joins.', 68, 26],
    ['Full Length', 'Dress.Full Length', 'Shoulder point down to where you want the outfit to end.', 50, 84],
    ['Thigh', 'Lower Body.Thigh', 'Around the fullest part of the thigh (for salwar / trousers).', 44, 70]
  ];

  function products() { var p = G('PRODUCTS', []); return Array.isArray(p) ? p : []; }
  function productOf(id) { return products().filter(function (p) { return String(p.id) === String(id); })[0] || null; }
  function designs() { var d = G('DESIGNS', []); return Array.isArray(d) ? d : []; }
  function designOf(id) { return designs().filter(function (d) { return String(d.id) === String(id); })[0] || null; }
  function fabrics() {
    var f = G('FABRICS', null);
    if (Array.isArray(f) && f.length) return f.map(function (x) { return typeof x === 'string' ? { name: x, price: 0, img: 'fabric-cotton', note: '' } : x; });
    if (f && typeof f === 'object') return Object.keys(f).map(function (k) { return { name: k, price: +f[k] || 0, img: 'fabric-cotton', note: '' }; });
    return DEF_FABRICS;
  }
  function fabricOf(name) { var f = fabrics().filter(function (x) { return x.name === name; })[0]; return f || fabrics()[0] || DEF_FABRICS[0]; }
  function fabricByIdOrName(v) {
    var f = fabrics().filter(function (x) { return x.id === v || x.name === v; })[0];
    return f || fabrics()[0] || DEF_FABRICS[0];
  }
  /* true cloth close-ups per fabric (v7: fabric cards show fabric, not faces) */
  var FABRIC_MACRO = { jamdani: 'macro-jamdani', 'silk-jacquard': 'macro-jacquard', 'cotton-lawn': 'macro-cotton', georgette: 'macro-georgette', organza: 'macro-organza', katan: 'macro-katan', linen: 'macro-linen', 'own-fabric': 'macro-own' };
  function fabricMacroKey(f) { return (f && FABRIC_MACRO[f.id]) || 'macro-cotton'; }
  /* Colours that have a matching garment photo — the only colours a selector
     may offer, so a colour name can never disagree with the picture. */
  function imagedColors(p) {
    if (!p) return [];
    var all = (p.colors || []).map(function (c) { return typeof c === 'string' ? { name: c, hex: '' } : c; });
    if (p.colorImgs && typeof p.colorImgs === 'object') {
      var imaged = all.filter(function (c) { return p.colorImgs[c.name]; });
      if (imaged.length) return imaged;
    }
    if (p.imgColor) {
      var one = all.filter(function (c) { return c.name === p.imgColor; });
      if (one.length) return one;
    }
    return all.slice(0, 1);
  }
  function defaultColorOf(p) {
    var list = imagedColors(p);
    if (p && p.imgColor && list.some(function (c) { return c.name === p.imgColor; })) return p.imgColor;
    return list.length ? list[0].name : '';
  }
  function colorImgKey(p, colorName) {
    if (p && p.colorImgs && p.colorImgs[colorName]) return safeKey(p.colorImgs[colorName]);
    return imgKeyOf(p);
  }
  /* Itemised design line: premium may be negative (sir price below stitching
     + fabric); show it honestly as a design saving so lines always sum. */
  function premiumLine(prem) {
    if (!prem) return '';
    if (prem > 0) return '<div class="sum-line"><span>Design &amp; finishing</span><b>' + fmt(prem) + '</b></div>';
    return '<div class="sum-line"><span>Design saving</span><b>−' + fmt(-prem) + '</b></div>';
  }
  function stitching() { var s = G('STITCHING', null); return (s && typeof s === 'object' && !Array.isArray(s)) ? s : DEF_STITCHING; }
  function options() {
    var o = G('OPTIONS', {}) || {};
    return {
      sizes: o.sizes || ['S', 'M', 'L', 'XL'],
      colors: o.colors || DEF_COLORS,
      necklines: o.necklines || [{ name: 'Round', add: 0 }, { name: 'V-neck', add: 0 }, { name: 'Boat', add: 0 }, { name: 'Band collar', add: 100 }],
      sleeves: o.sleeves || [{ name: 'Full', add: 150 }, { name: 'Three-quarter', add: 0 }, { name: 'Half', add: 0 }, { name: 'Sleeveless', add: -100 }],
      lengths: o.lengths || [{ name: 'Hip length', add: 0 }, { name: 'Knee length', add: 0 }, { name: 'Calf length', add: 100 }, { name: 'Floor length', add: 200 }],
      customFitFee: o.customFitFee != null ? o.customFitFee : 500,
      delivery: o.delivery || { inside: 80, outside: 150, freeAbove: 5000 },
      visitFee: o.visitFee || { home: 200, existing: 0, outlet: 0, self: 0 },
      studio: o.studio || {
        buttons: [{ name: 'Standard', add: 0 }, { name: 'Pearl', add: 150 }, { name: 'Gold', add: 300 }],
        lining: [{ name: 'None', add: 0 }, { name: 'Cotton', add: 400 }, { name: 'Silk', add: 700 }],
        embroidery: [{ name: 'None', add: 0 }, { name: 'Light', add: 600 }, { name: 'Heavy', add: 1200 }],
        monogramFee: 250, monogramMax: 12
      },
      giftWrapFee: o.giftWrapFee != null ? o.giftWrapFee : 100,
      loyalty: o.loyalty || { earnPer: 100, redeemPoints: 100, redeemValue: 50, maxPct: 20 },
      bundles: o.bundles || {},
      payMethods: o.payMethods || ['Cash on Delivery', 'bKash', 'Nagad', 'Card', 'Bank Transfer'],
      sizeGuide: o.sizeGuide || SIZE_GUIDE
    };
  }
  function coupons() { var c = G('COUPONS', []); return Array.isArray(c) ? c : []; }
  function zones() {
    var a = G('AREAS', null);
    if (a && !Array.isArray(a) && (a.home || a.zones)) return a.home || a.zones;
    if (Array.isArray(a) && a.length && typeof a[0] === 'object') return a.filter(function (x) { return x.home || x.visit; }).map(function (x) { return x.name; });
    return DEF_ZONES;
  }
  function allAreas() {
    var a = G('AREAS', null);
    if (a && !Array.isArray(a) && a.all) return a.all;
    if (Array.isArray(a) && a.length) return a.map(function (x) { return typeof x === 'string' ? x : x.name; });
    return DEF_AREAS;
  }
  function slots() { var s = G('SLOTS', null); return (Array.isArray(s) && s.length) ? s : DEF_SLOTS; }
  function roles() { var r = G('ROLES', []); return Array.isArray(r) ? r : []; }
  function roleLabel(id) { var r = roles().filter(function (x) { return x.id === id; })[0]; return r ? r.label : id; }
  function adminModules() {
    var m = G('ADMIN_MODULES', null);
    var def = [
      ['dashboard', 'Dashboard', 'Overview'], ['customers', 'Customer Management', 'Customers'], ['bookings', 'Booking Management', 'Customers'],
      ['assignment', 'Staff Assignment', 'Customers'], ['measurements', 'Measurement Management', 'Customers'], ['products', 'Product Management', 'Catalogue'],
      ['categories', 'Category Management', 'Catalogue'], ['designs', 'Design Gallery Management', 'Catalogue'], ['orders', 'Order Management', 'Fulfilment'],
      ['production', 'Production Management', 'Fulfilment'], ['inventory', 'Inventory Management', 'Fulfilment'], ['suppliers', 'Supplier Management', 'Fulfilment'],
      ['delivery', 'Delivery Management', 'Fulfilment'], ['finance', 'Finance Management', 'Money'], ['expenses', 'Expense Management', 'Money'],
      ['marketing', 'Marketing Management', 'Growth'], ['reports', 'Reports & Analytics', 'Growth'], ['reviews', 'Reviews Management', 'Growth'],
      ['content', 'Website Content & SEO', 'Growth'], ['roles', 'Role & Permission Management', 'System'], ['settings', 'System Settings', 'System']
    ];
    var src = (Array.isArray(m) && m.length) ? m : def;
    return src.map(function (x) {
      if (Array.isArray(x)) return { id: x[0], label: x[1] || x[0], group: x[2] || 'Admin' };
      return { id: x.id, label: x.label || x.name || x.id, group: x.group || 'Admin' };
    });
  }
  function blogPosts() {
    var b = G('BLOG', []);
    if (b && !Array.isArray(b) && Array.isArray(b.posts)) b = b.posts;
    return (Array.isArray(b) ? b : []).map(function (p) {
      return { slug: p.slug || p.id, title: p.title || 'Untitled', tag: p.tag || p.category || 'Journal', date: p.date || '', img: p.img || p.image || 'blog-eid', body: Array.isArray(p.body) ? p.body : [String(p.body || p.excerpt || '')] };
    });
  }
  function faqs() {
    var f = G('FAQS', []);
    return (Array.isArray(f) ? f : []).map(function (x) { return { q: x.q || x.question || '', a: x.a || x.answer || '' }; }).filter(function (x) { return x.q; });
  }
  function policyOf(key) {
    var p = G('POLICIES', {}) || {};
    var pg = p[key] || p[key.replace('-', '_')] || null;
    if (!pg) return null;
    var secs = (pg.sections || []).map(function (s) {
      if (Array.isArray(s)) return [s[0], s[1]];
      return [s.title || s.h || '', s.body || s.text || s.p || ''];
    });
    return { title: pg.title || key, intro: pg.intro || pg.lead || '', sections: secs };
  }
  function reviews() { var r = G('REVIEWS', []); return Array.isArray(r) ? r : []; }
  function publishedReviews(pid) {
    return reviews().filter(function (r) {
      var pub = !r.status || /publish/i.test(String(r.status));
      return pub && (pid == null || String(r.productId || r.pid) === String(pid));
    });
  }
  function ratingOf(pid) {
    var rs = publishedReviews(pid);
    if (!rs.length) return { avg: 0, count: 0, list: [] };
    var sum = rs.reduce(function (a, r) { return a + (+r.rating || 0); }, 0);
    return { avg: sum / rs.length, count: rs.length, list: rs };
  }
  function outlet() {
    var o = G('OUTLET', {}) || {};
    return {
      name: o.name || 'Dola Fashion flagship outlet',
      place: o.place || o.address || 'Jamuna Future Park, Kuril, Dhaka',
      hours: o.hours || 'Daily 11:00 AM – 8:00 PM (closed on the mall’s weekly holiday)',
      maps: o.maps || 'https://www.google.com/maps/search/?api=1&query=Jamuna+Future+Park+Kuril+Dhaka',
      phone: o.phone || '+880 1892-580609',
      tel: o.tel || 'tel:+8801892580609',
      wa: o.wa || o.whatsapp || 'https://wa.me/8801892580609',
      instagram: o.instagram || 'https://www.instagram.com/dolafashion.bd'
    };
  }
  function flows() {
    var t = G('TRACKING', null);
    if (t && t.custom && t.ready) return t;
    if (t && t.flows) return t.flows;
    return FLOWS;
  }
  function collectionsData() {
    var c = G('COLLECTIONS', null);
    var def = {
      eid: { title: 'Eid Collection', orderBy: '2027-03-05', hero: 'life-eid', note: 'Demo order-by date for this prototype.' },
      boishakh: { title: 'Pohela Boishakh Collection', orderBy: '2027-04-05', hero: 'life-office', note: 'Demo order-by date for this prototype.' }
    };
    if (c && typeof c === 'object' && !Array.isArray(c)) return Object.assign(def, c);
    return def;
  }
  function saleOf(p) {
    if (!p) return 0;
    if (isNum(p.salePrice)) return Math.round(p.salePrice);
    if (W.salePrice) { try { var v = W.salePrice(p); if (isNum(v)) return v; } catch (e) { /* local */ } }
    return Math.round((+p.price || 0) * (1 - (+p.discount || 0) / 100));
  }
  function isMade(p) { return !!(p && (p.madeToOrder || p.category === 'Custom Outfits')); }
  function stockOf(p, size) {
    if (!p || !p.stock) return 5;
    var v = p.stock[size];
    return v == null ? 5 : +v;
  }
  function deliveryLabel(p, size) {
    if (size === 'Custom Fit' || isMade(p)) return { text: 'Made to order · 7–14 working days', made: true };
    return { text: 'Ready stock · 2–4 working days', made: false };
  }
  function deliveryEstimate(area, made) {
    var lo = made ? 7 : 2, hi = made ? 14 : 4, extra = area === 'outside' ? 2 : 0;
    return { from: workingAdd(lo + extra), to: workingAdd(hi + extra), text: workingAdd(lo + extra) + ' – ' + workingAdd(hi + extra) + ' (' + (made ? 'made to order' : 'ready stock') + ', demo estimate)' };
  }
  function demoCustomer() {
    var s = S();
    if (s.customer && s.customer.name) return s.customer;
    var d = G('DEMO_CUSTOMER', null);
    if (d && d.name) return d;
    return { id: 'C-1001', name: 'Nusrat Jahan', phone: '01700010000', email: 'nusrat@example.com', area: 'Gulshan', loyaltyPoints: 120, fitPrefs: { fit: 'Regular Fit', sleeve: 'Three-quarter', note: 'Keep side slits modest.' } };
  }
  function isCustomer() { return S().role === 'customer'; }
  var ADMIN_ROLES = ['super-admin', 'ops-manager', 'store-manager', 'production-manager', 'accountant', 'marketing', 'support', 'tailor', 'qc', 'delivery'];
  function isAdminRole() { return ADMIN_ROLES.indexOf(S().role) !== -1; }
  function loyaltyBalance() {
    var s = S();
    if (+s.loyaltyPoints > 0) return +s.loyaltyPoints;
    if (isCustomer()) return demoCustomer().loyaltyPoints || 120;
    return 0;
  }

  /* ================= math (single source: core outfitMath / bagTotals first) ================= */
  function styleAdj(sel) {
    var o = options();
    function add(list, name) { var x = list.filter(function (i) { return i.name === name; })[0]; return x ? (+x.add || 0) : 0; }
    return add(o.necklines, sel.neckline) + add(o.sleeves, sel.sleeve) + add(o.lengths, sel.length);
  }
  function studioTotal(studio) {
    var st = options().studio, s = studio || {};
    function add(list, name) { var x = (list || []).filter(function (i) { return i.name === name; })[0]; return x ? (+x.add || 0) : 0; }
    var mono = String(s.monogram || '').trim().slice(0, st.monogramMax || 12);
    var parts = { buttons: add(st.buttons, s.buttons || 'Standard'), lining: add(st.lining, s.lining || 'None'), embroidery: add(st.embroidery, s.embroidery || 'None'), monogram: mono ? (st.monogramFee || 250) : 0, monogramText: mono };
    parts.total = parts.buttons + parts.lining + parts.embroidery + parts.monogram;
    return parts;
  }
  function outfit(sel) {
    sel = sel || {};
    var rich = {
      designId: sel.designId || '', category: sel.category || 'Three Piece', fabric: sel.fabric || 'Cotton Lawn',
      neckline: sel.neckline || 'Round', sleeve: sel.sleeve || 'Three-quarter', length: sel.length || 'Knee length',
      color: sel.color || '', studio: sel.studio || {}, mode: sel.mode || 'outlet'
    };
    if (W.outfitMath) {
      try {
        var r = W.outfitMath(rich);
        if (r && (isNum(r.outfit) || isNum(r.total))) {
          var outTotal = isNum(r.outfit) ? r.outfit : r.total;
          var stC = +r.stitching || 0, fabC = (+r.fabric != null && r.fabric !== '') ? +r.fabric : (+r.fabricCost || 0);
          var adjC = +r.adj || 0, stuC = +r.studio || 0;
          /* core exposes the design premium (may be negative); fall back to
             deriving it so itemised lines always sum to the outfit total. */
          var prem = isNum(r.premium) ? r.premium : (rich.designId ? outTotal - stC - fabC - adjC - stuC : 0);
          return {
            stitching: stC, fabric: fabC, premium: prem,
            adj: adjC, studio: stuC, studioDetail: r.studioDetail || studioTotal(rich.studio),
            outfit: outTotal, design: r.design || (rich.designId ? designOf(rich.designId) : null)
          };
        }
      } catch (e) { /* local fallback below */ }
    }
    var fab = fabricOf(rich.fabric), adj = styleAdj(rich), st = studioTotal(rich.studio), stMap = stitching();
    var base;
    if (rich.designId && designOf(rich.designId)) {
      var d = designOf(rich.designId);
      var stitch = stMap[d.category] != null ? stMap[d.category] : (stMap['Other Custom Outfit'] || 2200);
      var dFab = fabricOf(d.fabric).price || 0;
      var premium = (+d.price || 0) - stitch - dFab;
      base = { stitching: stitch, fabric: +fab.price || 0, premium: premium, adj: adj, outfit: (+d.price || 0) + ((+fab.price || 0) - dFab) + adj, design: d };
    } else {
      var st2 = stMap[rich.category] != null ? stMap[rich.category] : 900;
      base = { stitching: st2, fabric: +fab.price || 0, premium: 0, adj: adj, outfit: st2 + (+fab.price || 0) + adj, design: null };
    }
    base.studio = st.total; base.studioDetail = st; base.outfit += st.total;
    return base;
  }
  function designFrom(d) {
    if (!d) return 0;
    if (W.designCardPrice) { try { var v = W.designCardPrice(d.id); if (isNum(v)) return v; } catch (e) { /* local */ } }
    var o = outfit({ designId: d.id, fabric: d.fabric, category: d.category, mode: 'outlet' });
    return o.outfit;
  }
  /* 50% advance: Bridal category only. A wedding-occasion Three Piece design
     (DL-DSN-101) must never trigger it. Mirrors core isBridal(). */
  function isBridalSel(sel) {
    var d = sel.designId ? designOf(sel.designId) : null;
    if (d) return d.category === 'Bridal';
    return sel.category === 'Bridal';
  }
  function bookingTotals(sel) {
    if (W.bookingMath) {
      try {
        var r = W.bookingMath(sel);
        if (r && isNum(r.total)) {
          var perP = +r.perPerson || +r.outfit || 0;
          var premB = isNum(r.premium) ? r.premium : (sel.designId ? perP - (+r.stitching || 0) - (+r.fabric || 0) - (+r.adj || 0) - (+r.studio || 0) : 0);
          return {
            stitching: +r.stitching || 0, fabric: +r.fabric || 0, premium: premB, adj: +r.adj || 0,
            studio: +r.studio || 0, studioDetail: r.studioDetail || studioTotal(sel.studio), outfit: +r.outfit || 0,
            perPerson: +r.perPerson || +r.outfit || 0, groupCount: +r.groupCount || 1, express: +r.express || 0,
            discount: +r.discount || 0, couponMsg: r.couponMsg || '',
            visit: +r.visit || 0, delivery: +r.delivery || 0, total: r.total, bridal: !!r.bridal,
            advance: +r.advance || 0, due: +r.due || (r.total - (+r.advance || 0)), deliveryDays: r.deliveryDays || '7–14 working days'
          };
        }
      } catch (e) { /* local fallback */ }
    }
    var o = options();
    var visit = (o.visitFee[sel.mode] != null ? o.visitFee[sel.mode] : (sel.mode === 'home' ? 200 : 0));
    var out = outfit(sel);
    var group = Math.min(6, Math.max(1, Math.round(sel.groupCount || 1)));
    var expressPer = sel.express ? Math.max(300, Math.round(out.stitching * 0.5)) : 0;
    var express = expressPer * group;
    var outfitTotal = out.outfit * group;
    var ce = couponEval(sel.coupon, outfitTotal + express);
    var afterDisc = outfitTotal + express - ce.discount;
    var delivery = sel.mode === 'outlet' ? 0 : (afterDisc >= o.delivery.freeAbove ? 0 : o.delivery.inside);
    var total = afterDisc + visit + delivery;
    var bridal = isBridalSel(sel);
    var advance = Math.min(total, bridal ? Math.round(total * 0.5) : (sel.payChoice === 'advance' ? 500 : 0));
    return {
      stitching: out.stitching, fabric: out.fabric, premium: out.premium, adj: out.adj, studio: out.studio,
      studioDetail: out.studioDetail, outfit: outfitTotal, perPerson: out.outfit, groupCount: group,
      express: express, expressPer: expressPer, discount: ce.discount, couponMsg: ce.msg,
      visit: visit, delivery: delivery, total: total,
      bridal: bridal, advance: advance, due: total - advance,
      deliveryDays: sel.express ? '4–7 working days (demo express)' : '7–14 working days'
    };
  }
  function couponEval(code, subtotal) {
    code = String(code || '').trim();
    if (!code) return { discount: 0, msg: '', coupon: null };
    var fns = ['checkCoupon', 'validateCoupon', 'couponCheck', 'applyCoupon'];
    for (var i = 0; i < fns.length; i++) {
      if (W[fns[i]]) {
        try {
          var r = W[fns[i]](code, subtotal);
          if (r && (isNum(r.discount) || r.msg || r.message)) return { discount: +r.discount || 0, msg: r.msg || r.message || '', coupon: r.coupon || null };
        } catch (e) { /* local fallback */ }
      }
    }
    var c = coupons().filter(function (x) { return String(x.code).toUpperCase() === code.toUpperCase(); })[0];
    if (!c) return { discount: 0, msg: 'This coupon code is not valid.', coupon: null };
    if (c.active === false) return { discount: 0, msg: 'This coupon is no longer active.', coupon: null };
    if (subtotal < (+c.min || 0)) return { discount: 0, msg: 'This coupon needs a minimum order of ' + fmt(c.min) + '.', coupon: null };
    var discount = c.kind === 'percent' ? Math.round(subtotal * (+c.value || 0) / 100) : (+c.value || 0);
    return { discount: discount, msg: 'Coupon applied: −' + fmt(discount), coupon: c };
  }
  function linePid(l) { return l.pid || l.productId || l.id; }
  function linePrice(l) {
    var p = productOf(linePid(l));
    if (p) return saleOf(p) + (l.size === 'Custom Fit' ? options().customFitFee : 0);
    if (l.designId || l.category) {
      /* Price design lines through core so the bag line always matches the
         checkout total (fabric resolved by id OR name, options included). */
      if (W.outfitMath) {
        try {
          var r = W.outfitMath({ designId: l.designId || '', category: l.category || 'Three Piece', fabricId: l.fabricId || l.fabric || '', fabric: fabricByIdOrName(l.fabricId || l.fabric).name, options: l.options || {}, size: l.size, mode: 'outlet', express: l.express, alteration: l.alteration });
          if (r && isNum(r.outfit)) return r.outfit;
        } catch (e) { /* local fallback below */ }
      }
      var o = outfit({ designId: l.designId || '', category: l.category || 'Three Piece', fabric: fabricByIdOrName(l.fabricId || l.fabric).name, options: l.options || {}, mode: 'outlet' });
      return o.outfit;
    }
    return +l.price || 0;
  }
  function lineInfo(l) {
    var p = productOf(linePid(l));
    if (p) return { name: p.name, img: imgKeyOf(p), sub: deliveryLabel(p, l.size).text, custom: false, href: B('product/' + encodeURIComponent(p.id) + '/') };
    var d = l.designId ? designOf(l.designId) : null;
    if (d) return { name: 'Custom ' + d.name, img: designImgKey(d), sub: 'Made to order · 7–14 working days', custom: true, href: B('designs/') };
    return { name: 'Custom ' + (l.category || 'outfit'), img: 'three-piece', sub: 'Made to order · 7–14 working days', custom: true, href: B('book/') };
  }
  function localTotals(area, couponCode) {
    var s = S(), o = options();
    var subtotal = s.bag.reduce(function (a, l) { return a + linePrice(l) * (+l.qty || 1); }, 0);
    var ce = couponEval(couponCode, subtotal);
    var bundle = 0;
    var ids = {};
    s.bag.forEach(function (l) { ids[linePid(l)] = true; });
    Object.keys(o.bundles || {}).forEach(function (pid) {
      var partners = o.bundles[pid] || [];
      if (ids[pid] && partners.every(function (id) { return ids[id]; })) {
        var sum = [pid].concat(partners).reduce(function (a, id) { var p = productOf(id); return a + (p ? saleOf(p) : 0); }, 0);
        bundle += sum - Math.round(sum * 0.95);
      }
    });
    var after = subtotal - ce.discount - bundle;
    var delivery = s.bag.length === 0 ? 0 : (area === 'inside' && after >= o.delivery.freeAbove ? 0 : (area === 'outside' ? o.delivery.outside : o.delivery.inside));
    var giftWrap = (s.giftWrap && s.bag.length) ? o.giftWrapFee : 0;
    var loyaltyDiscount = 0, loyaltyUsed = 0;
    if (s.useLoyalty && after > 0) {
      var units = Math.min(Math.floor(loyaltyBalance() / o.loyalty.redeemPoints), Math.floor(after * o.loyalty.maxPct / 100 / o.loyalty.redeemValue));
      loyaltyUsed = units * o.loyalty.redeemPoints;
      loyaltyDiscount = units * o.loyalty.redeemValue;
    }
    var payable = after - loyaltyDiscount + delivery + giftWrap;
    var giftApplied = 0, giftMsg = '', giftCard = null;
    var gcode = String(s.giftCardCode || '').trim().toUpperCase();
    if (gcode) {
      giftCard = (s.giftCards || []).filter(function (g) { return String(g.code).toUpperCase() === gcode; })[0] || null;
      if (!giftCard) giftMsg = 'This gift card code is not valid.';
      else if (giftCard.status !== 'Active' || (+giftCard.balance || 0) <= 0) giftMsg = 'This gift card has no balance left.';
      else { giftApplied = Math.min(+giftCard.balance, payable); giftMsg = 'Gift card applied: −' + fmt(giftApplied) + ' (balance left ' + fmt(giftCard.balance - giftApplied) + ')'; }
    }
    var total = payable - giftApplied;
    var bridalLine = s.bag.some(function (l) {
      var d = l.designId ? designOf(l.designId) : null;
      return (d && d.category === 'Bridal') || l.category === 'Bridal';
    });
    var advance = bridalLine ? Math.min(total, Math.round(total * 0.5)) : 0;
    return {
      subtotal: subtotal, discount: ce.discount, bundle: bundle, delivery: delivery, giftWrap: giftWrap,
      loyaltyDiscount: loyaltyDiscount, loyaltyUsed: loyaltyUsed, giftApplied: giftApplied, giftMsg: giftMsg,
      giftCard: giftApplied ? giftCard : null, total: total, couponMsg: ce.msg, coupon: ce.coupon,
      pointsEarn: Math.floor(total / o.loyalty.earnPer), afterDiscount: after,
      bridal: bridalLine, advance: advance, due: total - advance
    };
  }
  function totals(area, couponCode) {
    var s = S();
    s.checkoutArea = area; s.coupon = couponCode;
    var local = localTotals(area, couponCode);
    if (W.bagTotals) {
      try {
        var c = W.bagTotals();
        if (c && isNum(c.total) && isNum(c.subtotal)) {
          var t = {
            subtotal: c.subtotal, discount: +c.discount || 0, bundle: +c.bundleDiscount || +c.bundle || 0,
            delivery: c.delivery != null ? +c.delivery : (+c.deliveryFee || 0), total: c.total,
            couponMsg: c.couponMsg || local.couponMsg, coupon: local.coupon,
            giftWrap: 0, loyaltyDiscount: 0, loyaltyUsed: 0, giftApplied: 0, giftMsg: local.giftMsg, giftCard: local.giftCard,
            pointsEarn: isNum(c.pointsEarn) ? c.pointsEarn : local.pointsEarn, afterDiscount: c.subtotal - (+c.discount || 0) - (+c.bundleDiscount || 0),
            bridal: !!c.bridal, advance: +c.advance || 0, due: +c.due || (c.total - (+c.advance || 0))
          };
          if (c.giftWrap == null && local.giftWrap) { t.giftWrap = local.giftWrap; t.total += local.giftWrap; } else t.giftWrap = +c.giftWrap || 0;
          if (c.loyaltyDiscount == null && local.loyaltyDiscount) { t.loyaltyDiscount = local.loyaltyDiscount; t.loyaltyUsed = local.loyaltyUsed; t.total -= local.loyaltyDiscount; }
          if (c.giftApplied == null && local.giftApplied) { t.giftApplied = local.giftApplied; t.total -= local.giftApplied; }
          return t;
        }
      } catch (e) { /* local totals below */ }
    }
    return local;
  }
  function bagCount() { return S().bag.reduce(function (a, l) { return a + (+l.qty || 1); }, 0); }
  function addToBag(pid, size, color, qty, el) {
    var s = S(), p = productOf(pid);
    if (!p) return false;
    qty = Math.max(1, Math.min(10, +qty || 1));
    if (W.addToBag && W.addToBag !== addToBag) {
      try { W.addToBag({ pid: pid, size: size, color: color, qty: qty, options: { size: size } }); }
      catch (e) { /* manual fallback below */ }
    } else {
      var found = null;
      s.bag.forEach(function (l) { if (String(linePid(l)) === String(pid) && l.size === size && l.color === color) found = l; });
      if (found) found.qty = Math.min(10, (+found.qty || 1) + qty);
      else s.bag.push({ pid: pid, size: size, color: color, qty: qty, options: { size: size } });
    }
    persist(); counts(); fly(el);
    toast(p.name + ' added to bag', size + ' · ' + color + ' · Demo bag');
    return true;
  }
  function toggleWish(pid, el) {
    var s = S(), on;
    if (W.toggleWishlist) { try { on = !!W.toggleWishlist(pid); } catch (e) { on = null; } }
    if (on == null) {
      var i = s.wishlist.map(String).indexOf(String(pid));
      if (i >= 0) { s.wishlist.splice(i, 1); on = false; } else { s.wishlist.push(pid); on = true; }
    }
    persist(); counts();
    $$('[data-act="wish"][data-id="' + pid + '"]').forEach(function (b) {
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var lab = $('[data-wish-label]', b); if (lab) lab.textContent = on ? 'Saved' : 'Wishlist';
    });
    if (el) { el.classList.remove('heart-pop'); void el.offsetWidth; el.classList.add('heart-pop'); }
    if (on) confettiAt(el, 14);
    toast(on ? 'Saved to wishlist' : 'Removed from wishlist');
    return on;
  }
  function nextSeq() { var s = S(); s.seq = (isNum(s.seq) ? s.seq : 7000) + 1; return s.seq; }
  function trackStage(o) {
    var f = flows(), flow = (o.type === 'custom' || o.kind === 'custom') ? f.custom : f.ready;
    var i = flow.indexOf(o.status);
    if (i < 0) i = /delivered/i.test(String(o.status || '')) ? flow.length - 1 : 0;
    return { flow: flow, i: i };
  }
  function orderPhone(o) { return normPhone(o.phone || o.customerPhone || (o.customer && o.customer.phone) || ''); }
  function findOrder(id, phone) {
    var oid = String(id || '').trim().toUpperCase(), ph = normPhone(phone);
    var list = S().orders.filter(function (o) { return String(o.id || o.orderId || '').toUpperCase() === oid; });
    if (!list.length) return null;
    var o = list[0];
    var op = orderPhone(o);
    if (op && ph && op !== ph) return null;
    if (!op && ph && normPhone(demoCustomer().phone) !== ph && o.customerId !== 'GUEST') return null;
    return o;
  }

  /* ================= shared components ================= */
  var KIND_IMG = { 'three-piece': 'three-piece', 'kurti': 'kurti', 'dress': 'gown', 'gown': 'gown', 'coat': 'product-coat', 'bag': 'product-tote', 'hijab': 'product-hijab' };
  function safeKey(k) { k = String(k || '').replace(/\.(webp|jpe?g|png)$/i, ''); return /^[a-z0-9][a-z0-9\-]*$/i.test(k) ? k : 'three-piece'; }
  function imgKeyOf(p) {
    if (!p) return 'three-piece';
    if (p.img) return safeKey(p.img);
    if (p.image) return safeKey(p.image);
    return KIND_IMG[p.kind] || 'three-piece';
  }
  function designImgKey(d) {
    if (!d) return 'three-piece';
    if (d.img) return safeKey(d.img);
    if (d.kind === 'gown') return d.id === 'DL-DSN-111' ? 'bridal' : 'gown';
    return KIND_IMG[d.kind] || 'three-piece';
  }
  function pic(key, alt, cls, w, h, eager) {
    key = safeKey(key);
    return '<span class="imgbox ' + esc(cls || '') + '"><picture>' +
      '<source srcset="' + B('assets/img/' + key + '-480.webp') + ' 480w, ' + B('assets/img/' + key + '.webp') + ' 900w" sizes="(max-width: 640px) 480px, 900px" type="image/webp">' +
      '<img class="demo-img" src="' + B('assets/img/' + key + '.jpg') + '" srcset="' + B('assets/img/' + key + '-480.jpg') + ' 480w, ' + B('assets/img/' + key + '.jpg') + ' 900w" sizes="(max-width: 640px) 480px, 900px" alt="' + esc(alt) + '" width="' + (w || 900) + '" height="' + (h || 1100) + '" loading="' + (eager ? 'eager' : 'lazy') + '" decoding="async" data-imgkey="' + esc(key) + '">' +
      '</picture><span class="demo-tag">Demo imagery</span></span>';
  }
  /* transparent hanger cutouts are PNG-only — never route them through pic() */
  function picPng(key, alt, cls) {
    key = safeKey(key);
    return '<span class="imgbox ' + esc(cls || '') + '"><img class="demo-img" src="' + B('assets/img/' + key + '.png') + '" alt="' + esc(alt) + '" width="700" height="900" loading="lazy" decoding="async" data-imgkey="' + esc(key) + '"><span class="demo-tag">Demo imagery</span></span>';
  }
  function page(name, inner) {
    var s = S();
    var cls = 'page' + (s.settings.reducedMotion ? ' rm' : '') + (s.settings.lowData ? ' low-data' : '');
    return '<main class="' + cls + '" data-page="' + esc(name) + '"><div class="wrap">' + inner + '</div></main>';
  }
  function head(eyebrow, titleHTML, sub) {
    return '<div class="sec-head rv"><span class="eyebrow">' + esc(eyebrow) + '</span>' +
      '<h1 class="h-display h-1">' + titleHTML + '</h1>' +
      (sub ? '<p class="lead">' + esc(sub) + '</p>' : '') + '</div>';
  }
  /* One discount badge only: cards show it on the photo, the product page
     shows it beside the price. priceHTML itself never adds a second one. */
  function priceHTML(p) {
    var sale = saleOf(p);
    if (p.discount) return '<span class="price"><s>' + fmt(p.price) + '</s>' + fmt(sale) + '</span>';
    return '<span class="price">' + fmt(sale) + '</span>';
  }
  function saleBadge(p) {
    return p.discount ? ' <span class="badge badge-sale">Save ' + esc(p.discount) + '%</span>' : '';
  }
  function ratingHTML(pid, compact) {
    var r = ratingOf(pid);
    if (!r.count) return compact ? '' : '<span class="p-rating muted">No reviews yet</span>';
    return '<span class="p-rating"><span class="stars" aria-hidden="true">' + stars(r.avg) + '</span> ' + r.avg.toFixed(1) + ' (' + r.count + ' review' + (r.count > 1 ? 's' : '') + ')</span>';
  }
  function heartBtn(pid, label) {
    var on = S().wishlist.map(String).indexOf(String(pid)) !== -1;
    return '<button type="button" class="heart-btn icon-btn' + (on ? ' is-on' : '') + '" data-act="wish" data-id="' + esc(pid) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + (on ? 'Remove from wishlist' : 'Save to wishlist') + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-9-9c-1.2-2.8.6-6 3.6-6C9 5 12 8 12 8s3-3 5.4-3C20.4 5 22.2 8.2 21 11c-2 4.5-9 9-9 9z" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>' +
      (label ? '<span data-wish-label>' + (on ? 'Saved' : 'Wishlist') + '</span>' : '') + '</button>';
  }

  /* ---- v6 additions ---- */
  function stockTotal(p) { if (!p || !p.stock) return 99; return Object.keys(p.stock).reduce(function (a, k) { return a + (+p.stock[k] || 0); }, 0); }
  function confettiAt(el, count) {
    if (!W.ANIM || !W.ANIM.confetti) return;
    var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    W.ANIM.confetti({ count: count || 42, x: r ? r.left + r.width / 2 : undefined, y: r ? r.top + r.height / 2 : undefined });
  }
  function morphCheck(el) {
    if (!el) return;
    var old = el.innerHTML;
    el.classList.add('morph-check');
    el.innerHTML = '<span class="morph-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span> Added';
    setTimeout(function () { el.classList.remove('morph-check'); el.innerHTML = old; }, 1600);
  }
  function recordRecent(pid) {
    try {
      var s = S(); var r = Array.isArray(s.recentIds) ? s.recentIds.filter(function (x) { return String(x) !== String(pid); }) : [];
      r.unshift(pid); s.recentIds = r.slice(0, 8); persist();
    } catch (e) { /* decoration only */ }
  }
  function recentStripHTML(excludeId) {
    var ids = (S().recentIds || []).filter(function (id) { return String(id) !== String(excludeId || ''); });
    var items = ids.map(productOf).filter(function (p) { return p && p.active !== false; }).slice(0, 6);
    if (!items.length) return '';
    return '<section class="recent-strip" aria-label="Recently viewed"><div class="sec-head"><span class="eyebrow">Picked up where you left off</span><h2 class="h-display h-2">Recently <em class="accent">viewed</em></h2></div><div class="rail">' + items.map(pCard).join('') + '</div></section>';
  }
  function checkDrawSVG() {
    return '<svg class="check-draw" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="40"/><path d="M26 43l11 11 21-24"/></svg>';
  }
  function pCard(p) {
    var d = deliveryLabel(p);
    return '<article class="card p-card rv">' +
      '<div class="p-media"><a href="' + B('product/' + encodeURIComponent(p.id) + '/') + '" aria-label="' + esc(p.name) + '">' + pic(imgKeyOf(p), p.name, 'p-img') + (p.backImg ? pic(safeKey(p.backImg), p.name + ' back view', 'p-img img-alt') : '') + '</a>' +
      (p.isBest ? '<span class="crown-tag"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 18h18l-1.5-9L14 13l-2-6-2 6-5.5-4z"/></svg>Bestseller</span>' : '') +
      '<span class="badge-stack">' + (p.isNew && !p.isBest ? '<span class="badge badge-new">New</span>' : '') + (p.discount ? '<span class="badge badge-off save-badge pop-in">−' + esc(p.discount) + '%</span>' : '') + '</span>' +
      heartBtn(p.id) +
      (!d.made && stockTotal(p) === 0 ? '<span class="soldout-stamp">Sold out</span>' : '') +
      '<button type="button" class="btn btn-gold btn-sm quick-add" data-act="quick" data-id="' + esc(p.id) + '"' + (!d.made && stockTotal(p) === 0 ? ' disabled aria-disabled="true"' : '') + '>Quick add</button></div>' +
      '<div class="p-body"><small class="p-cat">' + esc(displayCat(p)) + (p.collection ? ' · ' + esc(p.collection) : '') + '</small>' +
      '<h3 class="p-name"><a href="' + B('product/' + encodeURIComponent(p.id) + '/') + '">' + esc(p.name) + '</a></h3>' +
      '<div class="p-price">' + priceHTML(p) + '</div>' + ratingHTML(p.id, true) +
      '<div class="p-dots" aria-label="Colours with photos">' + imagedColors(p).map(function (c) {
        return '<span class="p-dot' + (c.name === p.imgColor ? ' is-on' : '') + '" data-hex="' + esc(c.hex || '') + '" title="' + esc(c.name) + '"></span>';
      }).join('') + '<small>Shown in ' + esc(p.imgColor || defaultColorOf(p)) + '</small></div>' +
      '<span class="badge ' + (d.made ? 'badge-made' : 'badge-ready') + '">' + esc(d.text) + '</span>' +
      (!d.made && stockTotal(p) === 0 ? ' <span class="stock-low soldout-txt">Sold out — join the waitlist in store</span>' : (!d.made && stockTotal(p) <= 5 ? ' <span class="stock-low">Only ' + stockTotal(p) + ' left</span>' : '')) +
      (d.made ? ' <span class="stamp-tag">Handmade to order</span>' : '') +
      '<div class="card-actions"><button type="button" class="btn btn-dark btn-sm" data-act="quick" data-id="' + esc(p.id) + '">Quick view</button>' +
      '<button type="button" class="btn btn-gold btn-sm" data-act="add" data-id="' + esc(p.id) + '"' + (!d.made && stockTotal(p) === 0 ? ' disabled aria-disabled="true"' : '') + '>Add to bag</button></div>' +
      '</div></article>';
  }
  function dCard(d, rail) {
    var o = outfit({ designId: d.id, fabric: d.fabric, category: d.category, mode: 'outlet' });
    return '<article class="card d-card rv' + (rail ? ' rail-card' : '') + '">' +
      '<div class="p-media"><button type="button" class="media-btn" data-act="design-open" data-id="' + esc(d.id) + '" aria-label="View ' + esc(d.name) + '">' + (rail && d.hangerImg ? picPng(safeKey(d.hangerImg), d.name + ' on a hanger', 'p-img') : pic(designImgKey(d), d.name, 'p-img')) + '</button></div>' +
      '<div class="p-body"><small class="p-cat">' + esc(d.id) + ' · ' + esc(d.category) + ' · ' + esc(d.occasion || '') + '</small>' +
      '<h3 class="p-name">' + esc(d.name) + '</h3>' +
      '<p class="p-sub">' + esc(d.fabric || '') + (d.color ? ' · ' + esc(d.color) : '') + (d.style ? ' · ' + esc(d.style) : '') + '</p>' +
      '<div class="p-price"><span class="price">from ' + fmt(o.outfit) + '</span></div>' +
      '<small class="price-note">Stitching ' + fmt(o.stitching) + ' + fabric ' + fmt(o.fabric) + (o.premium > 0 ? ' + design ' + fmt(o.premium) : o.premium < 0 ? ' − design saving ' + fmt(-o.premium) : '') + '</small>' +
      '<div class="card-actions"><a class="btn btn-gold btn-sm" href="' + B('book/') + '?design=' + encodeURIComponent(d.id) + '">Order this design</a>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="design-open" data-id="' + esc(d.id) + '">View</button></div>' +
      '</div></article>';
  }
  function postCard(p) {
    var words = p.body.join(' ').split(/\s+/).length;
    var mins = Math.max(1, Math.round(words / 180));
    return '<article class="card post-card rv"><a class="p-media" href="' + B('blog/' + encodeURIComponent(p.slug) + '/') + '">' + pic(p.img, p.title, 'p-img', 900, 650) + '</a>' +
      '<div class="p-body"><small class="p-cat">' + esc(p.tag) + ' · ' + esc(p.date) + ' · ' + mins + ' min read</small>' +
      '<h3 class="p-name"><a href="' + B('blog/' + encodeURIComponent(p.slug) + '/') + '">' + esc(p.title) + '</a></h3>' +
      '<p class="p-sub">' + esc(String(p.body[0] || '').slice(0, 120)) + '…</p>' +
      '<a class="btn btn-ghost btn-sm" href="' + B('blog/' + encodeURIComponent(p.slug) + '/') + '">Read</a></div></article>';
  }
  function trustStrip() {
    function item(icon, label, sub) {
      return '<span class="trust-item"><span class="trust-ic" aria-hidden="true">' + icon + '</span><span>' + label + '<small>' + sub + '</small></span></span>';
    }
    var ic = {
      ruler: '<svg viewBox="0 0 24 24" fill="none"><path d="M3 17 17 3l4 4L7 21H3v-4Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m8 16 1.5 1.5M11 13l1.5 1.5M14 10l1.5 1.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
      cash: '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="6" width="19" height="12" rx="2.5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.8"/></svg>',
      pin: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 21s-6.5-5.3-6.5-10.2A6.5 6.5 0 0 1 12 4.3a6.5 6.5 0 0 1 6.5 6.5C18.5 15.7 12 21 12 21Z" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10.8" r="2.2" stroke="currentColor" stroke-width="1.8"/></svg>',
      check: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5 5 6v5c0 4.6 3 7.7 7 9.5 4-1.8 7-4.9 7-9.5V6l-7-2.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m9 11.8 2.2 2.2L15.4 9.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      store: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 9.5 5.2 4h13.6L20 9.5a3.2 3.2 0 0 1-6.4 0 3.2 3.2 0 0 1-6.4 0A3.2 3.2 0 0 1 4 9.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M5.5 12.5V20h13v-7.5M9.5 20v-4h5v4" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
    };
    return '<div class="trust-strip rv">' +
      item(ic.ruler, 'Female home measurement', 'Verified staff · 8 Dhaka areas') +
      item(ic.cash, 'Cash on delivery', 'Pay when your parcel arrives') +
      item(ic.check, '7-point quality check', 'Checked before every dispatch') +
      item(ic.store, 'Jamuna Future Park outlet', 'Try fabrics & ready pieces') +
      '</div>';
  }
  function demoNote(txt) { return '<p class="demo-note"><span class="demo-tag">Demo</span> ' + esc(txt) + '</p>'; }
  function field(label, inner, errKey, hint) {
    var fid = '';
    if (errKey) {
      fid = 'f-' + String(errKey).replace(/[^a-zA-Z0-9_-]/g, '') + '-' + Math.random().toString(36).slice(2, 7);
      inner = inner.replace(/<(input|select|textarea)(\s|>)/, '<$1 id="' + fid + '" aria-describedby="' + fid + '-err"$2');
    }
    return '<div class="field"><label' + (fid ? ' for="' + fid + '"' : '') + '>' + esc(label) + '</label>' + inner +
      (hint ? '<small class="hint">' + esc(hint) + '</small>' : '') +
      (errKey ? '<small class="field-err" id="' + fid + '-err" data-err="' + esc(errKey) + '" role="alert"></small>' : '') + '</div>';
  }
  function fieldFloat(label, inner, errKey) {
    return '<div class="field float">' + inner + '<label>' + esc(label) + '</label>' +
      (errKey ? '<small class="field-err" data-err="' + esc(errKey) + '" role="alert"></small>' : '') + '</div>';
  }
  function honeypot() {
    return '<input class="hp" type="text" name="hp_field" tabindex="-1" autocomplete="off" aria-hidden="true">';
  }
  function setErr(form, errs) {
    $$('.field-err', form).forEach(function (e) { e.textContent = errs[e.getAttribute('data-err')] || ''; });
    $$('.input', form).forEach(function (i) {
      var bad = !!errs[i.name];
      i.classList.toggle('err', bad);
      if (bad) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid');
    });
    var first = Object.keys(errs)[0];
    if (first) {
      var f = form.querySelector('[name="' + (W.CSS && CSS.escape ? CSS.escape(first) : first) + '"]');
      if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { f.focus(); }, 150); }
      toast(errs[first]);
    }
    return !first;
  }
  function formVals(form) {
    var out = {};
    $$('input, select, textarea', form).forEach(function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox') out[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
      else out[el.name] = el.value;
    });
    return out;
  }
  function guard(form) {
    if (form.getAttribute('data-busy') === '1') return false;
    form.setAttribute('data-busy', '1');
    var btn = form.querySelector('[type="submit"]');
    if (btn) btn.disabled = true;
    setTimeout(function () { form.removeAttribute('data-busy'); if (btn) btn.disabled = false; }, 1200);
    return true;
  }
  function isBot(v) { return !!(v && v.hp_field); }
  function swatchRow(colors, sel, act) {
    return '<div class="swatch-row">' + colors.map(function (c) {
      var name = typeof c === 'string' ? c : c.name, hex = typeof c === 'string' ? '' : (c.hex || '');
      return '<button type="button" class="swatch' + (name === sel ? ' is-on' : '') + '" data-act="' + act + '" data-v="' + esc(name) + '" data-hex="' + esc(hex) + '" aria-label="' + esc(name) + '" aria-pressed="' + (name === sel ? 'true' : 'false') + '"></button>';
    }).join('') + '</div>';
  }
  function sizeChips(sel, act, p) {
    var o = options();
    var chips = o.sizes.map(function (z) {
      var out = p && stockOf(p, z) === 0;
      var low = p && stockOf(p, z) > 0 && stockOf(p, z) <= 3;
      return '<button type="button" class="chip' + (sel === z ? ' is-on' : '') + '" data-act="' + act + '" data-v="' + esc(z) + '"' + (out ? ' disabled' : '') + '>' + esc(z) + (out ? ' · out' : low ? ' · only ' + stockOf(p, z) + ' left' : '') + '</button>';
    }).join('');
    chips += '<button type="button" class="chip chip-custom' + (sel === 'Custom Fit' ? ' is-on' : '') + '" data-act="' + act + '" data-v="Custom Fit">Custom Fit +' + fmt(o.customFitFee) + '</button>';
    return '<div class="chip-row" data-size-row>' + chips + '</div>';
  }
  function sizeGuideHTML() {
    var g = options().sizeGuide;
    return '<div class="modal-pad"><button type="button" class="icon-btn modal-x" data-act="modal-close" aria-label="Close">✕</button>' +
      '<span class="eyebrow">Size guide</span><h2 class="h-display h-3">Find your <em class="accent">fit</em></h2>' +
      '<p>Body measurements (inches) and the garment measurements we cut to. Between sizes? Choose Custom Fit and we tailor to your saved measurements.</p>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Size</th><th>Bust</th><th>Waist</th><th>Hip</th><th>Garment bust</th><th>Garment waist</th><th>Garment hip</th></tr></thead><tbody>' +
      g.map(function (x) { return '<tr><td><b>' + esc(x.size) + '</b></td><td>' + x.bust + '</td><td>' + x.waist + '</td><td>' + x.hip + '</td><td>' + x.gbust + '</td><td>' + x.gwaist + '</td><td>' + x.ghip + '</td></tr>'; }).join('') +
      '</tbody></table></div><h3>How to measure</h3><ul class="plain-list"><li><b>Bust:</b> around the fullest part, tape level.</li><li><b>Waist:</b> around the natural waist, one finger loose.</li><li><b>Hip:</b> around the fullest part of the hips.</li><li><b>Sleeve:</b> shoulder point to wrist with arm slightly bent.</li></ul>' +
      '<p class="price-note">Slim fit adds about 2″ ease, regular 3–4″, loose 5″+. Demo model wears size M.</p>' +
      '<button type="button" class="btn btn-dark" data-act="modal-close">Close</button></div>';
  }
  function recommendSize(heightCm, weightKg, usual) {
    var h = +heightCm, w = +weightKg;
    if (!h || !w) return null;
    var bmi = w / Math.pow(h / 100, 2);
    var sizes = options().sizes, size = 'M';
    if (bmi < 19) size = 'S'; else if (bmi < 23) size = 'M'; else if (bmi < 27) size = 'L'; else size = 'XL';
    if (usual && sizes.indexOf(usual) !== -1) {
      var ui2 = sizes.indexOf(usual), si = sizes.indexOf(size);
      if (Math.abs(ui2 - si) >= 2) size = sizes[Math.round((ui2 + si) / 2)];
    }
    return { size: size, bmi: Math.round(bmi * 10) / 10 };
  }
  function sizeRecoHTML(p) {
    return '<div class="modal-pad"><button type="button" class="icon-btn modal-x" data-act="modal-close" aria-label="Close">✕</button>' +
      '<span class="eyebrow">Size helper</span><h2 class="h-display h-3">Find my <em class="accent">size</em></h2>' +
      '<p>Demo size guidance for <b>' + esc(p.name) + '</b> (' + esc(p.fitNote || 'True to size') + '). Between sizes? Custom Fit is tailored to your measurements.</p>' +
      '<form data-form="size-reco" data-id="' + esc(p.id) + '">' +
      field('Height (cm) *', '<input class="input" name="height" type="number" min="120" max="210" inputmode="numeric" maxlength="4">', 'height') +
      field('Weight (kg) *', '<input class="input" name="weight" type="number" min="30" max="180" inputmode="numeric" maxlength="4">', 'weight') +
      field('Usual size', '<select class="input" name="usual"><option value="">—</option>' + options().sizes.map(function (z) { return '<option>' + z + '</option>'; }).join('') + '</select>') +
      honeypot() + '<button type="submit" class="btn btn-gold">Recommend my size</button><div id="reco-out"></div></form></div>';
  }
  var Q = { pid: '', size: '', color: '' };
  function quickHTML(p) {
    Q = { pid: p.id, size: '', color: defaultColorOf(p) };
    var d = deliveryLabel(p);
    return '<div class="modal-pad quick"><button type="button" class="icon-btn modal-x" data-act="modal-close" aria-label="Close">✕</button>' +
      '<div class="quick-grid"><div data-q-media>' + pic(colorImgKey(p, Q.color), p.name, 'quick-img') + '</div><div>' +
      '<small class="p-cat">' + esc(p.category) + (p.collection ? ' · ' + esc(p.collection) : '') + '</small>' +
      '<h2 class="h-display h-3">' + esc(p.name) + '</h2>' + ratingHTML(p.id) +
      '<div class="p-price big">' + priceHTML(p) + saleBadge(p) + '</div>' +
      '<span class="badge ' + (d.made ? 'badge-made' : 'badge-ready') + '">' + esc(d.text) + '</span>' +
      '<p class="q-label">Colour: <b data-q-color-name>' + esc(Q.color) + '</b></p>' + swatchRow(imagedColors(p), Q.color, 'q-color') +
      '<p class="q-label">Size <button type="button" class="link-btn" data-act="size-guide">Size guide</button></p>' + sizeChips('', 'q-size', p) +
      '<small class="field-err" data-err="qsize" role="alert"></small>' +
      '<div class="card-actions"><button type="button" class="btn btn-gold" data-act="q-add" data-id="' + esc(p.id) + '">Add to bag</button>' +
      '<a class="btn btn-ghost" href="' + B('product/' + encodeURIComponent(p.id) + '/') + '">Full details</a></div>' +
      '</div></div></div>';
  }
  function designModalHTML(d) {
    var o = outfit({ designId: d.id, fabric: d.fabric, category: d.category, mode: 'outlet' });
    var bridal = d.category === 'Bridal';
    return '<div class="modal-pad quick"><button type="button" class="icon-btn modal-x" data-act="modal-close" aria-label="Close">✕</button>' +
      '<div class="quick-grid"><div>' + pic(designImgKey(d), d.name, 'quick-img arch') + '</div><div>' +
      '<small class="p-cat">' + esc(d.id) + ' · ' + esc(d.category) + ' · ' + esc(d.occasion || '') + '</small>' +
      '<h2 class="h-display h-3">' + esc(d.name) + '</h2>' +
      '<p>' + esc(d.style || '') + ' style in ' + esc(d.color || '') + ', made in ' + esc(d.fabric || '') + '. Made to your measurements in 7–14 working days.</p>' +
      '<div class="sum-box"><div class="sum-line"><span>Stitching</span><b>' + fmt(o.stitching) + '</b></div>' +
      '<div class="sum-line"><span>Fabric (' + esc(d.fabric || '') + ')</span><b>' + fmt(o.fabric) + '</b></div>' +
      premiumLine(o.premium) +
      '<div class="sum-line total"><span>From</span><b>' + fmt(o.outfit) + '</b></div>' +
      (bridal ? '<p class="advance-note">Bridal: 50% advance to start production. The rest is paid on delivery.</p>' : '<p class="advance-note">Start with a ৳500 booking advance, or pay in full on delivery.</p>') + '</div>' +
      '<div class="card-actions"><a class="btn btn-gold" href="' + B('book/') + '?design=' + encodeURIComponent(d.id) + '">Order this design</a>' +
      '<button type="button" class="btn btn-ghost" data-act="modal-close">Close</button></div>' +
      '</div></div></div>';
  }
  function accordion(items) {
    return items.map(function (f, i) {
      return '<div class="acc"><button type="button" data-act="acc-toggle" aria-expanded="false"><span>' + esc(f.q) + '</span><span class="chev" aria-hidden="true">▾</span></button>' +
        '<div class="acc-body"><div class="acc-in"><p>' + esc(f.a) + '</p></div></div></div>';
    }).join('');
  }
  function sumLines(t, area) {
    var o = options();
    var h = '<div class="sum-line"><span>Subtotal</span><b>' + fmt(t.subtotal) + '</b></div>';
    if (t.discount) h += '<div class="sum-line"><span>Coupon discount</span><b>−' + fmt(t.discount) + '</b></div>';
    if (t.bundle) h += '<div class="sum-line"><span>Bundle saving (−5%)</span><b>−' + fmt(t.bundle) + '</b></div>';
    if (t.loyaltyDiscount) h += '<div class="sum-line"><span>Loyalty (' + t.loyaltyUsed + ' pts)</span><b>−' + fmt(t.loyaltyDiscount) + '</b></div>';
    if (t.giftWrap) h += '<div class="sum-line"><span>Gift wrap</span><b>' + fmt(t.giftWrap) + '</b></div>';
    h += '<div class="sum-line"><span>Delivery (' + (area === 'outside' ? 'outside Dhaka' : 'inside Dhaka') + ')</span><b>' + (t.delivery === 0 ? 'Free' : fmt(t.delivery)) + '</b></div>';
    if (t.giftApplied) h += '<div class="sum-line"><span>Gift card</span><b>−' + fmt(t.giftApplied) + '</b></div>';
    h += '<div class="sum-line total"><span>Total</span><b data-total>' + fmt(t.total) + '</b></div>';
    if (t.advance) h += '<div class="sum-line advance"><span>Bridal advance (50%)</span><b>' + fmt(t.advance) + '</b></div>' +
      '<div class="sum-line"><span>Due on delivery</span><b>' + fmt(t.due) + '</b></div>';
    return h;
  }
  function freeShipBar(t, area) {
    var o = options(), th = o.delivery.freeAbove;
    if (area === 'outside') return '<p class="price-note">Free delivery applies inside Dhaka on orders ' + fmt(th) + '+.</p>';
    var pct = Math.min(100, Math.round(t.afterDiscount / th * 100));
    var left = Math.max(0, th - t.afterDiscount);
    if (left === 0) return '<div class="ship-unlock"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg> Free delivery unlocked inside Dhaka.</div>';
    return '<div class="ship-progress"><p>' + 'Add <b>' + fmt(left) + '</b> more for free delivery inside Dhaka.' + '</p>' +
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><span class="progress-fill" data-w="' + pct + '"></span></div></div>';
  }
  function timelineHTML(o) {
    var st = trackStage(o);
    var pct = st.flow.length > 1 ? Math.round(st.i / (st.flow.length - 1) * 100) : 0;
    return '<ol class="steps timeline-h">' + st.flow.map(function (s, k) {
      return '<li class="' + (k < st.i ? 'done' : k === st.i ? 'on' : '') + '"><span class="dot">' + (k < st.i ? '✓' : k + 1) + '</span><span class="step-name">' + esc(s) + '</span></li>';
    }).join('') + '</ol>' +
      '<div class="job-progress" role="img" aria-label="Progress ' + pct + ' percent"><span class="jp-bar"><i data-w="' + pct + '"></i></span><b>' + pct + '%</b></div>';
  }
  function orderCard(o, detail) {
    var items = (o.items || []).map(function (x) { return esc(x.name) + ' (' + esc(x.size || '') + ' × ' + (x.qty || 1) + ')'; }).join(', ');
    var due = (+o.total || 0) - (+o.paid || 0);
    var h = '<article class="card order-card rv"><div class="p-body">' +
      '<div class="order-head"><b>' + esc(o.id || o.orderId) + '</b><span class="badge badge-status">' + esc(o.status || '') + '</span></div>' +
      '<p>' + items + '</p>' +
      '<p class="price-note">' + esc(o.date || '') + ' · ' + esc(o.channel || 'Online') + ' · ' + esc(o.method || '') + ' · Total ' + fmt(o.total) + ' · Paid ' + fmt(o.paid) + (due > 0 ? ' · Due ' + fmt(due) : '') + ' · Demo order</p>' +
      timelineHTML(o);
    if (detail) {
      var couponOnly = Math.max(0, (+o.discount || 0) - (+o.bundleDiscount || 0) - (+o.loyaltyDiscount || 0));
      h += '<div class="sum-box"><div class="sum-line"><span>Subtotal</span><b>' + fmt(o.subtotal) + '</b></div>' +
        (couponOnly ? '<div class="sum-line"><span>Coupon discount</span><b>−' + fmt(couponOnly) + '</b></div>' : '') +
        (o.bundleDiscount ? '<div class="sum-line"><span>Bundle saving</span><b>−' + fmt(o.bundleDiscount) + '</b></div>' : '') +
        (o.loyaltyDiscount ? '<div class="sum-line"><span>Loyalty points</span><b>−' + fmt(o.loyaltyDiscount) + '</b></div>' : '') +
        (o.visitFee ? '<div class="sum-line"><span>Home visit</span><b>' + fmt(o.visitFee) + '</b></div>' : '') +
        (o.giftWrapFee ? '<div class="sum-line"><span>Gift wrap</span><b>' + fmt(o.giftWrapFee) + '</b></div>' : '') +
        '<div class="sum-line"><span>Delivery</span><b>' + fmt(o.deliveryFee) + '</b></div>' +
        (o.giftCardApplied ? '<div class="sum-line"><span>Gift card</span><b>−' + fmt(o.giftCardApplied) + '</b></div>' : '') +
        '<div class="sum-line total"><span>Total</span><b>' + fmt(o.total) + '</b></div></div>';
    }
    return h + '</div></article>';
  }
  function tbl(headers, rows) {
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.join('') : '<tr><td colspan="' + headers.length + '">No records.</td></tr>') + '</tbody></table></div>';
  }
  function barChart(data, label) {
    var max = Math.max.apply(null, data.map(function (d) { return +d[1] || 0; }).concat([1]));
    return '<div class="chart"><h3>' + esc(label) + '</h3><div class="bars">' + data.map(function (d) {
      var pct = Math.max(4, Math.round((+d[1] || 0) / max * 100));
      var lbl = String(d[0]); var mm = lbl.match(/^(\d{4})-(\d{2})$/);
      if (mm) lbl = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+mm[2] - 1] + ' ' + mm[1].slice(2);
      return '<div class="bar-col"><b class="bar-val">' + fmt(d[1]) + '</b><div class="bar" data-h="' + pct + '"></div><small>' + esc(lbl) + '</small></div>';
    }).join('') + '</div></div>';
  }
  function lastMonths(n) {
    var out = [], now = new Date();
    for (var i = n - 1; i >= 0; i--) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1); out.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); }
    return out;
  }
  function maskPhone(p) { p = String(p || ''); return p.length > 6 ? p.slice(0, 3) + '•••••' + p.slice(-3) : '•••'; }

  /* ================= SHOP ================= */
  var SHOP = { q: '', cat: 'All', type: 'all', sort: 'featured', size: '', color: '', max: 15000 };
  function shopColors() {
    var seen = {}, out = [];
    products().forEach(function (p) { (p.colors || []).forEach(function (c) { var n = c.name || c; if (!seen[n]) { seen[n] = 1; out.push({ name: n, hex: c.hex || '#b69560' }); } }); });
    return out;
  }
  function shopColorMatch(p, name) { return (p.colors || []).some(function (c) { return (c.name || c) === name; }); }
  function shopActiveCount() {
    var n = 0;
    if (SHOP.q) n++; if (SHOP.cat !== 'All') n++; if (SHOP.type !== 'all') n++;
    if (SHOP.size) n++; if (SHOP.color) n++; if (SHOP.max < 15000) n++;
    return n;
  }
  function displayCat(p) {
    if (p.category === 'Custom Outfits' && p.collection === 'Premium') return 'Bridal';
    if (/two-piece/i.test(p.name)) return 'Two Piece';
    return p.category;
  }
  function shopCats() {
    var cats = [];
    products().forEach(function (p) { var c = displayCat(p); if (c && cats.indexOf(c) === -1) cats.push(c); });
    return cats;
  }
  function shopCatMatch(p, c) { return displayCat(p) === c; }
  function shopBaseExcept(except) {
    var list = products().filter(function (p) { return p.active !== false; });
    if (except !== 'cat' && SHOP.cat !== 'All') list = list.filter(function (p) { return shopCatMatch(p, SHOP.cat); });
    if (except !== 'type' && SHOP.type === 'ready') list = list.filter(function (p) { return !isMade(p); });
    if (except !== 'type' && SHOP.type === 'made') list = list.filter(function (p) { return isMade(p); });
    if (except !== 'color' && SHOP.color) list = list.filter(function (p) { return shopColorMatch(p, SHOP.color); });
    if (SHOP.q) {
      var q = SHOP.q.toLowerCase();
      list = list.filter(function (p) {
        var colours = (p.colors || []).map(function (c) { return c.name || c; }).join(' ');
        return (p.name + ' ' + (p.fabric || '') + ' ' + p.category + ' ' + (p.collection || '') + ' ' + colours + ' ' + (p.sku || '')).toLowerCase().indexOf(q) !== -1;
      });
    }
    if (SHOP.size) list = list.filter(function (p) { return stockOf(p, SHOP.size) > 0; });
    list = list.filter(function (p) { return saleOf(p) <= SHOP.max; });
    return list;
  }
  function shopFiltered() {
    var list = shopBaseExcept(null);
    if (SHOP.sort === 'low') list.sort(function (a, b) { return saleOf(a) - saleOf(b); });
    else if (SHOP.sort === 'high') list.sort(function (a, b) { return saleOf(b) - saleOf(a); });
    else if (SHOP.sort === 'name') list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    else if (SHOP.sort === 'rating') list.sort(function (a, b) { return ratingOf(b.id).avg - ratingOf(a.id).avg; });
    return list;
  }
  function shopGridHTML() {
    var list = shopFiltered();
    if (!list.length) return '<p class="empty">No products match these filters. <button type="button" class="link-btn" data-act="shop-clear">Clear filters</button></p>';
    return '<div class="grid-cards">' + list.map(pCard).join('') + '</div>';
  }
  function shopChipsHTML() {
    /* contextual counts: each count applies the OTHER active filters,
       so a chip never promises results its combination cannot give */
    var catBase = shopBaseExcept('cat'), typeBase = shopBaseExcept('type'), colorBase = shopBaseExcept('color');
    function cnt(c) { return c === 'All' ? catBase.length : catBase.filter(function (p) { return shopCatMatch(p, c); }).length; }
    var ready = typeBase.filter(function (p) { return !isMade(p); }).length, made = typeBase.length - ready;
    function chip(act, v, label, on, extra) {
      return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-act="' + act + '" data-v="' + esc(v) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (extra || '') + label + '</button>';
    }
    return '<p class="filter-sub">Category</p><div class="chip-row" data-shop-cats>' + ['All'].concat(shopCats()).map(function (c) {
      return chip('shop-cat', c, esc(c) + ' <span class="n">' + cnt(c) + '</span>', SHOP.cat === c);
    }).join('') + '</div>' +
    '<p class="filter-sub">Type</p><div class="chip-row" data-shop-types>' +
    [['all', 'All pieces', typeBase.length], ['ready', 'Ready stock', ready], ['made', 'Made to order', made]].map(function (t) {
      return chip('shop-type', t[0], t[1] + ' <span class="n">' + t[2] + '</span>', SHOP.type === t[0]);
    }).join('') + '</div>' +
    '<p class="filter-sub">Colour</p><div class="chip-row" data-shop-colors>' +
    chip('shop-color', '', 'All colours', !SHOP.color) +
    shopColors().map(function (c) {
      var n = colorBase.filter(function (p) { return shopColorMatch(p, c.name); }).length;
      return chip('shop-color', c.name, esc(c.name) + ' <span class="n">' + n + '</span>', SHOP.color === c.name, '<span class="sw-dot" data-hex="' + esc(c.hex) + '" aria-hidden="true"></span>');
    }).join('') + '</div>';
  }
  function shopView(params) {
    if (params && params.cat && shopCats().concat(['All']).indexOf(params.cat) !== -1) SHOP.cat = params.cat;
    if (params && params.q != null) SHOP.q = String(params.q).slice(0, 60);
    var o = options();
    return page('shop',
      head('Shop', 'Ready &amp; made-to-order <em class="accent">pieces</em>', 'Every card says whether a piece is ready stock or made to order, and how long it takes.') +
      trustStrip() +
      '<div class="shop-layout">' +
      '<button type="button" class="btn btn-dark filter-fab" data-act="filters-open" aria-haspopup="dialog" aria-expanded="false" aria-controls="shopFilters">Filters &amp; search <span class="fab-n" data-fab-n hidden></span></button>' +
      '<div class="filters-scrim" data-act="filters-close" aria-hidden="true"></div>' +
      '<aside class="filters" id="shopFilters" aria-label="Shop filters" role="dialog" aria-modal="true">' +
      '<span class="filters-grab" aria-hidden="true"></span>' +
      '<div class="filters-head"><h2>Filters</h2><button type="button" class="icon-btn" data-act="filters-close" aria-label="Close filters">✕</button></div>' +
      field('Search', '<input class="input" type="search" name="q" value="' + esc(SHOP.q) + '" data-in="shop-q" placeholder="Search name or fabric" maxlength="60">') +
      '<div class="field"><div data-shop-chipwrap>' + shopChipsHTML() + '</div></div>' +
      '<div class="field"><label>Size in stock</label><div class="chip-row">' + o.sizes.map(function (z) {
        return '<button type="button" class="chip' + (SHOP.size === z ? ' is-on' : '') + '" data-act="shop-size" data-v="' + z + '" aria-pressed="' + (SHOP.size === z ? 'true' : 'false') + '">' + z + '</button>';
      }).join('') + '</div></div>' +
      field('Max price: ' + fmt(SHOP.max), '<input class="input range" type="range" min="450" max="15000" step="50" value="' + SHOP.max + '" data-in="shop-max" aria-label="Maximum price">') +
      field('Sort', '<select class="input" data-ch="shop-sort">' + [['featured', 'Featured'], ['low', 'Price: low to high'], ['high', 'Price: high to low'], ['name', 'Name'], ['rating', 'Rating']].map(function (s) {
        return '<option value="' + s[0] + '"' + (SHOP.sort === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
      }).join('') + '</select>') +
      '<div class="filters-foot"><button type="button" class="btn btn-ghost" data-act="shop-clear">Clear filters</button>' +
      '<button type="button" class="btn btn-gold filters-done" data-act="filters-close" data-show-results>Show ' + shopFiltered().length + ' results</button></div>' +
      '</aside>' +
      '<div class="shop-main"><p class="result-count" data-result-count>' + shopFiltered().length + ' products</p><div id="shopGrid">' + shopGridHTML() + '</div></div>' +
      '</div>' + recentStripHTML(''));
  }
  function refreshShop(fromSearch) {
    var grid = document.getElementById('shopGrid');
    if (grid) {
      var renderGrid = function () { grid.innerHTML = shopGridHTML(); grid.classList.remove('grid-anim'); void grid.offsetWidth; grid.classList.add('grid-anim'); wire(grid); if (W.ANIM) W.ANIM.init(document.getElementById('app')); revealFallback(); };
      if (fromSearch) renderGrid();
      else {
        grid.innerHTML = '<div class="grid-skel" aria-hidden="true">' + Array(6).fill('<div class="skel-card"><div class="sk-img"></div><div class="sk-line"></div><div class="sk-line"></div></div>').join('') + '</div>';
        setTimeout(renderGrid, 220);
      }
    }
    var n = shopFiltered().length;
    var rc = $('[data-result-count]');
    if (rc) rc.textContent = n + ' products';
    var sr = $('[data-show-results]');
    if (sr) sr.textContent = 'Show ' + n + ' results';
    var fn = $('[data-fab-n]');
    if (fn) { var ac = shopActiveCount(); fn.hidden = ac === 0; fn.textContent = ac ? String(ac) : ''; }
    var wrap = $('[data-shop-chipwrap]');
    if (wrap) {
      var ae = document.activeElement;
      var keepFocus = ae && wrap.contains(ae) ? { act: ae.getAttribute('data-act'), v: ae.getAttribute('data-v') } : null;
      wrap.innerHTML = shopChipsHTML(); wire(wrap);
      if (keepFocus && keepFocus.act) {
        var again = wrap.querySelector('[data-act="' + keepFocus.act + '"][data-v="' + (keepFocus.v || '') + '"]');
        if (again) again.focus();
      }
    }
    $$('[data-act="shop-size"]').forEach(function (b) { var on = b.getAttribute('data-v') === SHOP.size; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    paintDynamics(document);
    if (W.ANIM) W.ANIM.init(document.getElementById('app'));
    revealFallback();
  }
  /* ---- filters sheet behaviour (v7: modal, Esc, focus, swipe) ---- */
  var filtersReturnFocus = null;
  function filtersEls() {
    return {
      f: document.getElementById('shopFilters'),
      scrim: document.querySelector('.filters-scrim'),
      fab: document.querySelector('.filter-fab')
    };
  }
  function openFilters() {
    var e = filtersEls(); if (!e.f) return;
    filtersReturnFocus = document.activeElement;
    e.f.classList.add('open'); e.f.removeAttribute('inert'); e.f.setAttribute('aria-hidden', 'false');
    if (e.scrim) e.scrim.classList.add('on');
    if (e.fab) e.fab.setAttribute('aria-expanded', 'true');
    document.body.classList.add('sheet-open'); document.documentElement.classList.add('sheet-open');
    var close = e.f.querySelector('.filters-head .icon-btn');
    if (close) close.focus();
  }
  function closeFilters() {
    var e = filtersEls(); if (!e.f) return;
    e.f.classList.remove('open');
    if (window.innerWidth < 1024) { e.f.setAttribute('inert', ''); e.f.setAttribute('aria-hidden', 'true'); }
    if (e.scrim) e.scrim.classList.remove('on');
    if (e.fab) e.fab.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('sheet-open'); document.documentElement.classList.remove('sheet-open');
    if (filtersReturnFocus && filtersReturnFocus.focus) filtersReturnFocus.focus();
  }
  function initShopFilters() {
    var e = filtersEls(); if (!e.f) return;
    if (window.innerWidth < 1024) { e.f.setAttribute('inert', ''); e.f.setAttribute('aria-hidden', 'true'); }
    refreshShopBadgeOnly();
    /* Esc closes from anywhere while the sheet is open (chip re-renders
       can move focus out of the sheet) */
    document.addEventListener('keydown', function (ev) {
      var cur = filtersEls();
      if (ev.key === 'Escape' && cur.f && cur.f.classList.contains('open')) closeFilters();
    });
    e.f.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { closeFilters(); return; }
      if (ev.key !== 'Tab' || !e.f.classList.contains('open')) return;
      var focusables = e.f.querySelectorAll('button, input, select, [tabindex]');
      if (!focusables.length) return;
      var first = focusables[0], last = focusables[focusables.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    });
    /* swipe down on the sheet head closes it */
    var head = e.f.querySelector('.filters-head'), startY = null;
    if (head) {
      head.addEventListener('pointerdown', function (ev) { startY = ev.clientY; });
      head.addEventListener('pointermove', function (ev) { if (startY != null && ev.clientY - startY > 70) { startY = null; closeFilters(); } });
      head.addEventListener('pointerup', function () { startY = null; });
    }
    /* crossing to desktop clears sheet state */
    var mq = window.matchMedia('(min-width:1024px)');
    var onMq = function () {
      if (mq.matches) {
        e.f.classList.remove('open'); e.f.removeAttribute('inert'); e.f.removeAttribute('aria-hidden');
        if (e.scrim) e.scrim.classList.remove('on');
        document.body.classList.remove('sheet-open'); document.documentElement.classList.remove('sheet-open');
      } else if (!e.f.classList.contains('open')) { e.f.setAttribute('inert', ''); e.f.setAttribute('aria-hidden', 'true'); }
    };
    if (mq.addEventListener) mq.addEventListener('change', onMq);
    /* FAB hides while scrolling down, returns on scroll up */
    if (e.fab) {
      var lastY = window.scrollY;
      window.addEventListener('scroll', function () {
        if (!document.body.contains(e.fab)) return;
        var y = window.scrollY;
        e.fab.classList.toggle('fab-hide', y > lastY + 6 && y > 240);
        if (y < lastY - 6) e.fab.classList.remove('fab-hide');
        lastY = y;
      }, { passive: true });
    }
  }
  function refreshShopBadgeOnly() {
    var fn = $('[data-fab-n]');
    if (fn) { var ac = shopActiveCount(); fn.hidden = ac === 0; fn.textContent = ac ? String(ac) : ''; }
  }

  /* ================= PRODUCT ================= */
  var PS = { pid: '', size: '', color: '', qty: 1, view: 'front', area: 'inside' };
  function productViewsFor(p) {
    /* Front follows the selected colour's photo. Back appears only where a
       real back photo exists — never a different garment. Detail is a crop
       of this product's own front photo; Fabric close-up is a macro crop
       of this garment's own cloth (v7 image honesty). */
    var key = colorImgKey(p, PS.color || defaultColorOf(p));
    var detail = p.detailImg ? safeKey(p.detailImg) : 'detail-' + p.id;
    var fabKey = 'macro-prod-' + p.id;
    var views = [['front', key, 'Front']];
    if (p.backImg) views.push(['back', safeKey(p.backImg), 'Back']);
    views.push(['detail', detail, 'Detail'], ['fabric', fabKey, 'Fabric close-up']);
    return views;
  }
  function galleryThumbsHTML(p) {
    return productViewsFor(p).map(function (v) {
      return '<button type="button" class="thumb' + (PS.view === v[0] ? ' is-on' : '') + '" data-act="gal-view" data-v="' + v[0] + '" data-key="' + esc(v[1]) + '" aria-label="' + esc(v[2]) + ' view">' + pic(v[1], p.name + ' ' + v[2], 'thumb-img', 200, 240) + '<span>' + esc(v[2]) + '</span></button>';
    }).join('');
  }
  function completeLook(p) {
    var o = options(), ids = (o.bundles || {})[p.id] || [];
    var list = ids.map(productOf).filter(Boolean);
    if (!list.length) {
      var looks = G('LOOKS', []) || [];
      looks.forEach(function (L) {
        var items = (L.items || []).map(function (it) { return typeof it === 'string' ? it : (it.pid || it.id); });
        if (items.indexOf(p.id) !== -1) list = items.filter(function (id) { return id !== p.id; }).map(productOf).filter(Boolean);
      });
    }
    if (!list.length) list = products().filter(function (x) { return x.id !== p.id && x.category === 'Accessories'; }).slice(0, 2);
    if (!list.length) return '';
    var sum = saleOf(p) + list.reduce(function (a, x) { return a + saleOf(x); }, 0);
    var save = (W.DolaCore && W.DolaCore.bundleSaveFor) ? W.DolaCore.bundleSaveFor([p.id].concat(list.map(function (x) { return x.id; }))) : 0;
    var bundlePrice = sum - save;
    return '<div class="bundle-box rv"><h3>Complete the look' + (save ? ' <small>−5% bundle (demo)</small>' : '') + '</h3>' +
      '<div class="sum-line"><span>' + esc(p.name) + '</span><b>' + fmt(saleOf(p)) + '</b></div>' +
      list.map(function (x) { return '<div class="sum-line"><span>' + esc(x.name) + '</span><b>' + fmt(saleOf(x)) + '</b></div>'; }).join('') +
      '<div class="sum-line total"><span>' + (save ? 'Bundle price' : 'Together') + '</span><b>' + fmt(bundlePrice) + '</b></div>' +
      '<p class="price-note">' + (save ? 'You save ' + fmt(save) + ' with the bundle. ' : '') + 'This piece uses your chosen size; add-ons use M (change in bag).</p>' +
      '<button type="button" class="btn btn-gold" data-act="bundle-add" data-id="' + esc(p.id) + '">Add bundle to bag</button></div>';
  }
  function qaFor(p) {
    var qa = G('QA', null) || (G('TRACKING', {}) || {}).qa || null;
    var def = {
      'Three Piece': [['Is the dupatta included?', 'Yes, the dupatta is included with this three piece.'], ['Is the colour fast?', 'Yes, colours are tested for fastness before cutting.']],
      'Kurti': [['Does the cotton shrink after washing?', 'We pre-wash-test colours; expect minimal shrinkage with a gentle cold wash.'], ['Is the embroidery hand work?', 'This demo piece uses fine embroidery-style work; the live store lists the exact technique per piece.']],
      'Dresses': [['Can I order Custom Fit in this dress?', 'Yes — choose Custom Fit and we tailor to your measurements.'], ['Do you deliver outside Dhaka?', 'Yes, by courier in 3–5 working days for ready pieces.']],
      'Custom Outfits': [['How long does a custom gown take?', 'Made to order in 7–14 working days after design approval.'], ['Can I use my own fabric?', 'Yes — book with “My own fabric” and we collect it at your visit.']],
      'Accessories': [['Can I exchange this?', 'Ready items can be exchanged within 3 days, unused with tags.']]
    };
    var list = [];
    if (Array.isArray(qa)) list = qa.filter(function (q) { return (q.productId === p.id || q.category === p.category) && (!q.status || /publish/i.test(q.status)); }).map(function (q) { return [q.question, q.answer]; });
    if (!list.length) list = def[p.category] || def['Three Piece'];
    return list;
  }
  function productView(params) {
    var id = params && params.id;
    var p = productOf(id);
    if (!p || p.active === false) return notFoundView();
    PS = { pid: p.id, size: '', color: defaultColorOf(p), qty: 1, view: 'front', area: 'inside' };
    recordRecent(p.id);
    var r = ratingOf(p.id), views = productViewsFor(p), d = deliveryLabel(p), est = deliveryEstimate('inside', d.made);
    var related = products().filter(function (x) { return x.active !== false && x.id !== p.id && x.category === p.category; });
    if (related.length < 4) {
      products().filter(function (x) { return x.active !== false && x.id !== p.id && related.indexOf(x) === -1 && x.isBest; })
        .forEach(function (x) { if (related.length < 4) related.push(x); });
    }
    related = related.slice(0, 4);
    var qas = qaFor(p);
    var myPending = (S().myReviews || []).filter(function (x) { return x.productId === p.id; });
    var fab = fabricOf(/jamdani/i.test(p.fabric || '') ? 'Jamdani' : /jacquard/i.test(p.fabric || '') ? 'Silk Jacquard' : 'Cotton Lawn');
    return page('product',
      '<p class="crumbs"><a href="' + B('shop/') + '">Shop</a> / ' + esc(p.category) + ' / ' + esc(p.name) + '</p>' +
      '<div class="product-grid">' +
      '<div class="gallery"><div class="gallery-main" id="galleryMain">' + pic(views[0][1], p.name + ' front', 'gallery-img', 900, 1100, true) +
      '<button type="button" class="btn btn-ghost btn-sm zoom-btn" data-act="zoom">Zoom</button></div>' +
      '<div class="gallery-thumbs" data-gallery-thumbs>' + galleryThumbsHTML(p) + '</div>' +
      '<p class="price-note">Demo imagery — ' + (p.backImg ? 'front, back, detail and fabric views' : 'front, detail and fabric views') + '. Tap Zoom or hover to magnify on desktop. Demo model 5′6″ · wears size M.</p></div>' +
      '<div class="product-info">' +
      '<small class="p-cat">' + esc(displayCat(p)) + (p.collection ? ' · ' + esc(p.collection) : '') + '</small>' +
      '<h1 class="h-display h-1">' + esc(p.name) + '</h1>' + ratingHTML(p.id) +
      '<div class="p-price big">' + priceHTML(p) + saleBadge(p) + '</div>' +
      '<span class="badge ' + (d.made ? 'badge-made' : 'badge-ready') + '">' + esc(d.text) + '</span> <span class="badge badge-fit">' + esc(p.fitNote || 'True to size') + '</span>' +
      '<p>' + esc(p.description || (p.name + ' is cut for easy movement and finished in our own workshop. Colours are tested for fastness before cutting.')) + '</p>' +
      '<p class="q-label">Colour: <b data-p-color-name>' + esc(PS.color) + '</b></p>' + swatchRow(imagedColors(p), PS.color, 'p-color') +
      (imagedColors(p).length === 1 ? '<p class="price-note">Photographed in ' + esc(PS.color) + '. Ask us about other colours when you book a fitting.</p>' : '<p class="price-note">Tap a colour to see its photo.</p>') +
      '<p class="q-label">Size <button type="button" class="link-btn" data-act="size-guide">Size guide</button> <button type="button" class="link-btn" data-act="size-reco" data-id="' + esc(p.id) + '">Find my size</button></p>' +
      sizeChips('', 'p-size', p) + '<small class="field-err" data-err="psize" role="alert"></small>' +
      '<p class="price-note">Fit: ' + esc(p.fitNote || 'True to size') + '. Custom Fit adds ' + fmt(options().customFitFee) + ' and is made to your measurements in 7–14 working days.</p>' +
      '<div class="qty-row"><span class="q-label">Quantity</span><span class="qty"><button type="button" data-act="p-qty" data-d="-1" aria-label="Decrease quantity">−</button><b data-p-qty>1</b><button type="button" data-act="p-qty" data-d="1" aria-label="Increase quantity">+</button></span></div>' +
      '<div class="product-actions"><button type="button" class="btn btn-gold btn-lg" data-act="p-add" data-id="' + esc(p.id) + '">Add to bag</button>' +
      '<button type="button" class="btn btn-dark btn-lg" data-act="p-buy" data-id="' + esc(p.id) + '">Buy now</button>' + heartBtn(p.id, true) + '</div>' +
      '<div class="delivery-est"><p class="q-label">Delivery estimate</p><select class="input" data-ch="est-area"><option value="inside">Inside Dhaka</option><option value="outside">Outside Dhaka</option></select><p class="price-note" data-est-out>' + esc(est.text) + '</p></div>' +
      completeLook(p) +
      '<div class="acc-list">' +
      '<div class="acc open"><button type="button" data-act="acc-toggle" aria-expanded="true"><span>Delivery &amp; fitting</span><span class="chev" aria-hidden="true">▾</span></button><div class="acc-body"><div class="acc-in"><p>' + (d.made ? 'Made to order in 7–14 working days after design approval.' : 'Ready stock: dispatched in 2–4 working days.') + ' Inside Dhaka ' + fmt(options().delivery.inside) + ' (free on orders ' + fmt(options().delivery.freeAbove) + '+), outside Dhaka ' + fmt(options().delivery.outside) + '. Custom Fit pieces take 7–14 working days.</p></div></div></div>' +
      '<div class="acc"><button type="button" data-act="acc-toggle" aria-expanded="false"><span>Fabric &amp; care</span><span class="chev" aria-hidden="true">▾</span></button><div class="acc-body"><div class="acc-in"><p>' + esc(p.fabric || '') + '. ' + esc(p.care || 'Gentle hand wash in cold water. Dry in shade. Warm iron on the reverse side.') + '</p><p class="price-note">' + esc([fab.composition, fab.weight, fab.width].filter(Boolean).join(' · ')) + '</p></div></div></div>' +
      '<div class="acc"><button type="button" data-act="acc-toggle" aria-expanded="false"><span>Returns &amp; alteration</span><span class="chev" aria-hidden="true">▾</span></button><div class="acc-body"><div class="acc-in"><p>Ready items: exchange within 3 days, unused with tags. Custom Fit: free fit alteration within 7 days. Damaged or wrong items are picked up free. <a href="' + B('delivery-policy/') + '">Full policy</a></p></div></div></div>' +
      '</div></div></div>' + trustStrip() +
      '<section class="section-in"><h2 class="h-display h-2">Reviews' + (r.count ? ' (' + r.count + ')' : '') + '</h2>' + demoNote('Demo reviews for this prototype. The live store shows verified customer reviews only.') +
      (r.list.length ? r.list.map(function (rv) {
        var hk = String(rv.id || (p.id + ':' + rv.name));
        var hv = (S().helpfulReviews || {})[hk] || 0;
        var voted = !!(S().helpfulVoted || {})[hk];
        return '<article class="review-row"><div class="stars" aria-hidden="true">' + stars(rv.rating) + '</div><p>“' + esc(rv.text) + '”</p><small>' + esc(rv.name) + ' · ' + esc(rv.date || '') + ' · Demo review</small>' + (rv.reply ? '<p class="review-reply"><b>Dola Fashion:</b> ' + esc(rv.reply) + '</p>' : '') +
          '<p class="review-actions"><button type="button" class="btn btn-ghost btn-sm helpful-btn' + (voted ? ' is-on' : '') + '" data-act="review-helpful" data-k="' + esc(hk) + '" aria-pressed="' + (voted ? 'true' : 'false') + '">Helpful' + (hv ? ' · ' + hv : '') + '</button></p></article>';
      }).join('') : '<p>No reviews yet for this piece.</p>') +
      myPending.map(function (rv) { return '<article class="review-row pending"><div class="stars" aria-hidden="true">' + stars(rv.rating) + '</div><p>“' + esc(rv.text) + '”</p><small>' + esc(rv.name) + ' · Pending moderation (demo)</small></article>'; }).join('') +
      '<form class="review-form" data-form="review" data-id="' + esc(p.id) + '"><h3>Write a review</h3>' +
      field('Your name *', '<input class="input" name="name" maxlength="60" autocomplete="name">', 'name') +
      field('Rating *', '<select class="input" name="rating"><option value="">Choose</option><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select>', 'rating') +
      field('Review *', '<textarea class="input" name="text" rows="3" maxlength="600"></textarea>', 'text') +
      honeypot() + '<button type="submit" class="btn btn-dark">Submit review</button><p class="price-note">Reviews are checked before publishing.</p></form></section>' +
      '<section class="section-in"><h2 class="h-display h-2">Questions &amp; answers</h2>' +
      qas.map(function (q) { return '<div class="qa-item"><p><b>Q:</b> ' + esc(q[0]) + ' <small>· Demo Q&amp;A</small></p><p><b>A:</b> ' + esc(q[1]) + '</p></div>'; }).join('') +
      '<form class="qa-form" data-form="qa-ask" data-id="' + esc(p.id) + '"><h3>Ask a question</h3>' +
      field('Your name *', '<input class="input" name="name" maxlength="60">', 'name') +
      field('Question *', '<textarea class="input" name="question" rows="2" maxlength="300"></textarea>', 'question') +
      honeypot() + '<button type="submit" class="btn btn-dark">Ask (demo)</button><p class="price-note">Questions are answered by our team before publishing.</p></form></section>' +
      (related.length ? '<section class="section-in"><h2 class="h-display h-2">You may also like</h2><div class="grid-cards">' + related.map(pCard).join('') + '</div></section>' : '') +
      recentStripHTML(p.id) +
      '<div class="sticky-bar"><div class="sticky-info"><b>' + esc(p.name) + '</b><small data-sticky-hint>' + fmt(saleOf(p)) + ' · Choose a size</small></div><button type="button" class="btn btn-gold" data-act="p-add" data-id="' + esc(p.id) + '">Add to bag</button></div>');
  }
  function updateStickyHint() {
    var hint = $('[data-sticky-hint]');
    if (!hint) return;
    var p = productOf(PS.pid);
    if (!p) return;
    var price = saleOf(p) + (PS.size === 'Custom Fit' ? options().customFitFee : 0);
    hint.textContent = fmt(price) + ' · ' + PS.color + (PS.size ? ' · Size ' + PS.size : ' · Choose a size');
  }
  function gallerySet(key, label) {
    var main = document.getElementById('galleryMain');
    if (!main) return;
    var p = productOf(PS.pid);
    main.innerHTML = pic(key, (p ? p.name : '') + ' ' + label, 'gallery-img', 900, 1100, true) + '<button type="button" class="btn btn-ghost btn-sm zoom-btn" data-act="zoom">Zoom</button>';
    wire(main); initGallery();
  }
  function initGallery() {
    var main = document.getElementById('galleryMain');
    if (!main || main.__galWired) return;
    main.__galWired = true;
    main.addEventListener('mousemove', function (ev) {
      var img = $('img', main); if (!img) return;
      var r = main.getBoundingClientRect();
      var x = (ev.clientX - r.left) / r.width * 100, y = (ev.clientY - r.top) / r.height * 100;
      img.style.transformOrigin = x + '% ' + y + '%';
      img.style.transform = 'scale(1.7)';
    });
    main.addEventListener('mouseleave', function () { var img = $('img', main); if (img) img.style.transform = ''; });
  }

  /* ================= DESIGNS ================= */
  var DF = { cat: 'All', style: 'All', occasion: 'All', fabric: 'All' };
  function designsFiltered() {
    return designs().filter(function (d) {
      return d.active !== false &&
        (DF.cat === 'All' || d.category === DF.cat) &&
        (DF.style === 'All' || d.style === DF.style) &&
        (DF.occasion === 'All' || d.occasion === DF.occasion) &&
        (DF.fabric === 'All' || d.fabric === DF.fabric);
    });
  }
  function designsGridHTML() {
    var list = designsFiltered();
    if (!list.length) return '<p class="empty">No designs match these filters. <button type="button" class="link-btn" data-act="d-clear">Clear filters</button></p>';
    return '<div class="grid-cards">' + list.map(function (d) { return dCard(d); }).join('') + '</div>';
  }
  function designsView(params) {
    if (params && params.occasion) DF.occasion = params.occasion;
    if (params && params.cat) DF.cat = params.cat;
    var all = designs().filter(function (d) { return d.active !== false; });
    var cats = ['All', 'Three Piece', 'Kurti', 'Dress', 'Bridal', 'Other Custom Outfit'];
    function cnt(c) { return c === 'All' ? all.length : all.filter(function (d) { return d.category === c; }).length; }
    var styles = ['All'], occs = ['All'], fabs = ['All'];
    all.forEach(function (d) {
      if (d.style && styles.indexOf(d.style) === -1) styles.push(d.style);
      if (d.occasion && occs.indexOf(d.occasion) === -1) occs.push(d.occasion);
      if (d.fabric && fabs.indexOf(d.fabric) === -1) fabs.push(d.fabric);
    });
    return page('designs',
      head('Design gallery', 'Designs to <em class="accent">make yours</em>', 'Every card shows the full from-price: stitching + fabric + design. The booking total always matches.') +
      '<div class="filter-bar"><div class="chip-row" data-d-cats>' + cats.map(function (c) {
        return '<button type="button" class="chip' + (DF.cat === c ? ' is-on' : '') + '" data-act="d-cat" data-v="' + esc(c) + '">' + esc(c) + ' <span class="n">' + cnt(c) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="filter-selects">' +
      '<select class="input" data-ch="d-style" aria-label="Filter by style">' + styles.map(function (s) { return '<option value="' + esc(s) + '"' + (DF.style === s ? ' selected' : '') + '>' + (s === 'All' ? 'All styles' : esc(s)) + '</option>'; }).join('') + '</select>' +
      '<select class="input" data-ch="d-occasion" aria-label="Filter by occasion">' + occs.map(function (s) { return '<option value="' + esc(s) + '"' + (DF.occasion === s ? ' selected' : '') + '>' + (s === 'All' ? 'All occasions' : esc(s)) + '</option>'; }).join('') + '</select>' +
      '<select class="input" data-ch="d-fabric" aria-label="Filter by fabric">' + fabs.map(function (s) { return '<option value="' + esc(s) + '"' + (DF.fabric === s ? ' selected' : '') + '>' + (s === 'All' ? 'All fabrics' : esc(s)) + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="d-clear">Clear filters</button>' +
      '</div></div>' +
      '<section class="rack rv"><div class="rack-head"><h2 class="h-display h-3">The <em class="accent">rack</em></h2><p class="price-note">Swipe through the rail — tap a garment to see its full price.</p></div>' +
      '<div class="rail" data-rail>' + all.map(function (d) { return dCard(d, true); }).join('') + '</div></section>' +
      '<p class="result-count" data-d-count>' + designsFiltered().length + ' designs</p><div id="designsGrid">' + designsGridHTML() + '</div>');
  }
  function refreshDesigns() {
    var g = document.getElementById('designsGrid');
    if (g) { g.innerHTML = designsGridHTML(); wire(g); }
    var c = $('[data-d-count]'); if (c) c.textContent = designsFiltered().length + ' designs';
    $$('[data-act="d-cat"]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-v') === DF.cat); });
    if (W.ANIM) W.ANIM.init(document.getElementById('app'));
    revealFallback();
  }

  /* ================= DRESSMAKING ================= */
  var FQ = {};
  function fabricQuizHTML() {
    var done = FQ.feel && FQ.season && FQ.budget, rec = '';
    if (done) {
      var f = 'Cotton Lawn';
      if (FQ.feel === 'rich') f = FQ.budget === 'high' ? 'Katan' : 'Silk Jacquard';
      else if (FQ.feel === 'flowy') f = FQ.season === 'hot' ? 'Georgette' : 'Organza';
      else if (FQ.feel === 'heritage') f = 'Jamdani';
      else f = FQ.season === 'hot' ? 'Cotton Lawn' : 'Linen';
      var fab = fabricOf(f);
      rec = '<div class="note-box big"><h3>We suggest: ' + esc(fab.name) + ' — ' + fmt(fab.price) + '</h3><p>' + esc(fab.note || '') + '</p><a class="btn btn-gold" href="' + B('book/') + '?fabric=' + encodeURIComponent(fab.name) + '">Book with ' + esc(fab.name) + '</a></div>';
    }
    function row(key, label, opts) {
      return '<p class="q-label">' + label + '</p><div class="chip-row">' + opts.map(function (o) {
        return '<button type="button" class="chip' + (FQ[key] === o[0] ? ' is-on' : '') + '" data-act="fquiz" data-k="' + key + '" data-v="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    }
    return '<section class="section-in"><h2 class="h-display h-2">Fabric <em class="accent">quiz</em></h2><p>Three quick questions and we suggest a fabric.</p>' +
      row('feel', 'How should it feel?', [['soft', 'Soft &amp; breathable'], ['flowy', 'Flowy drape'], ['rich', 'Rich &amp; festive'], ['heritage', 'Handloom heritage']]) +
      row('season', 'Season?', [['hot', 'Hot days'], ['mild', 'Mild / evening']]) +
      row('budget', 'Fabric budget?', [['low', 'Under ৳1,500'], ['mid', '৳1,500–2,500'], ['high', 'Premium']]) +
      '<div data-fquiz-out>' + rec + '</div></section>';
  }
  function dressmakingView() {
    var st = stitching(), o = options();
    return page('dressmaking',
      head('Custom dressmaking', 'Stitched for <em class="accent">your</em> measurements', 'Choose a design and fabric, or bring your own. Female measurement staff visit your home in eight Dhaka areas.') +
      '<div class="two-col rv"><div>' + pic('story-measure', 'Home measurement visit', 'arch tall', 900, 1100) + '</div>' +
      '<div><h2 class="h-display h-2">How it <em class="accent">works</em></h2><ol class="steps-list">' +
      '<li><b>Book a visit</b> — home (' + fmt(o.visitFee.home) + '), existing measurement (free), or outlet (free).</li>' +
      '<li><b>Be measured</b> — a verified female specialist records your measurement points.</li>' +
      '<li><b>Approve the design</b> — see the fit preview and confirm before cutting.</li>' +
      '<li><b>Receive your outfit</b> — 8 tracked stages, delivered to your door.</li></ol>' +
      '<div class="card-actions"><a class="btn btn-gold" href="' + B('book/') + '">Book measurement</a><a class="btn btn-ghost" href="' + B('measure-guide/') + '">Measure guide</a></div></div></div>' +
      '<section class="section-in"><h2 class="h-display h-2">Open <em class="accent">prices</em></h2><div class="price-tables">' +
      '<div class="price-box card"><h3>Stitching (from)</h3>' + Object.keys(st).map(function (k) { return '<div class="sum-line"><span>' + esc(k) + '</span><b>' + fmt(st[k]) + '</b></div>'; }).join('') +
      '<p class="price-note">Bridal stitching is included in bridal design prices. Final price depends on design and fabric — always shown itemised before you confirm.</p></div>' +
      '<div class="price-box card"><h3>Fabric (full outfit)</h3>' + fabrics().map(function (f) { return '<div class="sum-line"><span>' + esc(f.name) + '</span><b>' + (f.price ? fmt(f.price) : 'Free') + '</b></div>'; }).join('') + '</div>' +
      '<div class="price-box card"><h3>Home visit areas (8)</h3>' + zones().map(function (z) { return '<div class="sum-line"><span>' + esc(z) + '</span><b>Visit ' + fmt(o.visitFee.home) + '</b></div>'; }).join('') +
      '<p class="price-note">Outside these areas? Book an outlet measurement at Jamuna Future Park — ready items deliver anywhere in Bangladesh.</p></div>' +
      '</div></section>' +
      '<section class="section-in"><div class="two-col"><div><h2 class="h-display h-2">Measure <em class="accent">yourself</em></h2>' +
      '<p>Eight measurements, one soft tape, about five minutes. Our guided measure flow walks you point by point, then recommends your size.</p>' +
      '<ul class="plain-list"><li>Bust, waist, hip, shoulder</li><li>Sleeve length, armhole, full length, thigh</li><li>Fit preference saved for every order</li></ul>' +
      '<a class="btn btn-dark" href="' + B('measure-guide/') + '">Open the measure guide</a></div>' +
      '<div>' + pic('story-measure', 'Self measurement at home', 'arch tall', 900, 1100) + '</div></div></section>' +
      fabricQuizHTML() +
      '<section class="section-in"><h2 class="h-display h-2">Questions</h2>' + accordion(faqs().slice(0, 6)) + '</section>');
  }

  /* ================= BOOK (7-step wizard) ================= */
  var BK = null;
  var BOOK_STEPS = ['Design', 'Fabric', 'Options', 'Measurements', 'Visit', 'Slot', 'Review'];
  function freshBook(patch) {
    var fp = isCustomer() ? (demoCustomer().fitPrefs || {}) : {};
    /* Default selection: the first Three Piece design. Its category is Three
       Piece, so the summary shows pay-on-delivery / optional ৳500 — the 50%
       bridal advance can only appear after choosing the Bridal category. */
    var defDesign = designs().filter(function (d) { return d.active !== false && d.category === 'Three Piece'; })[0] || designs()[0] || {};
    var b = {
      step: 1, category: 'Three Piece', designId: defDesign.id || '', designSource: 'gallery', designNote: '', uploadName: '',
      fabric: defDesign.fabric || 'Cotton Lawn', color: defDesign.color || 'Emerald', neckline: 'Round', sleeve: 'Three-quarter', length: 'Knee length', notes: '', coupon: '',
      studio: { buttons: 'Standard', lining: 'None', embroidery: 'None', monogram: '' },
      fitPref: fp.fit || 'Regular Fit', measures: {}, groupCount: 1, groupNames: [''], express: false,
      mode: 'home', name: '', phone: '', email: '', area: 'Gulshan', address: '', landmark: '',
      date: addDaysISO(1), slot: '', payChoice: 'delivery', method: 'Cash on Delivery', agree: false,
      videoConsult: false, swatchKit: false, done: null
    };
    if (patch) Object.keys(patch).forEach(function (k) { b[k] = patch[k]; });
    return b;
  }
  function bookInit(params) {
    var s = S();
    if (!BK) {
      BK = (s.bookDraft && typeof s.bookDraft === 'object' && s.bookDraft.step) ? Object.assign(freshBook(), s.bookDraft) : freshBook();
    }
    if (params && params.design && designOf(params.design)) {
      var d = designOf(params.design);
      BK.designId = d.id; BK.designSource = 'gallery'; BK.category = d.category; BK.fabric = d.fabric; BK.color = d.color || BK.color; BK.step = 1; BK.done = null;
    }
    if (params && params.fabric && fabrics().some(function (f) { return f.name === params.fabric; })) {
      BK.fabric = params.fabric; BK.step = 2; BK.done = null;
    }
    if (params && params.category && stitching()[params.category] != null) BK.category = params.category;
    /* Keep category and design in sync so a restored draft can never carry a
       bridal design under a non-bridal category (or the reverse). */
    if (BK.designSource === 'gallery' && BK.designId && designOf(BK.designId)) {
      BK.category = designOf(BK.designId).category;
    }
    if (typeof BK.coupon !== 'string') BK.coupon = '';
    saveBook();
  }
  function saveBook() { S().bookDraft = BK; persist(); }
  function slotState(date, idx) {
    var starts = [10, 12, 15, 17], now = new Date();
    if (!date || date < todayISO()) return 'past';
    if (date === todayISO() && now.getHours() >= starts[idx]) return 'past';
    var taken = S().bookings.some(function (b) { return b.date === date && b.slot === slots()[idx] && b.status !== 'Cancelled'; });
    return taken ? 'booked' : 'open';
  }
  function bookSummaryHTML() {
    var m = bookingTotals(BK);
    var d = BK.designId ? designOf(BK.designId) : null;
    var h = '<div class="sum-box book-sum"><h3>Your outfit</h3>' +
      '<p class="price-note">' + esc(BK.category) + (d ? ' · ' + esc(d.name) : '') + ' · ' + esc(BK.fabric) + ' · ' + esc(BK.color) + '</p>' +
      '<div class="sum-line"><span>Stitching</span><b>' + fmt(m.stitching) + '</b></div>' +
      '<div class="sum-line"><span>Fabric (' + esc(BK.fabric) + ')</span><b>' + fmt(m.fabric) + '</b></div>' +
      premiumLine(m.premium) +
      (m.adj ? '<div class="sum-line"><span>Style choices</span><b>' + fmt(m.adj) + '</b></div>' : '') +
      (m.studio ? '<div class="sum-line"><span>Studio options</span><b>' + fmt(m.studio) + '</b></div>' : '') +
      (m.groupCount > 1 ? '<div class="sum-line"><span>Outfit × ' + m.groupCount + ' people</span><b>' + fmt(m.outfit) + '</b></div>' : '') +
      (m.express ? '<div class="sum-line"><span>Express</span><b>' + fmt(m.express) + '</b></div>' : '') +
      (m.discount ? '<div class="sum-line"><span>Coupon discount</span><b>−' + fmt(m.discount) + '</b></div>' : '') +
      '<div class="sum-line"><span>' + (BK.mode === 'outlet' ? 'Outlet visit' : BK.mode === 'home' ? 'Home visit' : 'Measurement') + '</span><b>' + (m.visit ? fmt(m.visit) : 'Free') + '</b></div>' +
      '<div class="sum-line"><span>Delivery</span><b>' + (m.delivery ? fmt(m.delivery) : 'Free') + '</b></div>' +
      '<div class="sum-line total"><span>Total</span><b data-book-total>' + fmt(m.total) + '</b></div>' +
      (m.advance ? '<div class="sum-line center-v"><span>Advance now (bridal 50%)</span><span class="advance-ring" role="img" aria-label="50 percent advance"><svg width="92" height="92" viewBox="0 0 92 92"><circle class="ring-bg" cx="46" cy="46" r="40" fill="none" stroke-width="8"/><circle class="ring-fg" cx="46" cy="46" r="40" fill="none" stroke-width="8" stroke-dasharray="251" stroke-dashoffset="126"/></svg><b>50%</b></span></div><div class="sum-line"><span>Advance amount</span><b>' + fmt(m.advance) + '</b></div><div class="sum-line"><span>Due on delivery</span><b>' + fmt(m.due) + '</b></div>' :
        '<div class="sum-line"><span>Advance now</span><b>৳0</b></div><p class="price-note">Pay on delivery. You can add an optional ৳500 booking advance in the last step.</p>') +
      '<p class="price-note">' + esc(m.deliveryDays) + ' after design approval. Demo booking — no real payment is taken.</p></div>';
    return h;
  }
  function bookStepHTML() {
    var b = BK, o = options(), m = bookingTotals(b);
    if (b.step === 1) {
      var cats = Object.keys(stitching()).sort(function (a, b2) { var order = ['Three Piece', 'Kurti', 'Dress', 'Bridal', 'Other Custom Outfit']; return order.indexOf(a) - order.indexOf(b2); });
      var forCat = designs().filter(function (d) { return d.active !== false && d.category === b.category; });
      var list = forCat.length ? forCat : designs().filter(function (d) { return d.active !== false; });
      return '<h2 class="h-display h-3">Category &amp; <em class="accent">design</em></h2>' +
        '<div class="opt-grid">' + cats.map(function (c) {
          return '<button type="button" class="opt-card cat-card' + (b.category === c ? ' is-on' : '') + '" data-act="bk-cat" data-v="' + esc(c) + '"><b>' + esc(c) + '</b><span>Stitching from ' + fmt(stitching()[c]) + (c === 'Bridal' ? ' · 50% advance' : '') + '</span></button>';
        }).join('') + '</div>' +
        '<div class="chip-row">' + [['gallery', 'From gallery'], ['upload', 'Upload a photo'], ['request', 'Describe my idea']].map(function (x) {
          return '<button type="button" class="chip' + (b.designSource === x[0] ? ' is-on' : '') + '" data-act="bk-set" data-k="designSource" data-v="' + x[0] + '">' + x[1] + '</button>';
        }).join('') + '</div>' +
        (b.designSource === 'gallery' ? '<div class="grid-cards book-designs">' + list.map(function (d) {
          return '<article class="card d-card' + (b.designId === d.id ? ' selected' : '') + '"><button type="button" class="media-btn" data-act="bk-design" data-id="' + esc(d.id) + '">' + pic(designImgKey(d), d.name, 'p-img') + '</button>' +
            '<div class="p-body"><h3 class="p-name">' + esc(d.name) + '</h3><small class="p-cat">' + esc(d.id) + ' · ' + esc(d.fabric || '') + '</small>' +
            '<div class="p-price"><span class="price">from ' + fmt(designFrom(d)) + '</span></div>' +
            '<button type="button" class="btn ' + (b.designId === d.id ? 'btn-dark' : 'btn-gold') + ' btn-sm" data-act="bk-design" data-id="' + esc(d.id) + '">' + (b.designId === d.id ? 'Selected ✓' : 'Choose') + '</button></div></article>';
        }).join('') + '</div><small class="field-err" data-err="designId" role="alert"></small>' : '') +
        (b.designSource === 'upload' ? field('Reference photo', '<input class="input" type="file" accept="image/jpeg,image/png,image/webp" data-ch="bk-upload">', 'upload', b.uploadName ? 'Selected: ' + b.uploadName + ' · Demo: the photo stays on your device.' : 'JPG / PNG / WebP up to 8 MB. Demo: the photo stays on your device.') : '') +
        (b.designSource === 'request' ? field('Describe your design *', '<textarea class="input" rows="4" maxlength="500" data-in="bk-note" placeholder="Neckline, sleeves, occasion, colours…">' + esc(b.designNote) + '</textarea>', 'designNote') : '') +
        '<div class="book-nav"><span></span><button type="button" class="btn btn-gold" data-act="bk-next">Continue</button></div>';
    }
    if (b.step === 2) {
      return '<h2 class="h-display h-3">Choose your <em class="accent">fabric</em></h2>' +
        '<div class="fabric-grid">' + fabrics().map(function (f) {
          return '<button type="button" class="fabric-mini' + (b.fabric === f.name ? ' is-on' : '') + '" data-act="bk-set" data-k="fabric" data-v="' + esc(f.name) + '">' + pic(fabricMacroKey(f), f.name + ' fabric close-up', 'fabric-img', 400, 300) + '<b>' + esc(f.name) + '</b><span>' + (f.price ? fmt(f.price) : 'Free') + '</span><small>' + esc(f.note || '') + '</small></button>';
        }).join('') + '</div>' +
        '<p class="q-label">Colour: <b data-bk-color-name>' + esc(b.color) + '</b></p>' + swatchRow(o.colors, b.color, 'bk-color') +
        '<div class="book-nav"><button type="button" class="btn btn-ghost" data-act="bk-back">Back</button><button type="button" class="btn btn-gold" data-act="bk-next">Continue</button></div>';
    }
    if (b.step === 3) {
      function chipGroup(label, list, key, val) {
        return '<p class="q-label">' + label + '</p><div class="chip-row">' + list.map(function (x) {
          return '<button type="button" class="chip' + (val === x.name ? ' is-on' : '') + '" data-act="bk-set" data-k="' + key + '" data-v="' + esc(x.name) + '">' + esc(x.name) + (x.add ? ' ' + (x.add > 0 ? '+' : '') + fmt(x.add) : '') + '</button>';
        }).join('') + '</div>';
      }
      function studioGroup(label, list, key) {
        return '<p class="q-label">' + label + '</p><div class="chip-row">' + list.map(function (x) {
          return '<button type="button" class="chip' + (b.studio[key] === x.name ? ' is-on' : '') + '" data-act="bk-studio" data-k="' + key + '" data-v="' + esc(x.name) + '">' + esc(x.name) + (x.add ? ' +' + fmt(x.add) : '') + '</button>';
        }).join('') + '</div>';
      }
      return '<h2 class="h-display h-3">Style <em class="accent">options</em></h2>' +
        chipGroup('Neckline', o.necklines, 'neckline', b.neckline) +
        chipGroup('Sleeve', o.sleeves, 'sleeve', b.sleeve) +
        chipGroup('Length', o.lengths, 'length', b.length) +
        '<h3>Studio options</h3>' +
        studioGroup('Buttons', o.studio.buttons, 'buttons') +
        studioGroup('Lining', o.studio.lining, 'lining') +
        studioGroup('Embroidery', o.studio.embroidery, 'embroidery') +
        field('Monogram (optional, +' + fmt(o.studio.monogramFee) + ')', '<input class="input" name="monogram" maxlength="12" value="' + esc(b.studio.monogram || '') + '" data-in="bk-monogram" placeholder="Up to 12 characters">') +
        '<p class="q-label">Fit preference</p><div class="chip-row">' + ['Slim Fit', 'Regular Fit', 'Loose Fit'].map(function (f) {
          return '<button type="button" class="chip' + (b.fitPref === f ? ' is-on' : '') + '" data-act="bk-set" data-k="fitPref" data-v="' + f + '">' + f + '</button>';
        }).join('') + '</div>' +
        '<p class="q-label">Speed</p><div class="chip-row">' +
        '<button type="button" class="chip' + (!b.express ? ' is-on' : '') + '" data-act="bk-express" data-v="off">Standard · 7–14 working days</button>' +
        '<button type="button" class="chip' + (b.express ? ' is-on' : '') + '" data-act="bk-express" data-v="on">Express · 4–7 working days (demo)</button></div>' +
        field('Special instructions', '<textarea class="input" rows="3" maxlength="500" data-in="bk-notes" placeholder="Anything our tailors should know">' + esc(b.notes) + '</textarea>') +
        '<div class="book-nav"><button type="button" class="btn btn-ghost" data-act="bk-back">Back</button><button type="button" class="btn btn-gold" data-act="bk-next">Continue</button></div>';
    }
    if (b.step === 4) {
      var vals = b.measures || {};
      return '<h2 class="h-display h-3">Your <em class="accent">measurements</em></h2>' +
        '<p>Tap a point on the diagram, then enter the tape reading. ' + (b.mode === 'self' ? 'Self measurement needs the four core points (bust, waist, hip, shoulder).' : 'Your specialist confirms exact values at the visit — entering them now speeds things up.') + '</p>' +
        '<div class="fit-grid"><div class="diagram">' + pic('story-measure', 'Measurement diagram', 'arch tall', 900, 1100) +
        MEASURE_STEPS.map(function (s, i) {
          return '<button type="button" class="hotspot" data-act="bk-hot" data-i="' + i + '" data-x="' + s[3] + '" data-y="' + s[4] + '" aria-label="' + esc(s[0]) + '">' + (i + 1) + '</button>';
        }).join('') + '</div>' +
        '<div><div class="fit-out" data-fit-out>Tap a point on the diagram.</div>' +
        MEASURE_STEPS.map(function (s) {
          return field(s[0] + ' (inches)', '<input class="input" type="number" step="0.1" min="5" max="80" inputmode="decimal" value="' + esc(vals[s[1]] != null ? vals[s[1]] : '') + '" data-in="bk-measure" data-k="' + esc(s[1]) + '" placeholder="e.g. ' + MEASURE_DEFAULTS[s[1]] + '">', 'm-' + s[1]);
        }).join('') +
        '<p class="price-note">Standard starting points are shown as hints — replace them with your own tape readings. <a href="' + B('measure-guide/') + '">Open the full measure guide</a></p>' +
        '</div></div>' +
        '<div class="book-nav"><button type="button" class="btn btn-ghost" data-act="bk-back">Back</button><button type="button" class="btn btn-gold" data-act="bk-next">Continue</button></div>';
    }
    if (b.step === 5) {
      var outside = b.mode === 'home' && zones().indexOf(b.area) === -1;
      return '<h2 class="h-display h-3">How we <em class="accent">measure</em> you</h2>' +
        '<div class="opt-grid">' +
        [['home', 'Home Measurement', fmt(o.visitFee.home) + ' visit · female specialist at your home (8 areas)'], ['existing', 'Existing Measurement', 'Free · reuse a saved measurement (180 days)'], ['outlet', 'Outlet Measurement', 'Free · at Jamuna Future Park'], ['self', 'Self Measurement (guided)', 'Free · measure yourself with our guide']].map(function (x) {
          return '<button type="button" class="opt-card' + (b.mode === x[0] ? ' is-on' : '') + '" data-act="bk-mode" data-v="' + x[0] + '"><b>' + x[1] + '</b><span>' + x[2] + '</span></button>';
        }).join('') + '</div>' +
        (b.mode === 'self' ? '<p class="note-box">Use the guided <a href="' + B('measure-guide/') + '">measure guide</a> values from the previous step. Visit fee ৳0.</p>' : '') +
        (b.mode === 'existing' ? (isCustomer() ? '<p class="note-box">Your saved demo measurement (Regular Fit, ' + addDaysISO(-40) + ') will be used. You can view it in <a href="' + B('account/measurements/') + '">your account</a>.</p>' : '<p class="note-box">Existing measurements belong to your account. Switch “View the demo as” to Customer to try saved measurements, or choose Home or Outlet measurement.</p>') : '') +
        '<form data-form="bk-details" novalidate>' +
        fieldFloat('Full name *', '<input class="input" name="name" maxlength="60" autocomplete="name" placeholder=" " value="' + esc(b.name) + '">', 'name') +
        fieldFloat('Phone *', '<input class="input" name="phone" maxlength="20" inputmode="tel" autocomplete="tel" value="' + esc(b.phone) + '" placeholder="01XXXXXXXXX">', 'phone') +
        field('Email', '<input class="input" name="email" type="email" maxlength="80" autocomplete="email" value="' + esc(b.email) + '">', 'email') +
        (b.mode !== 'outlet' ?
          field('Area *', '<select class="input" name="area" data-ch="bk-area">' + allAreas().map(function (a) { return '<option' + (b.area === a ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('') + '</select>', 'area') +
          (outside ? '<p class="note-box">Home visits cover 8 areas: ' + zones().join(', ') + '. For ' + esc(b.area) + ', please choose Outlet Measurement.</p>' : '') +
          field('Home address *', '<textarea class="input" name="address" rows="2" maxlength="200" autocomplete="street-address">' + esc(b.address) + '</textarea>', 'address') +
          field('Landmark', '<input class="input" name="landmark" maxlength="120" value="' + esc(b.landmark || '') + '" placeholder="Near the mosque / school…">')
          : '<p class="note-box">Outlet measurement at Jamuna Future Park — no home address needed.</p>') +
        field('How many people? (group 1–6)', '<select class="input" name="groupCount" data-ch="bk-group">' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<option value="' + n + '"' + (b.groupCount === n ? ' selected' : '') + '>' + n + ' person' + (n > 1 ? 's' : '') + '</option>'; }).join('') + '</select>', null, b.groupCount > 1 ? 'Outfit price is per person; the visit and delivery are charged once.' : '') +
        (b.groupCount > 1 ? Array.from({ length: b.groupCount - 1 }, function (_, i) {
          return field('Person ' + (i + 2) + ' name', '<input class="input" maxlength="60" value="' + esc((b.groupNames || [])[i + 1] || '') + '" data-in="bk-gname" data-i="' + (i + 1) + '" placeholder="Name">');
        }).join('') : '') +
        honeypot() +
        '<div class="book-nav"><button type="button" class="btn btn-ghost" data-act="bk-back">Back</button><button type="submit" class="btn btn-gold">Choose a slot</button></div></form>';
    }
    if (b.step === 6) {
      return '<h2 class="h-display h-3">Pick a <em class="accent">slot</em></h2>' +
        field('Date *', '<input class="input" type="date" name="date" min="' + todayISO() + '" value="' + esc(b.date) + '" data-ch="bk-date">', 'date', 'Past dates are blocked. Booked slots are marked.') +
        '<p class="q-label">Time slot *</p><div class="chip-row">' + slots().map(function (s, i) {
          var st = slotState(b.date, i);
          return '<button type="button" class="chip' + (b.slot === s ? ' is-on' : '') + '" data-act="bk-set" data-k="slot" data-v="' + esc(s) + '"' + (st !== 'open' ? ' disabled' : '') + '>' + esc(s) + (st === 'booked' ? ' · Booked' : st === 'past' ? ' · Past' : '') + '</button>';
        }).join('') + '</div><small class="field-err" data-err="slot" role="alert"></small>' +
        '<p class="price-note">Reschedule free of charge at least 3 hours before your slot. Your specialist’s name is shared before the visit.</p>' +
        '<div class="book-nav"><button type="button" class="btn btn-ghost" data-act="bk-back">Back</button><button type="button" class="btn btn-gold" data-act="bk-next">Review booking</button></div>';
    }
    /* step 7 review */
    var d = b.designId ? designOf(b.designId) : null;
    return '<h2 class="h-display h-3">Review &amp; <em class="accent">confirm</em></h2>' +
      '<div class="confirm-grid"><div>' +
      '<p><b>Service:</b> ' + esc(b.mode === 'home' ? 'Home Measurement' : b.mode === 'outlet' ? 'Outlet Measurement' : b.mode === 'self' ? 'Self Measurement (guided)' : 'Existing Measurement') + '</p>' +
      (b.groupCount > 1 ? '<p><b>Group:</b> ' + b.groupCount + ' people — ' + [b.name].concat((b.groupNames || []).slice(1)).filter(Boolean).map(esc).join(', ') + '</p>' : '') +
      '<p><b>Outfit:</b> ' + esc(b.category) + (d ? ' · ' + esc(d.name) + ' (' + esc(d.id) + ')' : b.designSource === 'upload' ? ' · Your uploaded design' : ' · Your described design') + '</p>' +
      '<p><b>Fabric:</b> ' + esc(b.fabric) + ' · ' + esc(b.color) + ' · ' + esc(b.neckline) + ' · ' + esc(b.sleeve) + ' · ' + esc(b.length) + '</p>' +
      '<p><b>Appointment:</b> ' + esc(b.date) + ' · ' + esc(b.slot) + (b.mode !== 'outlet' ? ' · ' + esc(b.area) : ' · Jamuna Future Park outlet') + '</p>' +
      '<p><b>Name:</b> ' + esc(b.name) + ' · ' + esc(b.phone) + '</p>' +
      '<form class="coupon-form" data-form="bk-coupon"><input class="input" name="code" maxlength="24" placeholder="Coupon code" value="' + esc(b.coupon || '') + '" aria-label="Coupon code"><button type="submit" class="btn btn-ghost">Apply</button></form>' +
      (m.couponMsg ? '<p class="price-note">' + esc(m.couponMsg) + '</p>' : '<p class="price-note">Coupons apply to the outfit price. Demo hint: EID10 saves 10% over ৳2,000.</p>') +
      '<p class="q-label">Payment</p>' +
      (m.bridal ? '<p class="advance-note">Bridal orders need a 50% advance to start production: <b>' + fmt(m.advance) + '</b>. Due on delivery: <b>' + fmt(m.due) + '</b>.</p>' :
        '<div class="chip-col"><button type="button" class="chip' + (b.payChoice === 'delivery' ? ' is-on' : '') + '" data-act="bk-set" data-k="payChoice" data-v="delivery">Pay on delivery — full amount in cash</button>' +
        '<button type="button" class="chip' + (b.payChoice === 'advance' ? ' is-on' : '') + '" data-act="bk-set" data-k="payChoice" data-v="advance">Pay ৳500 booking advance now</button></div>') +
      '<p class="q-label">Method (demo)</p><div class="chip-row">' + o.payMethods.map(function (x) {
        return '<button type="button" class="chip' + (b.method === x ? ' is-on' : '') + '" data-act="bk-set" data-k="method" data-v="' + esc(x) + '">' + esc(x) + '</button>';
      }).join('') + '</div>' +
      '<label class="check-line"><input type="checkbox" data-ch="bk-toggle" data-k="videoConsult"' + (b.videoConsult ? ' checked' : '') + '> <span class="consult-pulse">Add a free video consultation before the visit (demo)</span></label>' +
      '<label class="check-line"><input type="checkbox" data-ch="bk-toggle" data-k="swatchKit"' + (b.swatchKit ? ' checked' : '') + '> Send a fabric swatch kit first (demo)</label>' +
      '<label class="check-line"><input type="checkbox" data-ch="bk-agree"' + (b.agree ? ' checked' : '') + '> I agree to the measurement terms and privacy note. *</label><small class="field-err" data-err="agree" role="alert"></small>' +
      honeypot() +
      '</div>' + bookSummaryHTML() + '</div>' +
      '<div class="book-nav"><button type="button" class="btn btn-ghost" data-act="bk-back">Back</button><button type="button" class="btn btn-gold btn-lg" data-act="bk-confirm">Confirm appointment</button></div>';
  }
  function bookView(params) {
    bookInit(params);
    var b = BK;
    if (b.done) {
      var dn = b.done;
      return page('book', head('Booking confirmed', 'See you <em class="accent">soon</em>') +
        '<div class="note-box big confirm-box rv">' + checkDrawSVG() + '<h2>Booking confirmed (demo)</h2>' +
        '<p><span class="seal-stamp">Fit<br>Guarantee</span></p>' +
        '<p>Booking <b>' + esc(dn.id) + '</b> · Order <b>' + esc(dn.oid) + '</b></p>' +
        '<p>Your measurement specialist <b>' + esc(dn.staff) + '</b> will visit on <b>' + esc(dn.date) + '</b>, <b>' + esc(dn.slot) + '</b>. We will call ' + esc(dn.phone) + ' before arriving. A demo SMS / WhatsApp confirmation would be sent here in the live store.</p>' +
        '<p>Total ' + fmt(dn.total) + (dn.advance ? ' · Advance ' + fmt(dn.advance) + ' · Due on delivery ' + fmt(dn.due) : ' · Pay on delivery') + '.</p>' +
        (dn.videoConsult ? '<p>Video consultation requested (demo) — we would confirm the call link by phone.</p>' : '') +
        (dn.swatchKit ? '<p>Swatch kit requested (demo) — we would confirm before dispatch.</p>' : '') +
        '<div class="card-actions"><a class="btn btn-gold" href="' + B('tracking/') + '?order=' + encodeURIComponent(dn.oid) + '">Track order</a>' +
        '<button type="button" class="btn btn-ghost" data-act="bk-new">Book another outfit</button></div></div>');
    }
    return page('book',
      head('Book measurement', 'Seven steps to your <em class="accent">perfect fit</em>') +
      '<ol class="steps book-steps">' + BOOK_STEPS.map(function (s, i) {
        return '<li class="' + (b.step === i + 1 ? 'on' : b.step > i + 1 ? 'done' : '') + '"><span class="dot">' + (b.step > i + 1 ? '✓' : i + 1) + '</span><span class="step-name">' + s + '</span></li>';
      }).join('') + '</ol>' +
      '<div class="progress book-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(b.step / 7 * 100) + '"><span class="progress-fill" data-w="' + Math.round(b.step / 7 * 100) + '"></span></div>' +
      '<div class="wizard"><div class="book-box card" data-book-box>' + bookStepHTML() + '</div>' +
      '<aside class="wizard-side">' + (b.step === 7 ? '' : bookSummaryHTML()) +
      '<div class="note-box"><b>Private &amp; safe.</b> Only verified female staff visit homes. Your measurements stay private and can be reused for 180 days.</div></aside></div>');
  }
  function validateBookStep() {
    var b = BK, errs = {};
    if (b.step === 1) {
      if (b.designSource === 'gallery' && !b.designId) errs.designId = 'Choose a design to continue.';
      if (b.designSource === 'upload' && !b.uploadName) errs.upload = 'Choose a photo to continue.';
      if (b.designSource === 'request' && String(b.designNote || '').trim().length < 8) errs.designNote = 'Describe your design in a few words.';
    }
    if (b.step === 4 && b.mode === 'self') {
      ['Upper Body.Bust', 'Upper Body.Waist', 'Upper Body.Hip', 'Upper Body.Shoulder'].forEach(function (k) {
        var v = +((b.measures || {})[k]);
        if (!v || v < 5 || v > 80) errs['m-' + k] = 'Enter a value between 5 and 80 inches.';
      });
    }
    if (b.step === 6) {
      if (!b.date || b.date < todayISO()) errs.date = 'Choose a date from today onwards.';
      if (!b.slot) errs.slot = 'Choose a time slot.';
      else {
        var idx = slots().indexOf(b.slot);
        if (idx >= 0 && slotState(b.date, idx) !== 'open') errs.slot = 'That slot is no longer available. Please pick another.';
      }
    }
    return errs;
  }
  function showBookErrs(errs) {
    var box = $('[data-book-box]');
    if (!box) return;
    $$('.field-err', box).forEach(function (e) { e.textContent = errs[e.getAttribute('data-err')] || ''; });
    var first = Object.keys(errs)[0];
    if (first) {
      var el = box.querySelector('[data-err="' + first + '"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast(errs[first]);
    }
  }
  function refreshBook() {
    saveBook();
    rerender(true);
    var box = $('[data-book-box]');
    if (box) {
      box.classList.add('step-in'); setTimeout(function () { box.classList.remove('step-in'); }, 380);
      var steps = $('.book-steps');
      var target = steps || box;
      setTimeout(function () { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
    }
  }
  function completeBooking() {
    var b = BK, m = bookingTotals(b), s = S();
    if (b.done) return; /* double-submit guard: one booking per confirmation */
    var hp = document.querySelector('[name="hp_field"]');
    if (hp && hp.value) { toast('Booking confirmed (demo)', 'Thank you.'); return; }
    /* Final validation across every step: jump back to the earliest problem
       instead of ever dead-ending or confirming an incomplete booking. */
    var checks = [
      [1, function () { var keep = b.step; b.step = 1; var e = validateBookStep(); b.step = keep; return e; }],
      [4, function () { var keep = b.step; b.step = 4; var e = validateBookStep(); b.step = keep; return e; }],
      [5, function () {
        var e = {};
        if (!String(b.name || '').trim()) e.name = 'Please enter your full name.';
        if (!validBDPhone(b.phone)) e.phone = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX).';
        if (!validEmail(b.email)) e.email = 'Enter a valid email address.';
        if (b.mode !== 'outlet' && !String(b.address || '').trim()) e.address = 'Please enter your home address.';
        if (b.mode === 'home' && zones().indexOf(b.area) === -1) e.area = 'Home visits cover 8 areas. Please choose Outlet Measurement for ' + b.area + '.';
        return e;
      }],
      [6, function () { var keep = b.step; b.step = 6; var e = validateBookStep(); b.step = keep; return e; }]
    ];
    for (var ci = 0; ci < checks.length; ci++) {
      var errs = checks[ci][1]();
      if (Object.keys(errs).length) {
        b.step = checks[ci][0];
        refreshBook();
        showBookErrs(errs);
        return;
      }
    }
    if (!b.agree) { showBookErrs({ agree: 'Please agree to the measurement terms to continue.' }); return; }
    var seq = nextSeq();
    var id = 'DL-BKG-' + todayISO().replace(/-/g, '') + '-' + seq;
    var oid = 'DL-ORD-' + nextSeq();
    var staffName = b.mode === 'outlet' ? 'Rokeya Khatun' : (zones().indexOf(b.area) >= 4 ? 'Hasina Parvin' : zones().indexOf(b.area) === 0 ? 'Moushumi Roy' : 'Shirin Akter');
    var booking = {
      id: id, customerId: isCustomer() ? demoCustomer().id : 'GUEST', name: b.name, phone: b.phone, email: b.email,
      address: b.address, landmark: b.landmark || '', area: b.area, mode: b.mode, category: b.category,
      designId: b.designId || '', designSource: b.designSource, designNote: b.designNote, ownFabric: b.fabric === 'My own fabric',
      fabric: b.fabric, color: b.color, neckline: b.neckline, sleeve: b.sleeve, length: b.length, notes: b.notes,
      studio: b.studio, fitPref: b.fitPref, measures: b.measures, groupCount: b.groupCount || 1, groupNames: (b.groupNames || []).slice(0, b.groupCount || 1),
      express: !!b.express, videoConsult: !!b.videoConsult, swatchKit: !!b.swatchKit,
      date: b.date, slot: b.slot, staffId: 'S-F1', staffName: staffName,
      charges: { stitching: m.stitching, fabric: m.fabric, visit: m.visit, studio: m.studio || 0, express: m.express || 0, discount: m.discount || 0 },
      coupon: b.coupon || '',
      payment: b.method, step: 1, status: 'Assigned', createdAt: todayISO(), orderId: oid
    };
    s.bookings.push(booking);
    var d = b.designId ? designOf(b.designId) : null;
    s.orders.push({
      id: oid, customerId: booking.customerId, name: b.name, phone: b.phone, type: 'custom', channel: 'Online',
      items: [{ name: d ? 'Custom ' + d.name : 'Custom ' + b.category, category: b.category, size: 'Custom Fit', color: b.color, qty: m.groupCount || 1, price: m.perPerson }],
      subtotal: m.outfit + (m.express || 0), discount: m.discount || 0, deliveryFee: m.delivery, visitFee: m.visit, total: m.total,
      paid: m.advance, refunded: 0, method: b.method, status: 'Confirmed', date: todayISO(), area: b.area,
      landmark: b.landmark || '', address: b.address || '', bookingId: id, history: [{ status: 'Confirmed', date: todayISO() }]
    });
    if (m.advance) { s.payments = s.payments || []; s.payments.push({ id: 'PAY-' + seq, orderId: oid, customerId: booking.customerId, amount: m.advance, method: b.method, date: todayISO(), kind: 'Payment' }); }
    var earned = Math.floor(m.total / options().loyalty.earnPer);
    if (earned) s.loyaltyPoints = loyaltyBalance() + earned;
    BK.done = { id: id, oid: oid, staff: staffName, date: b.date, slot: b.slot, phone: b.phone, total: m.total, advance: m.advance, due: m.due, videoConsult: b.videoConsult, swatchKit: b.swatchKit };
    s.lastOrder = { id: oid, phone: b.phone };
    persist(); counts();
    confettiAt(null, 56);
    toast('Booking confirmed (demo)', 'Order ' + oid + ' · ' + fmt(m.total));
    rerender(false);
  }

  /* ================= BAG ================= */
  var BAG_AREA = 'inside', BAG_COUPON = '';
  function bagView() {
    var s = S();
    BAG_AREA = s.checkoutArea === 'outside' ? 'outside' : 'inside';
    BAG_COUPON = s.coupon || '';
    var t = totals(BAG_AREA, BAG_COUPON);
    if (!s.bag.length) {
      var popular = products().filter(function (p) { return p.active !== false && p.isBest; }).slice(0, 4);
      if (popular.length < 4) products().filter(function (p) { return p.active !== false && popular.indexOf(p) === -1; }).slice(0, 4 - popular.length).forEach(function (p) { popular.push(p); });
      return page('bag', head('Bag', 'Your <em class="accent">bag</em>') +
        '<div class="empty-box rv"><h2>Your bag is empty</h2><p>Beautiful pieces are waiting in the shop.</p><a class="btn btn-gold" href="' + B('shop/') + '">Browse the shop</a></div>' +
        '<section class="section-in"><h2 class="h-display h-2">Popular <em class="accent">right now</em></h2><div class="grid-cards">' + popular.map(pCard).join('') + '</div></section>');
    }
    return page('bag', head('Bag', 'Your <em class="accent">bag</em>') +
      '<div class="bag-layout"><div class="bag-lines">' + s.bag.map(function (l, i) {
        var dupSize = s.bag.some(function (x, xi) { return xi !== i && linePid(x) && linePid(x) === linePid(l) && x.size !== l.size; });
        var info = lineInfo(l);
        return '<div class="bag-line card"><a href="' + info.href + '">' + pic(info.img, info.name, 'bag-thumb', 300, 360) + '</a>' +
          '<div class="bag-info"><strong><a href="' + info.href + '">' + esc(info.name) + '</a></strong>' +
          '<small>' + esc(l.color || '') + ' · ' + esc(info.sub) + (dupSize ? ' · Same piece, different size' : '') + '</small>' +
          '<div class="bag-controls">' + (info.custom ? '<span class="badge badge-made">Custom Fit</span>' : '<select class="input mini" data-ch="bag-size" data-i="' + i + '" aria-label="Size">' + options().sizes.concat(['Custom Fit']).map(function (z) {
            return '<option' + (z === l.size ? ' selected' : '') + '>' + z + '</option>';
          }).join('') + '</select>') +
          '<span class="qty"><button type="button" data-act="bag-qty" data-i="' + i + '" data-d="-1" aria-label="Decrease">−</button><b>' + (+l.qty || 1) + '</b><button type="button" data-act="bag-qty" data-i="' + i + '" data-d="1" aria-label="Increase">+</button></span>' +
          (info.custom ? '' : '<button type="button" class="link-btn" data-act="bag-wish" data-i="' + i + '">Save for later</button>') +
          '<button type="button" class="link-btn danger" data-act="bag-remove" data-i="' + i + '">Remove</button></div></div>' +
          '<div class="bag-price">' + fmt(linePrice(l) * (+l.qty || 1)) + '</div></div>';
      }).join('') + '</div>' +
      '<aside class="bag-side card"><h2>Order summary</h2>' +
      '<div class="chip-row"><button type="button" class="chip' + (BAG_AREA === 'inside' ? ' is-on' : '') + '" data-act="bag-area" data-v="inside">Inside Dhaka · ' + fmt(options().delivery.inside) + '</button>' +
      '<button type="button" class="chip' + (BAG_AREA === 'outside' ? ' is-on' : '') + '" data-act="bag-area" data-v="outside">Outside Dhaka · ' + fmt(options().delivery.outside) + '</button></div>' +
      '<form class="coupon-form" data-form="coupon"><input class="input" name="code" maxlength="24" placeholder="Coupon code" value="' + esc(BAG_COUPON) + '" aria-label="Coupon code"><button type="submit" class="btn btn-ghost">Apply</button></form>' +
      (t.couponMsg ? '<p class="price-note">' + esc(t.couponMsg) + '</p>' : '<p class="price-note">Demo hint: coupons are managed in Admin → Marketing.</p>') +
      freeShipBar(t, BAG_AREA) +
      '<div class="sum-box">' + sumLines(t, BAG_AREA) + '</div>' +
      '<a class="btn btn-gold btn-lg btn-block" href="' + B('checkout/') + '">Checkout</a>' +
      '<a class="btn btn-ghost btn-block" href="' + B('shop/') + '">Continue shopping</a>' +
      demoNote('Demo bag — totals match checkout exactly.') + '</aside></div>');
  }

  /* ================= CHECKOUT ================= */
  function checkoutView() {
    var s = S();
    BAG_AREA = s.checkoutArea === 'outside' ? 'outside' : 'inside';
    BAG_COUPON = s.coupon || '';
    var t = totals(BAG_AREA, BAG_COUPON);
    var cust = isCustomer() ? demoCustomer() : null;
    if (!s.bag.length) {
      return page('checkout', head('Checkout', 'Almost <em class="accent">yours</em>') +
        '<div class="empty-box rv"><h2>Your bag is empty</h2><p>Add a piece first, then come back to checkout.</p><a class="btn btn-gold" href="' + B('shop/') + '">Browse the shop</a></div>');
    }
    var o = options();
    return page('checkout', head('Checkout', 'Almost <em class="accent">yours</em>', 'Guest checkout — no account needed. Demo checkout: no real payment is taken.') +
      '<div class="checkout-layout"><form class="checkout-form card" data-form="checkout" novalidate><h2>Delivery details</h2>' +
      fieldFloat('Full name *', '<input class="input" name="name" maxlength="60" autocomplete="name" placeholder=" " value="' + (cust ? esc(cust.name) : '') + '">', 'name') +
      fieldFloat('Phone *', '<input class="input" name="phone" maxlength="20" inputmode="tel" autocomplete="tel" value="' + (cust ? esc(cust.phone) : '') + '" placeholder="01XXXXXXXXX">', 'phone') +
      field('Email', '<input class="input" name="email" type="email" maxlength="80" autocomplete="email" value="' + (cust ? esc(cust.email) : '') + '">', 'email') +
      '<div class="field"><label>Delivery area *</label><div class="chip-row">' +
      '<button type="button" class="chip' + (BAG_AREA === 'inside' ? ' is-on' : '') + '" data-act="bag-area" data-v="inside">Inside Dhaka · ' + fmt(o.delivery.inside) + '</button>' +
      '<button type="button" class="chip' + (BAG_AREA === 'outside' ? ' is-on' : '') + '" data-act="bag-area" data-v="outside">Outside Dhaka · ' + fmt(o.delivery.outside) + '</button></div></div>' +
      field('District / area *', '<select class="input" name="district" data-ch="district">' + allAreas().map(function (a) { return '<option>' + esc(a) + '</option>'; }).join('') + '</select>', 'district') +
      field('Address *', '<textarea class="input" name="address" rows="2" maxlength="200" autocomplete="street-address"></textarea>', 'address') +
      field('Landmark', '<input class="input" name="landmark" maxlength="120" placeholder="Near the mosque / school…">') +
      field('Order note', '<input class="input" name="note" maxlength="200" placeholder="Please call before arriving">') +
      '<label class="check-line"><input type="checkbox" data-ch="giftwrap"' + (s.giftWrap ? ' checked' : '') + '> Gift wrap +' + fmt(o.giftWrapFee) + '</label>' +
      '<p class="note-box">After you place the order, we call to confirm before dispatch (demo). Your order will show “Awaiting confirmation call” until confirmed.</p>' +
      '<h2>Payment (demo)</h2><div class="pay-list">' + o.payMethods.map(function (x, i) {
        return '<label class="pay-opt' + (i === 0 ? ' is-on' : '') + '"><input type="radio" name="method" value="' + esc(x) + '" data-ch="pay-method"' + (i === 0 ? ' checked' : '') + '> <span><b>' + esc(x) + '</b><small>' + (x === 'Cash on Delivery' ? 'Pay the rider when you receive the parcel' : 'Demo — simulated, no real payment') + '</small></span></label>';
      }).join('') + '</div>' +
      honeypot() +
      '<button type="submit" class="btn btn-gold btn-lg btn-block">Place order (demo)</button>' +
      '<p class="price-note">Trust note: the live store shows payment logos and secure checkout badges here. No real money moves in this demo.</p></form>' +
      '<aside class="order-side card"><h2>Order summary</h2>' +
      s.bag.map(function (l) {
        var info = lineInfo(l);
        return '<div class="sum-line item"><span>' + esc(info.name) + '<small>' + esc(l.color || '') + ' · ' + esc(l.size || 'Custom Fit') + ' × ' + (+l.qty || 1) + '</small></span><b>' + fmt(linePrice(l) * (+l.qty || 1)) + '</b></div>';
      }).join('') +
      '<form class="coupon-form" data-form="coupon"><input class="input" name="code" maxlength="24" placeholder="Coupon code" value="' + esc(BAG_COUPON) + '" aria-label="Coupon code"><button type="submit" class="btn btn-ghost">Apply</button></form>' +
      (t.couponMsg ? '<p class="price-note">' + esc(t.couponMsg) + '</p>' : '') +
      '<form class="coupon-form" data-form="giftcard-apply"><input class="input" name="code" maxlength="24" placeholder="Gift card code" value="' + esc(s.giftCardCode || '') + '" aria-label="Gift card code"><button type="submit" class="btn btn-ghost">Redeem</button></form>' +
      (t.giftMsg ? '<p class="price-note">' + esc(t.giftMsg) + '</p>' : '') +
      '<label class="check-line"><input type="checkbox" data-ch="loyalty"' + (s.useLoyalty ? ' checked' : '') + '> Use loyalty points (balance ' + loyaltyBalance() + ' pts · 100 pts = ৳50, max 20%)</label>' +
      freeShipBar(t, BAG_AREA) +
      '<div class="sum-box">' + sumLines(t, BAG_AREA) + '<div class="sum-line"><span>Points you will earn</span><b>' + t.pointsEarn + ' pts</b></div></div>' +
      (t.advance ? '<p class="advance-note">Your bag includes a bridal design: a 50% advance of <b>' + fmt(t.advance) + '</b> starts production (demo). The remaining <b>' + fmt(t.due) + '</b> is due on delivery.</p>' : '') +
      '<p class="price-note">Ready pieces: 2–4 working days. Custom Fit: 7–14 working days. Free delivery inside Dhaka on orders ' + fmt(o.delivery.freeAbove) + '+.</p>' +
      '</aside></div>');
  }
  function placeOrder(v) {
    var s = S(), t = totals(BAG_AREA, BAG_COUPON);
    if (!s.bag.length) return; /* double-submit guard: bag clears on success */
    var oid = 'DL-ORD-' + nextSeq();
    var hasCustom = s.bag.some(function (l) { var p = productOf(linePid(l)); return l.size === 'Custom Fit' || (p && isMade(p)); });
    var order = {
      id: oid, customerId: isCustomer() ? demoCustomer().id : 'GUEST', name: v.name, phone: v.phone, email: v.email || '',
      type: hasCustom ? 'custom' : 'ready', channel: 'Online',
      items: s.bag.map(function (l) { var p = productOf(linePid(l)); return { name: lineInfo(l).name, productId: linePid(l) || l.designId || '', category: p ? p.category : (l.category || 'Custom'), size: l.size || 'Custom Fit', color: l.color || '', qty: +l.qty || 1, price: linePrice(l) }; }),
      subtotal: t.subtotal, discount: t.discount + (t.bundle || 0) + (t.loyaltyDiscount || 0), bundleDiscount: t.bundle || 0,
      loyaltyDiscount: t.loyaltyDiscount || 0, giftWrapFee: t.giftWrap || 0, giftCardApplied: t.giftApplied || 0,
      giftCardCode: t.giftCard ? t.giftCard.code : '', deliveryFee: t.delivery, visitFee: 0, total: t.total,
      /* Bridal bags pay the 50% advance now (demo); the rest stays due. */
      paid: t.advance ? t.advance : (v.method === 'Cash on Delivery' ? 0 : t.total), refunded: 0, method: v.method,
      status: 'Awaiting confirmation call', date: todayISO(), area: v.district, landmark: v.landmark || '',
      address: v.address || '', note: v.note || '', history: [{ status: 'Awaiting confirmation call', date: todayISO() }]
    };
    s.orders.push(order);
    if (order.paid) { s.payments = s.payments || []; s.payments.push({ id: 'PAY-' + oid.slice(-4), orderId: oid, customerId: order.customerId, amount: order.paid, method: v.method, date: todayISO(), kind: 'Payment' }); }
    if (t.coupon) { var c = coupons().filter(function (x) { return x.code === t.coupon.code; })[0]; if (c) c.uses = (+c.uses || 0) + 1; }
    if (t.giftCard && t.giftApplied) { t.giftCard.balance = Math.max(0, (+t.giftCard.balance || 0) - t.giftApplied); if (t.giftCard.balance <= 0) t.giftCard.status = 'Used'; }
    if (t.loyaltyUsed) s.loyaltyPoints = Math.max(0, loyaltyBalance() - t.loyaltyUsed);
    if (t.pointsEarn) s.loyaltyPoints = loyaltyBalance() + t.pointsEarn;
    order.items.forEach(function (it) { var p = productOf(it.productId); if (p && p.stock && p.stock[it.size] != null) p.stock[it.size] = Math.max(0, p.stock[it.size] - it.qty); });
    s.bag = []; s.coupon = ''; s.giftCardCode = ''; s.useLoyalty = false; s.giftWrap = false;
    s.lastOrder = { id: oid, phone: v.phone };
    persist(); counts();
    confettiAt(null, 56);
    toast('Order placed (demo)', oid + ' · ' + fmt(t.total) + ' · Awaiting confirmation call');
    nav(B('tracking/') + '?order=' + encodeURIComponent(oid) + '&new=1');
  }

  /* ================= TRACKING ================= */
  var TRACK = { result: null, err: '' };
  function trackResultHTML(o) {
    var st = trackStage(o);
    var eta = /delivered/i.test(String(o.status || '')) ? 'Delivered' : 'Estimated delivery: ' + addDaysISO(o.type === 'custom' ? 6 : 2, o.date || todayISO());
    return '<div class="track-card card"><div class="order-head"><h3>' + esc(o.id || o.orderId) + '</h3><span class="badge badge-status">' + esc(o.status || '') + '</span></div>' +
      '<svg class="route-map" viewBox="0 0 320 64" role="img" aria-label="Delivery route progress"><path d="M14 44 C 80 10, 150 58, 210 26 S 290 30, 306 22" fill="none" stroke="#e7dfd2" stroke-width="3"/><path class="route-line" d="M14 44 C 80 10, 150 58, 210 26 S 290 30, 306 22" fill="none" stroke="#b69560" stroke-width="3"/><circle cx="14" cy="44" r="6" fill="#111110"/><circle cx="306" cy="22" r="6" fill="#b69560"/></svg>' +
      '<p>' + (o.items || []).map(function (x) { return esc(x.name); }).join(', ') + ' · ' + fmt(o.total) + ' · ' + esc(o.method || '') + '</p>' +
      timelineHTML(o) +
      '<p class="price-note">' + (o.type === 'custom' ? 'Custom orders move through 8 stages.' : 'Ready orders move through 5 stages.') + ' ' + esc(eta) + '. Demo tracking data.</p>' +
      (o.status === 'Awaiting confirmation call' ? '<p class="note-box">We call to confirm before dispatch (demo). Your order enters the tracked stages after the call.</p>' : '') +
      '</div>';
  }
  function trackingView(params) {
    seedDemoIfEmpty();
    var s = S();
    var auto = null;
    if (params && params.order) {
      var lo = s.lastOrder || {};
      if (String(lo.id || '').toUpperCase() === String(params.order).toUpperCase()) auto = findOrder(params.order, lo.phone);
      if (!auto && isCustomer()) auto = findOrder(params.order, demoCustomer().phone);
    }
    var res = TRACK.result || auto;
    var mine = isCustomer() ? s.orders.filter(function (o) { return o.customerId === demoCustomer().id; }).slice(-5).reverse() : [];
    return page('tracking', head('Track order', 'Follow your <em class="accent">outfit</em>', 'Custom orders move through 8 stages; ready orders through 5.') +
      (params && params.new ? '<p class="note-box big"><b>Order placed (demo).</b> Your order is awaiting a confirmation call. Track it below.</p>' : '') +
      '<form class="track-form card" data-form="track">' +
      field('Order number *', '<input class="input" name="orderId" maxlength="24" placeholder="DL-ORD-6001" value="' + esc((params && params.order) || '') + '">', 'orderId') +
      field('Phone number *', '<input class="input" name="phone" maxlength="20" inputmode="tel" placeholder="01700010000">', 'phone') +
      honeypot() + '<button type="submit" class="btn btn-gold">Track</button>' +
      '<p class="price-note">Demo hint: orders you place in this demo can be tracked with the phone you used at checkout.</p></form>' +
      '<div data-track-out>' + (res ? trackResultHTML(res) : (TRACK.err ? '<p class="note-box">' + esc(TRACK.err) + '</p>' : '')) + '</div>' +
      (mine.length ? '<section class="section-in"><h2 class="h-display h-3">Your orders</h2>' + mine.map(function (o) {
        return '<div class="order-row card"><span><b>' + esc(o.id) + '</b> · ' + esc((o.items && o.items[0] && o.items[0].name) || '') + '</span><span class="badge badge-status">' + esc(o.status) + '</span><button type="button" class="btn btn-ghost btn-sm" data-act="track-own" data-id="' + esc(o.id) + '">Track</button></div>';
      }).join('') + '</section>' : ''));
  }

  /* ================= ACCOUNT ================= */
  var ACCOUNT_TABS = [['overview', 'Overview'], ['orders', 'My Orders'], ['bookings', 'Bookings'], ['wishlist', 'Wishlist'], ['measurements', 'Measurements'], ['addresses', 'Addresses'], ['loyalty', 'Loyalty Points'], ['settings', 'Settings']];
  function demoMeasurements() {
    var s = S();
    if (Array.isArray(s.measurements)) return s.measurements; /* [] = user deleted all */
    return [
      { id: 'DL-MSR-2001', profile: 'Regular Fit', fit: 'Regular Fit', date: addDaysISO(-40), by: 'Shirin Akter', approved: true, values: Object.assign({}, MEASURE_DEFAULTS) },
      { id: 'DL-MSR-2002', profile: 'Loose Fit', fit: 'Loose Fit', date: addDaysISO(-85), by: 'Shirin Akter', approved: true, values: Object.keys(MEASURE_DEFAULTS).reduce(function (a, k) { a[k] = +(MEASURE_DEFAULTS[k] + 1.5).toFixed(1); return a; }, {}) },
      { id: 'DL-MSR-2003', profile: 'Special Occasion Fit', fit: 'Slim Fit', date: addDaysISO(-200), by: 'Shirin Akter', approved: true, values: Object.keys(MEASURE_DEFAULTS).reduce(function (a, k) { a[k] = +(MEASURE_DEFAULTS[k] - 0.5).toFixed(1); return a; }, {}) }
    ];
  }
  function demoAddresses() {
    var s = S();
    if (Array.isArray(s.addresses)) return s.addresses; /* [] = user deleted all */
    return [
      { id: 'A-1', label: 'Home', line: 'House 12, Road 7, Block C', area: 'Gulshan', isDefault: true },
      { id: 'A-2', label: 'Office', line: 'Level 5, Plot 21, Road 11', area: 'Banani', isDefault: false }
    ];
  }
  function myOrders() {
    var cid = demoCustomer().id;
    return S().orders.filter(function (o) { return o.customerId === cid || o.customerId === 'C-1001'; }).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
  }
  function myBookings() {
    var cid = demoCustomer().id;
    return S().bookings.filter(function (b) { return b.customerId === cid || b.customerId === 'C-1001'; }).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
  }
  function accountView(params) {
    seedDemoIfEmpty();
    var view = (params && params.view) || 'overview';
    var ALIAS = { appointments: 'bookings', profile: 'settings', 'measurement-card': 'measurements', tracking: 'tracking', designs: 'designs', 'gift-cards': 'gift-cards', payments: 'payments', returns: 'returns', support: 'support' };
    if (ALIAS[view]) view = ALIAS[view];
    if (ACCOUNT_TABS.map(function (t) { return t[0]; }).concat(['tracking', 'designs', 'gift-cards', 'payments', 'returns', 'support']).indexOf(view) === -1) view = 'overview';
    if (!isCustomer()) {
      return page('account', head('Account', 'Demo <em class="accent">customer</em> account') +
        gateCard('mood-wedding', 'Bridal outfit fitting', 'Sign in (demo)',
          '<p>Accounts are private in the live store. In this demo, switch <b>“View the demo as”</b> (top of the page) to <b>Customer</b> to see the demo customer account. Public guests never see anyone’s name, address or measurements.</p>' +
          demoNote('No real sign-in exists in this prototype. No personal data is shown to guests.'),
          '<button type="button" class="btn btn-gold" data-act="be-customer">View as demo customer</button>' +
          '<a class="btn btn-ghost" href="' + B('tracking/') + '">Track an order instead</a>'));
    }
    var cust = demoCustomer(), s = S();
    var orders = myOrders(), bookings = myBookings(), msrs = demoMeasurements();
    var active = orders.filter(function (o) { return !/delivered/i.test(String(o.status || '')); });
    var body = '';
    if (view === 'overview') {
      var lb = loyaltyBalance(), tierNext = 100, tierPct = Math.min(100, Math.round(lb % tierNext / tierNext * 100));
      body = '<div class="acct-band card rv"><span class="acct-av" aria-hidden="true">' + esc((cust.name || 'D').charAt(0)) + '</span>' +
        '<div class="acct-band-in"><h2 class="h-display h-3">Assalamu alaikum, ' + esc(cust.name) + '</h2>' +
        '<p class="price-note">Demo customer account · ' + esc(cust.area || 'Dhaka') + ' · ' + lb + ' loyalty points</p>' +
        '<div class="job-progress" role="img" aria-label="Loyalty progress ' + tierPct + ' percent to next reward"><span class="jp-bar"><i data-w="' + tierPct + '"></i></span><b>' + (tierNext - (lb % tierNext)) + ' pts to next ৳50 reward</b></div></div>' +
        '<a class="btn btn-gold" href="' + B('book/') + '">Book a fitting</a></div>' +
        '<div class="kpi-grid">' +
        '<div class="kpi card rv"><b>' + active.length + '</b><span>Active orders</span></div>' +
        '<div class="kpi card"><b>' + orders.length + '</b><span>Total orders</span></div>' +
        '<div class="kpi card"><b>' + msrs.length + '</b><span>Saved measurements</span></div>' +
        '<div class="kpi card"><b>' + s.wishlist.length + '</b><span>Wishlist items</span></div>' +
        '<div class="kpi card"><b>' + loyaltyBalance() + '</b><span>Loyalty points (demo)</span></div></div>' +
        (msrs.some(function (x) { return daysLeft(x.date) < -180; }) ? '<p class="note-box">One saved measurement is over 180 days old. Please re-measure before your next custom order — <a href="' + B('book/') + '">book a visit</a> or use the <a href="' + B('measure-guide/') + '">measure guide</a>.</p>' : '') +
        '<h2 class="h-display h-3">Latest orders</h2>' + (orders.slice(0, 3).map(function (o) { return orderCard(o); }).join('') || '<p>No orders yet. <a href="' + B('shop/') + '">Browse the shop</a></p>') +
        '<h2 class="h-display h-3">Saved measurements</h2>' + msrs.map(function (x) {
          return '<div class="order-row card"><span><b>' + esc(x.profile) + '</b> · ' + esc(x.date) + ' · ' + esc(x.fit) + '</span><a class="btn btn-ghost btn-sm" href="' + B('account/measurements/') + '">View</a></div>';
        }).join('');
    } else if (view === 'orders') {
      body = orders.length ? orders.map(function (o) { return orderCard(o, true); }).join('') : '<p class="empty">No orders yet. <a href="' + B('shop/') + '">Browse the shop</a></p>';
    } else if (view === 'bookings') {
      body = bookings.length ? bookings.map(function (b) {
        return '<div class="order-row card"><span><b>' + esc(b.id) + '</b> · ' + esc(b.mode === 'home' ? 'Home Measurement' : b.mode === 'outlet' ? 'Outlet Measurement' : 'Measurement') + ' · ' + esc(b.date) + ' · ' + esc(b.slot) + '</span><span class="badge badge-status">' + esc(b.status) + '</span>' +
          (b.status !== 'Completed' && b.status !== 'Cancelled' ? '<span class="row-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="appt-reschedule" data-id="' + esc(b.id) + '">Reschedule</button><button type="button" class="btn btn-ghost btn-sm danger" data-act="appt-cancel" data-id="' + esc(b.id) + '">Cancel</button></span>' : '') + '</div>';
      }).join('') : '<p class="empty">No bookings yet. <a href="' + B('book/') + '">Book a measurement</a></p>';
    } else if (view === 'wishlist') {
      var wl = s.wishlist.map(productOf).filter(Boolean);
      body = wl.length ? '<div class="grid-cards">' + wl.map(pCard).join('') + '</div>' :
        '<div class="empty-rich card rv">' + pic('mood-eid', 'Festive Eid outfit', 'arch', 560, 640) +
        '<div><h2 class="h-display h-3">Your wishlist is <em class="accent">empty</em></h2><p>Tap the heart on any piece to keep it here for later.</p>' +
        '<div class="card-actions"><a class="btn btn-gold" href="' + B('shop/') + '">Browse the shop</a><a class="btn btn-ghost" href="' + B('designs/') + '">See designs</a></div></div></div>';
    } else if (view === 'measurements') {
      body = msrs.map(function (x) {
        var age = -daysLeft(x.date);
        return '<article class="card msr-card"><div class="p-body"><h3>' + esc(x.profile) + '</h3>' +
          '<p>' + esc(x.date) + ' · ' + esc(x.fit) + ' · by ' + esc(x.by || 'Dola team') + ' · ' + (x.approved === false ? 'Pending approval' : 'Approved') + '</p>' +
          (age > 180 ? '<p class="note-box">This measurement is ' + age + ' days old (over 180). Please re-measure for a correct fit. <a href="' + B('measure-guide/') + '">Measure guide</a> · <a href="' + B('book/') + '">Book a visit</a></p>' : '<p class="price-note">Valid for ' + Math.max(0, 180 - age) + ' more days.</p>') +
          '<div class="card-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="msr-toggle" data-id="' + esc(x.id) + '">Show values</button>' +
          '<button type="button" class="btn btn-ghost btn-sm danger" data-act="msr-delete" data-id="' + esc(x.id) + '">Delete</button></div>' +
          '<div class="msr-values" id="msr-' + esc(x.id) + '" hidden>' + Object.keys(MEASURE_GROUPS).map(function (g) {
            return '<h4>' + esc(g) + '</h4><div class="msr-grid">' + MEASURE_GROUPS[g].map(function (f) {
              return '<span>' + esc(f) + '<b>' + esc((x.values || {})[g + '.' + f] != null ? x.values[g + '.' + f] : '—') + '″</b></span>';
            }).join('') + '</div>';
          }).join('') + '</div>' +
          '<p class="price-note">Measurements are private. In the live store they are visible only to you and your assigned staff.</p></div></article>';
      }).join('') + '<p><a class="btn btn-dark" href="' + B('measure-guide/') + '">Add measurements with the guide</a></p>';
    } else if (view === 'addresses') {
      var list = demoAddresses();
      body = list.map(function (a) {
        return '<div class="order-row card"><span><b>' + esc(a.label) + '</b> · ' + esc(a.line) + ', ' + esc(a.area) + (a.isDefault ? ' · Default' : '') + '</span>' +
          '<span class="row-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="addr-default" data-id="' + esc(a.id) + '">Make default</button><button type="button" class="btn btn-ghost btn-sm danger" data-act="addr-delete" data-id="' + esc(a.id) + '">Delete</button></span></div>';
      }).join('') +
      '<form data-form="address" class="card form-card"><h3>Add address</h3>' +
      field('Label *', '<input class="input" name="label" maxlength="30" placeholder="Home">', 'label') +
      field('Address *', '<input class="input" name="line" maxlength="200" placeholder="House, road, block">', 'line') +
      field('Area *', '<select class="input" name="area">' + zones().map(function (a) { return '<option>' + esc(a) + '</option>'; }).join('') + '</select>') +
      honeypot() + '<button type="submit" class="btn btn-dark">Add address</button></form>';
    } else if (view === 'loyalty') {
      var pts = loyaltyBalance(), o = options();
      body = '<div class="kpi-grid"><div class="kpi card"><b>' + pts + '</b><span>Points balance (demo)</span></div>' +
        '<div class="kpi card"><b>' + fmt(Math.floor(pts / o.loyalty.redeemPoints) * o.loyalty.redeemValue) + '</b><span>Worth at checkout</span></div></div>' +
        '<p>Earn 1 point per ৳100 of an order total. Redeem 100 points = ৳50, up to 20% of the subtotal after coupon. Points are demo points in this prototype.</p>' +
        (function () { var tiers = [['Silver', 0], ['Gold', 300], ['Platinum', 800]]; var cur = tiers[0], nxt = null; tiers.forEach(function (t) { if (pts >= t[1]) cur = t; }); nxt = tiers.filter(function (t) { return t[1] > pts; })[0]; var pct = nxt ? Math.min(100, Math.round((pts - cur[1]) / (nxt[1] - cur[1]) * 100)) : 100; return '<div class="card tier-card"><p class="tier-line"><b>' + cur[0] + ' tier</b>' + (nxt ? ' · ' + (nxt[1] - pts) + ' pts to ' + nxt[0] : ' · highest tier') + '</p><div class="tier-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i data-w="' + pct + '"></i></div></div>'; })() +
        '<h3>Points history</h3>' + (orders.length ? orders.map(function (ord) {
          return '<div class="order-row card"><span>' + esc(ord.date) + ' · Earned · ' + esc(ord.id) + '</span><b>+' + Math.floor((+ord.total || 0) / o.loyalty.earnPer) + ' pts</b></div>';
        }).join('') : '<p>No points activity yet. Points appear here after demo orders.</p>') +
        '<p><a class="btn btn-gold" href="' + B('checkout/') + '">Use points at checkout</a></p>';
    } else if (view === 'tracking') {
      body = orders.length ? orders.map(function (o) { return orderCard(o, true); }).join('') : '<p class="empty">No orders to track yet. <a href="' + B('shop/') + '">Browse the shop</a></p>';
    } else if (view === 'designs') {
      var myD = designs().filter(function (d) { return bookings.some(function (b) { return b.designId === d.id; }); });
      body = (myD.length ? '<div class="grid-cards">' + myD.map(dCard).join('') + '</div>' : '<p class="empty">No booked designs yet.</p>') +
        '<p><a class="btn btn-dark" href="' + B('designs/') + '">Browse all designs</a></p>';
    } else if (view === 'gift-cards') {
      var mineGC = (s.giftCards || []).filter(function (g) { return g.customerId === cust.id || (s.myGiftCodes || []).indexOf(g.code) >= 0; });
      body = (mineGC.length ? '<div class="grid-cards">' + mineGC.map(function (g) {
        return '<article class="card gift-card"><div class="p-body"><h3>' + fmt(g.amount) + ' gift card</h3><p class="code-line">' + esc(g.code) + '</p><p>Balance <b>' + fmt(g.balance) + '</b> · ' + esc(g.status) + '</p></div></article>';
      }).join('') + '</div>' : '<p class="empty">No gift cards yet.</p>') + '<p><a class="btn btn-gold" href="' + B('gift-cards/') + '">Buy a gift card (demo)</a></p>';
    } else if (view === 'payments') {
      var pays = (s.payments || []).filter(function (p) { return orders.some(function (o) { return o.id === p.orderId; }); });
      body = pays.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Order</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead><tbody>' +
        pays.map(function (p) { return '<tr><td>' + esc(p.date) + '</td><td>' + esc(p.orderId) + '</td><td>' + esc(p.method) + '</td><td>' + fmt(p.amount) + '</td><td>' + esc(p.status) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="empty">No payments recorded yet (demo).</p>';
    } else if (view === 'returns') {
      body = '<div class="note-box big"><h2>Returns &amp; exchanges</h2><p>Ready pieces can be exchanged within 3 days if unworn with tags. Custom-made outfits are adjusted for fit at the outlet — see the <a href="' + B('delivery-policy/') + '">delivery &amp; returns policy</a>.</p><p><a class="btn btn-dark" href="' + B('contact/') + '">Ask about a return</a></p></div>';
    } else if (view === 'support') {
      body = '<div class="note-box big"><h2>Support</h2><p>Questions about an order, a fitting or a fabric? Message us and we will reply in working hours (demo).</p><p><a class="btn btn-gold" href="' + B('contact/') + '">Contact Dola Fashion</a> <a class="btn btn-ghost" href="' + B('faq/') + '">Read FAQs</a></p></div>';
    } else if (view === 'settings') {
      var st = s.settings;
      body = '<form data-form="profile" class="card form-card"><h3>Profile (demo)</h3>' +
        field('Full name *', '<input class="input" name="name" maxlength="60" value="' + esc(cust.name) + '">', 'name') +
        field('Phone *', '<input class="input" name="phone" maxlength="20" inputmode="tel" value="' + esc(cust.phone) + '">', 'phone') +
        field('Email *', '<input class="input" name="email" type="email" maxlength="80" value="' + esc(cust.email) + '">', 'email') +
        field('Area', '<select class="input" name="area">' + zones().map(function (a) { return '<option' + (cust.area === a ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('') + '</select>') +
        '<h3>Fit preferences</h3>' +
        field('Preferred fit', '<select class="input" name="fit">' + ['Slim Fit', 'Regular Fit', 'Loose Fit'].map(function (f) { return '<option' + ((cust.fitPrefs || {}).fit === f ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select>') +
        field('Fit note for our tailors', '<input class="input" name="fitNote" maxlength="120" value="' + esc((cust.fitPrefs || {}).note || '') + '" placeholder="e.g. Keep side slits modest">') +
        honeypot() + '<button type="submit" class="btn btn-dark">Save changes (demo)</button></form>' +
        '<div class="card form-card"><h3>Display &amp; motion</h3>' +
        '<label class="check-line switch-line"><input type="checkbox" data-ch="setting" data-k="reducedMotion"' + (st.reducedMotion ? ' checked' : '') + '> Reduce motion <small>Calmer animations across the site</small></label>' +
        '<label class="check-line switch-line"><input type="checkbox" data-ch="setting" data-k="lowData"' + (st.lowData ? ' checked' : '') + '> Low data mode <small>Lighter pages on slow connections</small></label>' +
        '<p class="price-note">Settings are saved in this browser’s demo data.</p></div>' +
        '<div class="card form-card"><h3>Demo data</h3><p>Reset restores all demo products, orders, bookings and settings.</p>' +
        '<button type="button" class="btn btn-ghost danger" data-act="reset-demo">Reset demo data</button></div>';
    }
    return page('account', head('Account', 'Hello, <em class="accent">' + esc(String(cust.name).split(' ')[0]) + '</em>', 'Demo customer account — all data on this page is demo data.') +
      '<div class="account-layout"><aside class="account-nav card"><nav aria-label="Account">' + ACCOUNT_TABS.map(function (t) {
        return '<a href="' + B('account/' + t[0] + '/') + '" class="' + (view === t[0] ? 'on' : '') + '">' + t[1] + '</a>';
      }).join('') + '<a href="' + B('shop/') + '">← Back to shop</a></nav></aside>' +
      '<div class="account-main">' + demoNote('Demo customer: ' + cust.name + ' · ' + cust.phone + ' · Sample account data.') + body + '</div></div>');
  }

  /* ================= BLOG / FAQ / OUTLET / ABOUT / CONTACT / POLICIES ================= */
  function blogView() {
    return page('blog', head('Journal', 'Care, fit &amp; <em class="accent">occasion</em> guides') +
      '<div class="grid-cards">' + blogPosts().map(postCard).join('') + '</div>');
  }
  function blogPostView(params) {
    var slug = params && params.slug;
    var p = blogPosts().filter(function (x) { return x.slug === slug; })[0];
    if (!p) return notFoundView();
    var words = p.body.join(' ').split(/\s+/).length;
    var related = blogPosts().filter(function (x) { return x.slug !== slug; }).slice(0, 2);
    return page('blogPost', '<p class="crumbs"><a href="' + B('blog/') + '">Journal</a> / ' + esc(p.title) + '</p>' +
      '<article class="post"><span class="eyebrow">' + esc(p.tag) + '</span><h1 class="h-display h-1">' + esc(p.title) + '</h1>' +
      '<p class="post-meta">Dola Fashion Team · ' + esc(p.date) + ' · ' + Math.max(1, Math.round(words / 180)) + ' min read</p>' +
      pic(p.img, p.title, 'post-img', 1200, 800, true) +
      p.body.map(function (b) { return '<p>' + esc(b) + '</p>'; }).join('') +
      '<p><a class="btn btn-gold" href="' + B('book/') + '">Book a measurement</a></p></article>' +
      (related.length ? '<section class="section-in"><h2 class="h-display h-2">More from the <em class="accent">journal</em></h2><div class="grid-cards">' + related.map(postCard).join('') + '</div></section>' : ''));
  }
  function faqView() {
    var o = outlet();
    return page('faq', head('FAQ', 'Questions, <em class="accent">answered</em>') +
      accordion(faqs()) +
      '<p class="center">Still unsure? <a href="' + esc(o.wa) + '" target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a> or <a href="' + esc(o.tel) + '">call us</a>.</p>');
  }
  function outletView() {
    var o = outlet();
    return page('outlet', head('Outlet', 'Jamuna <em class="accent">Future Park</em>') +
      '<div class="two-col rv"><div>' + pic('outlet', 'Dola Fashion outlet', 'arch tall', 900, 1100) + '</div>' +
      '<div><h2 class="h-display h-2">' + esc(o.name) + '</h2><p><b>' + esc(o.place) + '</b></p><p>' + esc(o.hours) + '</p>' +
      '<p>Touch the fabrics, try ready-to-wear and be measured in store. Our shop number and floor will be published here once confirmed — please ask the mall information desk for Dola Fashion, or call us and we will guide you.</p>' +
      '<p>Outlet measurement is free. Home measurement covers: ' + zones().join(', ') + '.</p>' +
      '<div class="chip-row">' + zones().map(function (z) { return '<span class="chip">' + esc(z) + '</span>'; }).join('') + '</div>' +
      '<div class="card-actions"><a class="btn btn-gold" href="' + esc(o.maps) + '" target="_blank" rel="noopener noreferrer">Get directions</a>' +
      '<a class="btn btn-dark" href="' + esc(o.tel) + '">Call ' + esc(o.phone) + '</a>' +
      '<a class="btn btn-ghost" href="' + esc(o.wa) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>' +
      '<a class="btn btn-ghost" href="' + B('book/') + '">Book outlet measurement</a></div>' +
      demoNote('Demo outlet details for this prototype.') + '</div></div>');
  }
  function aboutView() {
    var pg = policyOf('about') || policyOf('our-story') || policyOf('story');
    var team = [
      ['Shirin Akter', 'Measurement · Verified female staff', 'Gulshan, Banani, Baridhara, Bashundhara', 4.9],
      ['Moushumi Roy', 'Measurement · Verified female staff', 'Uttara, Bashundhara, Baridhara', 4.8],
      ['Hasina Parvin', 'Measurement · Verified female staff', 'Dhanmondi, Mohammadpur, Mirpur', 4.7],
      ['Selina Begum', 'Tailor', 'Workshop', 4.9],
      ['Farida Yasmin', 'Quality check', 'Workshop', 4.9]
    ];
    var intro = pg ? pg.intro : 'Women in Dhaka juggle work, study and family, and many prefer not to be measured by male tailors.';
    var secs = pg ? pg.sections : [
      ['Why we started', 'A good fit should not need a crowded market or an uncomfortable fitting. So we send trained female measurement staff to your home, and we keep your measurements private and reusable for 180 days.'],
      ['Where we are now', 'One flagship outlet at Jamuna Future Park, a production workshop, and a home-measurement team covering eight Dhaka areas.'],
      ['How an outfit is made', 'Measurement, design approval, cutting, stitching, finishing, quality check, packaging and delivery — eight tracked stages you can follow from your account.']
    ];
    return page('about', head('Our story', 'Woven with care, cut to your <em class="accent">measure</em>') +
      '<p class="lead">' + esc(intro) + '</p>' +
      '<div class="two-col rv"><div>' + pic('lifestyle-seated', 'Women wearing Dola Fashion outfits', 'arch tall', 900, 1100) + '</div>' +
      '<div>' + secs.map(function (s) { return '<section class="info-sec"><h3>' + esc(s[0]) + '</h3><p>' + esc(s[1]) + '</p></section>'; }).join('') +
      '<div class="card-actions"><a class="btn btn-gold" href="' + B('book/') + '">Book a measurement</a><a class="btn btn-ghost" href="' + B('designs/') + '">See designs</a></div></div></div>' +
      '<section class="section-in"><h2 class="h-display h-2">Meet the <em class="accent">team</em> (demo)</h2><div class="grid-cards">' +
      team.map(function (t) {
        return '<article class="card team-card rv"><div class="p-body"><h3 class="p-name">' + esc(t[0]) + '</h3><p class="p-sub">' + esc(t[1]) + '</p>' +
          '<span class="p-rating"><span class="stars" aria-hidden="true">' + stars(t[3]) + '</span> ' + t[3] + '</span><small class="price-note">Areas: ' + esc(t[2]) + '</small></div></article>';
      }).join('') + '</div>' + demoNote('Demo team for this prototype.') + '</section>');
  }
  function contactView() {
    var o = outlet();
    return page('contact', head('Contact', 'Talk to <em class="accent">us</em>') +
      '<div class="two-col"><div class="rv"><h2 class="h-display h-3">Reach us</h2>' +
      '<p><a href="' + esc(o.tel) + '">Call ' + esc(o.phone) + '</a></p>' +
      '<p><a href="' + esc(o.wa) + '" target="_blank" rel="noopener noreferrer">WhatsApp ' + esc(o.phone) + '</a></p>' +
      '<p><a href="' + esc(o.instagram) + '" target="_blank" rel="noopener noreferrer">Instagram @dolafashion.bd</a></p>' +
      '<p>' + esc(o.place) + '<br>' + esc(o.hours) + '</p>' +
      pic('outlet', 'Dola Fashion outlet', 'arch', 900, 700) +
      demoNote('Demo contact page — messages are stored as demo leads in this prototype.') + '</div>' +
      '<form class="card form-card rv" data-form="contact"><h2>Send a message</h2>' +
      field('Your name *', '<input class="input" name="name" maxlength="60" autocomplete="name">', 'name') +
      field('Phone *', '<input class="input" name="phone" maxlength="20" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX">', 'phone') +
      field('Email', '<input class="input" name="email" type="email" maxlength="80" autocomplete="email">', 'email') +
      field('Message *', '<textarea class="input" name="message" rows="4" maxlength="500"></textarea>', 'message') +
      honeypot() + '<button type="submit" class="btn btn-gold btn-block">Send message</button></form></div>');
  }
  function policyPage(name, key, eyebrow, titleHTML, fallback) {
    var pg = policyOf(key) || fallback;
    return page(name, head(eyebrow, titleHTML) + '<p class="lead">' + esc(pg.intro) + '</p>' +
      pg.sections.map(function (s) { return '<section class="info-sec rv"><h3>' + esc(s[0]) + '</h3><p>' + esc(s[1]) + '</p></section>'; }).join('') +
      demoNote('Demo policy summary for this prototype; the live store must publish legally reviewed policies.'));
  }
  function privacyView() {
    return policyPage('privacy', 'privacy', 'Privacy', 'Your data stays <em class="accent">private</em>', {
      intro: 'Your measurements and address are private. This page is a demo policy summary for this prototype.',
      sections: [
        ['What we collect', 'Name, mobile number, email, address, body measurements, order history and reference images you upload.'],
        ['Who can see it', 'Only the staff who need it for your order. Measurement staff see the visits assigned to them. Phone numbers are masked elsewhere.'],
        ['Advertising and analytics', 'With your consent we use analytics cookies. You can accept or decline cookies using the banner on this site; declining stops optional tracking.'],
        ['Your choices', 'Ask us to correct or delete your data at any time by calling or writing to us. You can also delete saved measurements from your account.']
      ]
    });
  }
  function deliveryView() {
    var o = options();
    var pg = policyOf('delivery') || policyOf('delivery-policy');
    var secs = pg ? pg.sections : [
      ['Inside Dhaka', fmt(o.delivery.inside) + ', usually 1 to 3 working days for ready-made items. Orders of ' + fmt(o.delivery.freeAbove) + ' or more are delivered free inside Dhaka.'],
      ['Outside Dhaka', fmt(o.delivery.outside) + ', usually 3 to 5 working days by courier.'],
      ['Made to order', 'Custom outfits take 7 to 14 working days to make after design approval, then 1 to 3 days for delivery inside Dhaka.'],
      ['Cash on delivery', 'Pay the rider when you receive the parcel. Please check the package before paying.']
    ];
    var ret = policyOf('returns');
    return page('delivery', head('Delivery policy', 'Where we deliver &amp; what it <em class="accent">costs</em>') +
      '<p class="lead">' + esc(pg ? pg.intro : 'Where we deliver and what it costs.') + '</p>' +
      '<div class="price-tables"><div class="price-box card"><h3>Delivery charges</h3>' +
      '<div class="sum-line"><span>Inside Dhaka</span><b>' + fmt(o.delivery.inside) + '</b></div>' +
      '<div class="sum-line"><span>Outside Dhaka</span><b>' + fmt(o.delivery.outside) + '</b></div>' +
      '<div class="sum-line"><span>Orders ' + fmt(o.delivery.freeAbove) + '+</span><b>Free (Dhaka)</b></div>' +
      '<div class="sum-line"><span>Ready pieces</span><b>2–4 working days</b></div>' +
      '<div class="sum-line"><span>Made to order</span><b>7–14 working days</b></div></div></div>' +
      secs.map(function (s) { return '<section class="info-sec rv"><h3>' + esc(s[0]) + '</h3><p>' + esc(s[1]) + '</p></section>'; }).join('') +
      '<section class="info-sec rv"><h3>Returns &amp; exchanges</h3>' +
      (ret ? ret.sections.map(function (s) { return '<p><b>' + esc(s[0]) + ':</b> ' + esc(s[1]) + '</p>'; }).join('') :
        '<p>Ready-made items: return or exchange within 3 days of delivery, unused and with tags. Damaged or wrong items are picked up free of charge. Custom outfits are not returnable, but we alter the fit free of charge within 7 days.</p>') +
      '</section>' + demoNote('Demo policy summary for this prototype.'));
  }

  /* ================= COLLECTIONS ================= */
  function collectionsView(params) {
    var kind = (params && params.kind) || 'eid';
    var cols = collectionsData();
    if (!cols[kind]) kind = 'eid';
    var c = cols[kind];
    var days = daysLeft(c.orderBy);
    var prods = products().filter(function (p) {
      if (p.active === false) return false;
      return kind === 'eid'
        ? (p.category === 'Three Piece' || p.kind === 'gown' || p.collection === 'Eid')
        : (p.pattern === 'block' || p.collection === 'Pohela Boishakh' || /cotton|voile|linen/i.test(p.fabric || ''));
    });
    var dsns = designs().filter(function (d) {
      if (d.active === false) return false;
      return kind === 'eid' ? (d.occasion === 'Eid' || d.category === 'Bridal' || d.category === 'Three Piece') : (d.occasion === 'Festival' || /cotton|linen/i.test(d.fabric || ''));
    });
    return page('collections',
      '<div class="collection-hero rv"><div class="collection-media">' + pic(c.hero || 'life-eid', c.title, 'hero-img', 1400, 900, true) + '</div>' +
      '<div class="collection-copy"><span class="eyebrow">Collection</span><h1 class="h-display h-1">' + esc(c.title) + '</h1>' +
      '<p class="lead">Order by <b>' + esc(c.orderBy) + '</b> — ' + (days >= 0 ? days + ' days left' : 'demo date passed') + '. ' + esc(c.note || '') + '</p>' +
      '<div class="countdown" data-countdown="' + esc(c.orderBy) + '" aria-label="Time left to order">' +
      '<span class="cd-cell"><b data-cd="d">–</b><small>days</small></span><span class="cd-cell"><b data-cd="h">–</b><small>hours</small></span><span class="cd-cell"><b data-cd="m">–</b><small>minutes</small></span><span class="cd-cell"><b data-cd="s">–</b><small>seconds</small></span></div>' +
      '<div class="card-actions"><a class="btn btn-gold" href="' + B('book/') + '">Book measurement</a><a class="btn btn-ghost" href="' + B('designs/') + '">See designs</a></div></div></div>' +
      '<div class="chip-row collection-tabs">' + Object.keys(cols).map(function (k) {
        return '<a class="chip' + (k === kind ? ' is-on' : '') + '" href="' + B('collections/') + '?kind=' + encodeURIComponent(k) + '">' + esc(cols[k].title) + '</a>';
      }).join('') + '</div>' + trustStrip() +
      '<section class="section-in"><h2 class="h-display h-2">Pieces for ' + esc(c.title) + '</h2><div class="grid-cards">' + prods.map(pCard).join('') + '</div></section>' +
      '<section class="section-in"><h2 class="h-display h-2">Designs to make yours</h2><div class="grid-cards">' + dsns.map(function (d) { return dCard(d); }).join('') + '</div></section>');
  }
  function initCountdown() {
    var el = $('[data-countdown]');
    if (!el) return;
    var target = new Date(el.getAttribute('data-countdown') + 'T23:59:59');
    function tick() {
      var diff = target - new Date();
      if (diff < 0) diff = 0;
      var d = Math.floor(diff / 864e5), h = Math.floor(diff / 36e5) % 24, m = Math.floor(diff / 6e4) % 60, s = Math.floor(diff / 1e3) % 60;
      var set = function (k, v) { var n = $('[data-cd="' + k + '"]', el); if (n) n.textContent = v; };
      set('d', d); set('h', h); set('m', m); set('s', s);
    }
    tick();
    if (W.__cdInt) clearInterval(W.__cdInt);
    W.__cdInt = setInterval(tick, 1000);
  }

  /* ================= MEASURE GUIDE ================= */
  var MG = null;
  function fitConfidence(vals, fit) {
    var filled = Object.keys(vals || {}).filter(function (k) { return +vals[k] > 0; }).length;
    var pct = Math.min(80, filled * 10);
    if (fit) pct += 10;
    if (isCustomer()) pct += 10;
    return Math.min(100, pct);
  }
  function measureGuideView() {
    if (!MG) MG = { step: 0, values: {}, fit: '', reco: null };
    var g = MG, conf = fitConfidence(g.values, g.fit), body = '';
    if (g.step === 0) {
      body = '<div class="two-col"><div>' + pic('story-measure', 'Self measurement at home', 'arch tall', 900, 1100) + '</div>' +
        '<div><h2 class="h-display h-2">Measure yourself at <em class="accent">home</em></h2>' +
        '<p>Eight measurements, one soft tape, about five minutes. Your specialist confirms exact values at the visit or before cutting.</p>' +
        '<p class="note-box">Honest note: camera AI measurement comes later. In this demo nothing is uploaded.</p>' +
        '<p class="q-label">Your fit preference</p><div class="chip-row">' + ['Slim Fit', 'Regular Fit', 'Loose Fit'].map(function (f) {
          return '<button type="button" class="chip' + (g.fit === f ? ' is-on' : '') + '" data-act="mg-fit" data-v="' + f + '">' + f + '</button>';
        }).join('') + '</div>' +
        '<div class="book-nav"><span></span><button type="button" class="btn btn-gold" data-act="mg-next">Start measuring</button></div></div></div>';
    } else if (g.step <= MEASURE_STEPS.length) {
      var s = MEASURE_STEPS[g.step - 1];
      body = '<div class="fit-grid"><div class="diagram">' + pic('story-measure', 'Measurement photo guide', 'arch tall', 900, 1100) +
        '<svg class="measure-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="measure-line" d="M' + MEASURE_STEPS.map(function (x) { return x[3] + ' ' + x[4]; }).join(' L') + '" fill="none" stroke="#b69560" stroke-width="0.7" stroke-dasharray="2 1.4"/></svg>' +
        MEASURE_STEPS.map(function (x, i) {
          return '<button type="button" class="hotspot' + (i === g.step - 1 ? ' is-on' : '') + '" data-act="mg-goto" data-v="' + (i + 1) + '" data-x="' + x[3] + '" data-y="' + x[4] + '" aria-label="' + esc(x[0]) + '">' + (i + 1) + '</button>';
        }).join('') + '</div>' +
        '<div><span class="eyebrow">Measurement ' + g.step + ' of ' + MEASURE_STEPS.length + '</span><h2 class="h-display h-3">' + esc(s[0]) + '</h2><p>' + esc(s[2]) + '</p>' +
        field(s[0] + ' (inches) *', '<input class="input" type="number" step="0.1" min="5" max="80" inputmode="decimal" value="' + esc(g.values[s[1]] != null ? g.values[s[1]] : '') + '" data-in="mg-value" data-k="' + esc(s[1]) + '">', 'mg') +
        '<p class="price-note">Standard starting point: ' + MEASURE_DEFAULTS[s[1]] + '″ — replace it with your own tape reading.</p>' +
        '<div class="gauge"><p>Fit confidence: <b data-conf-num>' + conf + '%</b></p><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + conf + '"><span class="progress-fill" data-w="' + conf + '" data-conf-bar></span></div></div>' +
        '<div class="book-nav"><button type="button" class="btn btn-ghost" data-act="mg-back">Back</button><button type="button" class="btn btn-gold" data-act="mg-next">' + (g.step === MEASURE_STEPS.length ? 'Review' : 'Next') + '</button></div></div></div>';
    } else {
      body = '<h2 class="h-display h-2">Review your <em class="accent">measurements</em></h2>' +
        '<div class="measure-card card"><h3>Fit confidence: ' + conf + '%</h3><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + conf + '"><span class="progress-fill" data-w="' + conf + '"></span></div>' +
        '<p class="price-note">Confidence grows with completed measurements and a saved fit preference. Your specialist still confirms before cutting.</p>' +
        MEASURE_STEPS.map(function (x) {
          return field(x[0] + ' (in)', '<input class="input" type="number" step="0.1" min="5" max="80" inputmode="decimal" value="' + esc(g.values[x[1]] != null ? g.values[x[1]] : '') + '" data-in="mg-value" data-k="' + esc(x[1]) + '">');
        }).join('') +
        '<p class="q-label">Fit preference</p><div class="chip-row">' + ['Slim Fit', 'Regular Fit', 'Loose Fit'].map(function (f) {
          return '<button type="button" class="chip' + (g.fit === f ? ' is-on' : '') + '" data-act="mg-fit" data-v="' + f + '">' + f + '</button>';
        }).join('') + '</div></div>' +
        '<div class="card form-card"><h3>Size recommender</h3><form data-form="mg-reco">' +
        field('Height (cm) *', '<input class="input" name="height" type="number" min="120" max="210" inputmode="numeric">', 'height') +
        field('Weight (kg) *', '<input class="input" name="weight" type="number" min="30" max="180" inputmode="numeric">', 'weight') +
        field('Usual size', '<select class="input" name="usual"><option value="">—</option>' + options().sizes.map(function (z) { return '<option>' + z + '</option>'; }).join('') + '</select>') +
        honeypot() + '<button type="submit" class="btn btn-dark">Recommend my size</button><div data-reco-out>' +
        (g.reco ? '<p class="note-box">Recommended size: <b>' + esc(g.reco.size) + '</b> (BMI ' + g.reco.bmi + ', demo guidance). Between sizes? Custom Fit is tailored to you.</p><div class="progress"><span class="progress-fill" data-w="' + Math.min(100, Math.round(g.reco.bmi / 35 * 100)) + '"></span></div>' : '') +
        '</div></form></div>' +
        '<div class="card-actions"><button type="button" class="btn btn-gold" data-act="mg-save">' + (isCustomer() ? 'Save to my measurements' : 'Use in booking (self measurement)') + '</button>' +
        '<a class="btn btn-ghost" href="' + B('book/') + '">Book a home visit instead</a><button type="button" class="btn btn-ghost" data-act="mg-back">Back</button></div>' +
        '<p class="price-note">Demo: saved measurements stay in this browser’s demo data.</p>';
    }
    return page('measure-guide', head('Measure guide', 'Your tape, <em class="accent">your fit</em>', 'Guided self measurement — or book a female specialist to visit your home.') + body);
  }

  /* ================= GIFT CARDS ================= */
  var GC = { amount: 1000, last: null, check: '' };
  function giftCardsView() {
    var s = S();
    var mine = (s.giftCards || []).filter(function (g) { return isCustomer() ? g.customerId === demoCustomer().id : (s.myGiftCodes || []).indexOf(g.code) !== -1; });
    return page('gift-cards', head('Gift cards', 'Give a <em class="accent">perfect fit</em>', 'Demo gift cards — codes work at this demo checkout. No real payment is taken.') +
      '<div class="checkout-layout"><div>' +
      (GC.last ? '<div class="note-box big"><h3>Gift card created (demo)</h3><p>Code: <b>' + esc(GC.last.code) + '</b> · ' + fmt(GC.last.amount) + '</p><p>Share the code with your loved one. It can be redeemed at checkout; leftover balance stays on the card.</p><button type="button" class="btn btn-ghost btn-sm" data-act="copy-code" data-v="' + esc(GC.last.code) + '">Copy code</button></div>' : '') +
      '<form class="card form-card" data-form="giftcard-buy"><h3>Buy a gift card</h3>' +
      '<p class="q-label">Amount</p><div class="chip-row">' + [500, 1000, 2000, 5000].map(function (v) {
        return '<button type="button" class="chip' + (GC.amount === v ? ' is-on' : '') + '" data-act="gift-amount" data-v="' + v + '">' + fmt(v) + '</button>';
      }).join('') + '</div>' +
      field('Your name *', '<input class="input" name="name" maxlength="60" autocomplete="name">', 'name') +
      field('For (recipient name)', '<input class="input" name="recipient" maxlength="60" placeholder="Optional">') +
      honeypot() + '<button type="submit" class="btn btn-gold">Create gift card (demo)</button></form>' +
      '<form class="card form-card" data-form="giftcard-check"><h3>Check a balance</h3>' +
      field('Gift card code', '<input class="input" name="code" maxlength="24" placeholder="DOLA-GIFT-XXXXX">', 'code') +
      honeypot() + '<button type="submit" class="btn btn-ghost">Check balance</button>' +
      (GC.check ? '<p class="note-box">' + esc(GC.check) + '</p>' : '') + '</form></div>' +
      '<aside class="order-side card"><h3>My gift cards</h3>' +
      (mine.length ? mine.map(function (g) {
        return '<div class="sum-line item"><span><b>' + esc(g.code) + '</b><small>' + esc(g.status) + ' · bought ' + esc(g.date) + (g.recipient ? ' · for ' + esc(g.recipient) : '') + '</small></span><b>' + fmt(g.balance) + '</b></div>';
      }).join('') : '<p>No gift cards yet.</p>') +
      '<p class="price-note">Redeem at checkout: enter the code in the gift card box. Demo cards only work in this prototype.</p></aside></div>');
  }

  /* ================= SEARCH ================= */
  function sanitizeQuery(q) {
    return String(q || '').replace(/[^\p{L}\p{N}\s\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  }
  function searchView(params) {
    var q = sanitizeQuery(params && params.q);
    var ql = q.toLowerCase();
    function match(txt) { return ql && String(txt || '').toLowerCase().indexOf(ql) !== -1; }
    var ps = q ? products().filter(function (p) { return p.active !== false && (match(p.name) || match(p.fabric) || match(p.category) || match(p.collection)); }) : [];
    var ds = q ? designs().filter(function (d) { return d.active !== false && (match(d.name) || match(d.fabric) || match(d.category) || match(d.occasion) || match(d.id)); }) : [];
    var bs = q ? blogPosts().filter(function (p) { return match(p.title) || match(p.tag); }) : [];
    var fs = q ? faqs().filter(function (f) { return match(f.q) || match(f.a); }) : [];
    var total = ps.length + ds.length + bs.length + fs.length;
    return page('search', head('Search', 'Find your <em class="accent">piece</em>') +
      '<form class="search-form card" data-form="search" role="search">' +
      field('Search products, designs, guides', '<input class="input" name="q" type="search" maxlength="60" value="' + esc(q) + '" placeholder="three-piece, jamdani, bridal…">') +
      honeypot() + '<button type="submit" class="btn btn-gold">Search</button></form>' +
      (q ? '<p class="result-count">' + total + ' result' + (total === 1 ? '' : 's') + ' for “' + esc(q) + '”</p>' : '<p class="price-note">Try “jamdani”, “kurti” or “bridal”.</p>') +
      (ps.length ? '<section class="section-in"><h2 class="h-display h-3">Products</h2><div class="grid-cards">' + ps.map(pCard).join('') + '</div></section>' : '') +
      (ds.length ? '<section class="section-in"><h2 class="h-display h-3">Designs</h2><div class="grid-cards">' + ds.map(function (d) { return dCard(d); }).join('') + '</div></section>' : '') +
      (bs.length ? '<section class="section-in"><h2 class="h-display h-3">Journal</h2><div class="grid-cards">' + bs.map(postCard).join('') + '</div></section>' : '') +
      (fs.length ? '<section class="section-in"><h2 class="h-display h-3">Answers</h2>' + accordion(fs) + '</section>' : '') +
      (q && !total ? '<div class="empty-box"><h2>No matches</h2><p>Try a fabric, a category or a design code like DL-DSN-101.</p><a class="btn btn-gold" href="' + B('shop/') + '">Browse the shop</a></div>' : ''));
  }

  /* ================= 404 ================= */
  function notFoundView() {
    return page('notfound', '<div class="notfound rv"><span class="eyebrow">404</span>' +
      '<h1 class="h-display h-1">This page could not be <em class="accent">found</em></h1>' +
      '<p class="lead">The page you are looking for may have moved. Try the shop, designs, or book a measurement instead.</p>' +
      '<form class="search-form" data-form="search" role="search">' + field('Search', '<input class="input" name="q" type="search" maxlength="60" placeholder="Search three-piece, jamdani…">') + honeypot() + '<button type="submit" class="btn btn-gold">Search</button></form>' +
      '<div class="card-actions center"><a class="btn btn-dark" href="' + B('') + '">Home</a><a class="btn btn-ghost" href="' + B('shop/') + '">Shop</a><a class="btn btn-ghost" href="' + B('designs/') + '">Designs</a><a class="btn btn-ghost" href="' + B('book/') + '">Book</a></div></div>');
  }

  /* ================= ADMIN / POS / STAFF ================= */
  function seedDemoIfEmpty() {
    var s = S();
    if (s._viewsSeeded) return;
    if (s.orders.some(function (o) { return o.id === 'DL-ORD-6001'; })) { s._viewsSeeded = true; return; }
    var prods = products();
    if (!prods.length) return;
    var names = [['Nusrat Jahan', '01700010000', 'Gulshan'], ['Farhana Akter', '01700010137', 'Uttara'], ['Tasnim Rahman', '01700010274', 'Dhanmondi'], ['Sadia Islam', '01700010411', 'Mirpur'], ['Mehzabin Chowdhury', '01700010548', 'Bashundhara']];
    var statuses = ['Delivered', 'Delivered', 'Processing', 'Production', 'Confirmed', 'Awaiting confirmation call'];
    for (var i = 0; i < 6; i++) {
      var p = prods[i % prods.length], c = names[i % names.length];
      var custom = i % 3 === 2;
      var total = saleOf(p) + 80;
      s.orders.push({
        id: 'DL-ORD-' + (6001 + i), customerId: i === 0 ? demoCustomer().id : 'C-' + (1001 + i), name: c[0], phone: c[1],
        type: custom ? 'custom' : 'ready', channel: i % 4 === 3 ? 'Outlet' : 'Online',
        items: [{ name: custom ? 'Custom ' + p.category : p.name, productId: p.id, category: p.category, size: custom ? 'Custom Fit' : 'M', color: p.imgColor || defaultColorOf(p), qty: 1, price: saleOf(p) }],
        subtotal: saleOf(p), discount: 0, deliveryFee: 80, visitFee: custom ? 200 : 0, total: total + (custom ? 200 : 0),
        paid: statuses[i] === 'Delivered' ? total + (custom ? 200 : 0) : (custom ? 500 : 0), refunded: 0,
        method: i % 2 ? 'bKash' : 'Cash on Delivery', status: statuses[i], date: addDaysISO(-(i * 3 + 1)), area: c[2], history: []
      });
    }
    var ds = designs();
    for (var j = 0; j < 4; j++) {
      var cc = names[j % names.length];
      s.bookings.push({
        id: 'DL-BKG-' + todayISO().replace(/-/g, '') + '-' + (1042 + j), customerId: j === 0 ? demoCustomer().id : 'C-' + (1001 + j),
        name: cc[0], phone: cc[1], email: '', address: 'House ' + (j + 4) + ', Road ' + (j + 2), area: cc[2], mode: 'home',
        category: 'Three Piece', designId: ds.length ? ds[j % ds.length].id : '', fabric: ds.length ? ds[j % ds.length].fabric : 'Silk Jacquard', color: ds.length ? ds[j % ds.length].color : 'Emerald',
        date: addDaysISO(j), slot: slots()[j % slots().length], staffId: 'S-F1', staffName: 'Shirin Akter',
        charges: { stitching: 900, fabric: 2400, visit: 200 }, payment: 'Cash on Delivery', step: 1 + j, status: j === 3 ? 'In Progress' : 'Assigned',
        createdAt: addDaysISO(j - 3), orderId: 'DL-ORD-' + (6001 + j)
      });
    }
    s.payments = s.orders.filter(function (o) { return o.paid > 0; }).map(function (o) {
      return { id: 'PAY-' + o.id.slice(-4), orderId: o.id, customerId: o.customerId, amount: o.paid, method: o.method, date: o.date, kind: 'Payment' };
    });
    s._viewsSeeded = true;
    persist();
  }
  function adminGate(moduleId) {
    return page('admin', head('Admin (demo)', 'Demo <em class="accent">dashboard</em>') +
      gateCard('story-finish', 'Finished outfits on the rail', 'Demo role required',
        '<p>You are viewing as <b>' + esc(roleLabel(S().role)) + '</b>. Admin modules are shown only to demo staff roles. Switch <b>“View the demo as”</b> (top of the page) to Super Admin or another staff role to explore. This browser demo is not real access control.</p>' +
        demoNote('Demo admin — clearly labelled, browser-only, not real security.'),
        '<a class="btn btn-gold" href="' + B('') + '">Back to store</a>'));
  }
  function adminShell(moduleId, main) {
    var groups = {};
    adminModules().forEach(function (m) { (groups[m.group] = groups[m.group] || []).push(m); });
    return '<div class="admin-layout"><aside class="admin-side card"><p class="admin-role">Viewing as <b>' + esc(roleLabel(S().role)) + '</b> (demo)</p>' +
      Object.keys(groups).map(function (g) {
        return '<h5>' + esc(g) + '</h5>' + groups[g].map(function (m) {
          return '<a href="' + B('admin/') + '?module=' + encodeURIComponent(m.id) + '" class="' + (moduleId === m.id ? 'on' : '') + '">' + esc(m.label) + '</a>';
        }).join('');
      }).join('') +
      '<h5>Store</h5><a href="' + B('pos/') + '" class="' + (moduleId === 'pos' ? 'on' : '') + '">POS Billing</a>' +
      '<a href="' + B('') + '">← Back to store</a>' +
      '<button type="button" class="btn btn-ghost btn-sm danger" data-act="reset-demo">Reset demo data</button></aside>' +
      '<div class="admin-main">' + demoNote('Demo admin — numbers are computed from demo orders and bookings in this browser.') + main + '</div></div>';
  }
  function adminHead(t, noFilter) {
    return '<div class="admin-head"><h2 class="h-display h-3">' + esc(t) + '</h2><span class="badge badge-status">Demo data</span></div>' +
      (noFilter ? '' : '<div class="admin-tools"><input class="input" type="search" maxlength="60" placeholder="Filter this table…" data-in="admin-filter" aria-label="Filter table"></div>');
  }
  /* v7: module summary chips — counts computed from the same demo data */
  function statChips(pairs) {
    return '<div class="stat-chips">' + pairs.map(function (p, i) {
      return '<span class="stat-chip rv" data-d="' + (i * 0.07) + '"><b>' + esc(p[1]) + '</b>' + esc(p[0]) + '</span>';
    }).join('') + '</div>';
  }
  /* v7: richer role gate — arch image, gold rule, clear next step */
  function gateCard(img, imgAlt, title, bodyHTML, actionsHTML) {
    return '<div class="gate-card card rv"><div class="gate-img">' + pic(img, imgAlt, 'arch', 640, 760) + '</div>' +
      '<div class="gate-body"><span class="gate-rule" aria-hidden="true"></span><h2 class="h-display h-3">' + title + '</h2>' + bodyHTML +
      '<div class="card-actions">' + actionsHTML + '</div></div></div>';
  }
  function customersDemo() {
    var seen = {}, out = [];
    S().orders.forEach(function (o) {
      var key = o.customerId || o.phone || o.name;
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push({ id: o.customerId || 'GUEST', name: o.name || (o.customerId === demoCustomer().id ? demoCustomer().name : 'Demo customer'), phone: o.phone || '', area: o.area || '' });
    });
    if (!out.length) out.push({ id: demoCustomer().id, name: demoCustomer().name, phone: demoCustomer().phone, area: demoCustomer().area });
    return out;
  }
  function adminView(params) {
    seedDemoIfEmpty();
    var moduleId = (params && params.module) || '';
    if (!moduleId) {
      try {
        var segs = location.pathname.split('/').filter(Boolean), ai = segs.indexOf('admin');
        if (ai >= 0 && segs[ai + 1]) moduleId = decodeURIComponent(segs[ai + 1]);
      } catch (e) { /* default below */ }
    }
    if (!moduleId) moduleId = 'dashboard';
    if (!isAdminRole()) return adminGate(moduleId);
    var s = S(), main = '';
    var orders = s.orders.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    var bookings = s.bookings.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    if (moduleId === 'dashboard') {
      var revenue = orders.reduce(function (a, o) { return a + (+o.paid || 0); }, 0);
      var months = lastMonths(6).map(function (mk) { return [mk, orders.filter(function (o) { return String(o.date || '').slice(0, 7) === mk; }).reduce(function (a, o) { return a + (+o.paid || 0); }, 0)]; });
      var lowStock = products().filter(function (p) { return options().sizes.some(function (z) { return stockOf(p, z) <= 2; }); }).length;
      main = adminHead('Dashboard', true) + '<div class="kpi-grid">' +
        '<div class="kpi card rv"><b>' + fmt(revenue) + '</b><span>Payments received (demo)</span></div>' +
        '<div class="kpi card"><b>' + orders.length + '</b><span>Orders</span></div>' +
        '<div class="kpi card"><b>' + bookings.filter(function (b) { return b.date === todayISO(); }).length + '</b><span>Visits today</span></div>' +
        '<div class="kpi card"><b>' + bookings.filter(function (b) { return b.date >= todayISO() && b.status !== 'Cancelled' && b.status !== 'Completed'; }).length + '</b><span>Upcoming visits</span></div>' +
        '<div class="kpi card"><b>' + customersDemo().length + '</b><span>Demo customers</span></div>' +
        '<div class="kpi card"><b>' + lowStock + '</b><span>Low-stock products</span></div></div>' +
        barChart(months, 'Payments by month') +
        '<h3>Recent orders</h3>' + tbl(['Order', 'Customer', 'Total', 'Status', 'Date'], orders.slice(0, 8).map(function (o) {
          return '<tr><td>' + esc(o.id) + '</td><td>' + esc(o.name || 'Guest') + '</td><td>' + fmt(o.total) + '</td><td><span class="badge badge-status">' + esc(o.status) + '</span></td><td>' + esc(o.date) + '</td></tr>';
        }));
    } else if (moduleId === 'orders') {
      main = adminHead('Order Management') + statChips([['orders', orders.length], ['in progress', orders.filter(function (o) { return !/delivered|cancelled/i.test(String(o.status || '')); }).length], ['order value', fmt(orders.reduce(function (a, o) { return a + (+o.total || 0); }, 0))], ['due', fmt(orders.reduce(function (a, o) { return a + ((+o.total || 0) - (+o.paid || 0)); }, 0))]]) + tbl(['Order', 'Customer', 'Type', 'Total', 'Paid', 'Status', 'Actions'], orders.map(function (o) {
        var st = trackStage(o);
        var act = '';
        if (o.status === 'Awaiting confirmation call') act += '<button type="button" class="btn btn-gold btn-sm" data-act="adm-order-confirm" data-id="' + esc(o.id) + '">Confirm (after call)</button>';
        else if (st.i < st.flow.length - 1) act += '<button type="button" class="btn btn-dark btn-sm" data-act="adm-order-advance" data-id="' + esc(o.id) + '">→ ' + esc(st.flow[st.i + 1]) + '</button>';
        if ((+o.paid || 0) > (+o.refunded || 0)) act += ' <button type="button" class="btn btn-ghost btn-sm" data-act="adm-order-refund" data-id="' + esc(o.id) + '">Refund</button>';
        return '<tr><td>' + esc(o.id) + '</td><td>' + esc(o.name || 'Guest') + '</td><td>' + esc(o.type || '') + '</td><td>' + fmt(o.total) + '</td><td>' + fmt(o.paid) + '</td><td><span class="badge badge-status">' + esc(o.status) + '</span></td><td>' + act + '</td></tr>';
      }));
    } else if (moduleId === 'bookings' || moduleId === 'assignment') {
      var staffList = ['Shirin Akter', 'Moushumi Roy', 'Hasina Parvin', 'Rokeya Khatun'];
      main = adminHead(moduleId === 'bookings' ? 'Booking Management' : 'Staff Assignment') + statChips([['bookings', bookings.length], ['home visits', bookings.filter(function (b) { return b.mode === 'home'; }).length], ['upcoming', bookings.filter(function (b) { return b.status !== 'Completed' && b.status !== 'Cancelled'; }).length]]) + tbl(['Booking', 'Customer', 'Service', 'Date / slot', 'Area', 'Staff', 'Status'], bookings.map(function (b) {
        return '<tr><td>' + esc(b.id) + '</td><td>' + esc(b.name || '') + '</td><td>' + esc(b.mode === 'home' ? 'Home Measurement' : b.mode === 'outlet' ? 'Outlet Measurement' : 'Measurement') + '</td><td>' + esc(b.date) + '<br><small>' + esc(b.slot) + '</small></td><td>' + esc(b.area || '') + '</td>' +
          '<td><select class="input mini" data-ch="adm-assign" data-id="' + esc(b.id) + '">' + staffList.map(function (n) { return '<option' + ((b.staffName || 'Shirin Akter') === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></td>' +
          '<td><span class="badge badge-status">' + esc(b.status) + '</span></td></tr>';
      })) + '<p class="price-note">Assignment is a demo control — the live store checks area coverage and staff availability.</p>';
    } else if (moduleId === 'products') {
      main = adminHead('Product Management') + statChips([['pieces', products().length], ['visible in shop', products().filter(function (p) { return p.active !== false; }).length], ['on sale', products().filter(function (p) { return +p.discount > 0; }).length]]) + tbl(['SKU', 'Name', 'Category', 'Price', 'Sale', 'Stock S/M/L/XL', 'Active', ''], products().map(function (p) {
        return '<tr><td>' + esc(p.sku || p.id) + '</td><td>' + esc(p.name) + '</td><td>' + esc(p.category) + '</td>' +
          '<td><input class="input mini" type="number" min="1" value="' + (+p.price || 0) + '" data-ch="adm-prod-price" data-id="' + esc(p.id) + '"></td><td>' + fmt(saleOf(p)) + '</td>' +
          '<td>' + options().sizes.map(function (z) { return z + ':' + stockOf(p, z); }).join(' ') + '</td><td>' + (p.active === false ? 'No' : 'Yes') + '</td>' +
          '<td><button type="button" class="btn btn-ghost btn-sm" data-act="adm-prod-toggle" data-id="' + esc(p.id) + '">' + (p.active === false ? 'Show' : 'Hide') + '</button></td></tr>';
      }));
    } else if (moduleId === 'designs') {
      main = adminHead('Design Gallery Management') + statChips([['designs', designs().length], ['visible', designs().filter(function (d) { return d.active !== false; }).length], ['bridal', designs().filter(function (d) { return /bridal/i.test(String(d.category || '') + String(d.occasion || '')); }).length]]) + tbl(['ID', 'Name', 'Category', 'Fabric', 'From price', 'Active', ''], designs().map(function (d) {
        return '<tr><td>' + esc(d.id) + '</td><td>' + esc(d.name) + '</td><td>' + esc(d.category) + '</td><td>' + esc(d.fabric || '') + '</td><td>' + fmt(designFrom(d)) + '</td><td>' + (d.active === false ? 'No' : 'Yes') + '</td>' +
          '<td><button type="button" class="btn btn-ghost btn-sm" data-act="adm-design-toggle" data-id="' + esc(d.id) + '">' + (d.active === false ? 'Show' : 'Hide') + '</button></td></tr>';
      })) + '<p class="price-note">Design “from” price = stitching + its fabric + design premium, from the same math as booking.</p>';
    } else if (moduleId === 'customers') {
      main = adminHead('Customer Management') + statChips([['customers', customersDemo().length], ['orders', orders.length], ['total spent', fmt(orders.reduce(function (a, o) { return a + (+o.total || 0); }, 0))]]) + tbl(['ID', 'Name', 'Phone', 'Area', 'Orders', 'Spent'], customersDemo().map(function (c) {
        var os = orders.filter(function (o) { return o.customerId === c.id || o.phone === c.phone; });
        return '<tr><td>' + esc(c.id) + '</td><td>' + esc(c.name) + '</td><td>' + (s.role === 'super-admin' ? esc(c.phone) : maskPhone(c.phone)) + '</td><td>' + esc(c.area) + '</td><td>' + os.length + '</td><td>' + fmt(os.reduce(function (a, o) { return a + (+o.total || 0); }, 0)) + '</td></tr>';
      })) + demoNote('Demo customers derived from demo orders. Phone numbers are masked except for Super Admin (demo).');
    } else if (moduleId === 'production') {
      var jobs = orders.filter(function (o) { return o.type === 'custom' && !/delivered/i.test(String(o.status || '')); });
      main = adminHead('Production Management', true) + (jobs.length ? jobs.map(function (o) {
        return '<article class="card job-card"><div class="p-body"><div class="order-head"><b>' + esc(o.id) + ' · ' + esc((o.items && o.items[0] && o.items[0].name) || '') + '</b><span class="badge badge-status">' + esc(o.status) + '</span></div>' +
          timelineHTML(o) +
          '<div class="card-actions"><button type="button" class="btn btn-dark btn-sm" data-act="adm-order-advance" data-id="' + esc(o.id) + '">Advance stage</button></div></div></article>';
      }).join('') : '<p class="empty">No custom jobs in production.</p>');
    } else if (moduleId === 'finance' || moduleId === 'expenses' || moduleId === 'reports') {
      var pays = (s.payments || []).slice().reverse();
      var rev = pays.reduce(function (a, p) { return a + (+p.amount || 0); }, 0);
      var byCat = {};
      orders.forEach(function (o) { (o.items || []).forEach(function (it) { byCat[it.category || 'Other'] = (byCat[it.category || 'Other'] || 0) + (+it.price || 0) * (+it.qty || 1); }); });
      var months2 = lastMonths(6).map(function (mk) { return [mk, orders.filter(function (o) { return String(o.date || '').slice(0, 7) === mk; }).reduce(function (a, o) { return a + (+o.total || 0); }, 0)]; });
      main = adminHead(moduleId === 'reports' ? 'Reports & Analytics' : 'Finance Management') +
        '<div class="kpi-grid"><div class="kpi card"><b>' + fmt(rev) + '</b><span>Payments received</span></div>' +
        '<div class="kpi card"><b>' + fmt(orders.reduce(function (a, o) { return a + ((+o.total || 0) - (+o.paid || 0)); }, 0)) + '</b><span>Due from customers</span></div>' +
        '<div class="kpi card"><b>' + orders.length + '</b><span>Orders</span></div></div>' +
        barChart(months2, 'Order value by month') + barChart(Object.keys(byCat).map(function (k) { return [k, byCat[k]]; }), 'Sales by category') +
        '<h3>Payments</h3>' + tbl(['Date', 'Order', 'Customer', 'Method', 'Kind', 'Amount'], pays.slice(0, 25).map(function (p) {
          return '<tr><td>' + esc(p.date) + '</td><td>' + esc(p.orderId) + '</td><td>' + esc(p.customerId) + '</td><td>' + esc(p.method) + '</td><td>' + esc(p.kind || 'Payment') + '</td><td>' + fmt(p.amount) + '</td></tr>';
        }));
    } else if (moduleId === 'marketing') {
      main = adminHead('Marketing Management') + statChips([['active coupons', coupons().filter(function (c) { return c.active !== false; }).length], ['gift cards', (s.giftCards || []).length], ['leads', (s.leads || []).length], ['unhandled leads', (s.leads || []).filter(function (l) { return !l.handled; }).length]]) + '<h3>Coupons</h3>' + tbl(['Code', 'Value', 'Min order', 'Uses', 'Active', ''], coupons().map(function (c) {
        return '<tr><td>' + esc(c.code) + '</td><td>' + (c.kind === 'percent' ? esc(c.value) + '%' : fmt(c.value)) + '</td><td>' + fmt(c.min) + '</td><td>' + (+c.uses || 0) + '</td><td>' + (c.active === false ? 'No' : 'Yes') + '</td>' +
          '<td><button type="button" class="btn btn-ghost btn-sm" data-act="adm-coupon-toggle" data-id="' + esc(c.code) + '">' + (c.active === false ? 'Activate' : 'Deactivate') + '</button></td></tr>';
      })) +
      '<form class="card form-card" data-form="coupon-admin"><h3>New coupon</h3>' +
      field('Code *', '<input class="input" name="code" maxlength="24">', 'code') +
      field('Kind', '<select class="input" name="kind"><option value="percent">Percent %</option><option value="flat">Flat ৳</option></select>') +
      field('Value *', '<input class="input" name="value" type="number" min="1">', 'value') +
      field('Minimum order', '<input class="input" name="min" type="number" min="0" value="0">') +
      honeypot() + '<button type="submit" class="btn btn-dark">Create coupon</button></form>' +
      '<h3>Gift cards</h3>' + tbl(['Code', 'Amount', 'Balance', 'Status', 'Date'], (s.giftCards || []).map(function (g) {
        return '<tr><td>' + esc(g.code) + '</td><td>' + fmt(g.amount) + '</td><td>' + fmt(g.balance) + '</td><td>' + esc(g.status) + '</td><td>' + esc(g.date) + '</td></tr>';
      })) +
      '<h3>Leads</h3>' + tbl(['Date', 'Name', 'Contact', 'Message', 'Handled'], (s.leads || []).map(function (l) {
        return '<tr><td>' + esc(l.date) + '</td><td>' + esc(l.name) + '</td><td>' + esc(l.contact) + '</td><td>' + esc(l.message) + '</td><td>' + (l.handled ? 'Yes' : 'No') + '</td></tr>';
      }));
    } else if (moduleId === 'reviews') {
      main = adminHead('Reviews Management', true) + statChips([['demo reviews', reviews().length], ['average', reviews().length ? (reviews().reduce(function (a, r) { return a + (+r.rating || 0); }, 0) / reviews().length).toFixed(1) + ' ★' : '—'], ['pending', (s.myReviews || []).length]]) + reviews().slice().reverse().map(function (rv) {
        return '<article class="card"><div class="p-body"><div class="stars" aria-hidden="true">' + stars(rv.rating) + '</div><p>“' + esc(rv.text) + '”</p>' +
          '<small>' + esc(rv.name) + ' · ' + esc((productOf(rv.productId) || {}).name || rv.productId || '') + ' · ' + esc(rv.date || '') + ' · <span class="badge badge-status">' + esc(rv.status || 'Published') + '</span> · Demo review</small></div></article>';
      }).join('') +
      '<h3>Pending visitor reviews</h3>' + ((s.myReviews || []).length ? s.myReviews.map(function (rv, i) {
        return '<article class="card"><div class="p-body"><div class="stars" aria-hidden="true">' + stars(rv.rating) + '</div><p>“' + esc(rv.text) + '”</p><small>' + esc(rv.name) + ' · ' + esc((productOf(rv.productId) || {}).name || '') + ' · Pending</small>' +
          '<div class="card-actions"><button type="button" class="btn btn-dark btn-sm" data-act="adm-rev-approve" data-i="' + i + '">Approve (demo)</button><button type="button" class="btn btn-ghost btn-sm danger" data-act="adm-rev-reject" data-i="' + i + '">Reject</button></div></div></article>';
      }).join('') : '<p>No pending visitor reviews.</p>');
    } else if (moduleId === 'inventory' || moduleId === 'suppliers' || moduleId === 'delivery' || moduleId === 'measurements' || moduleId === 'categories' || moduleId === 'content' || moduleId === 'roles' || moduleId === 'settings') {
      if (moduleId === 'inventory') {
        main = adminHead('Inventory Management') + statChips([['pieces tracked', products().length], ['low sizes', products().reduce(function (a, p) { return a + options().sizes.filter(function (z) { return stockOf(p, z) <= 2; }).length; }, 0)], ['total units', products().reduce(function (a, p) { return a + options().sizes.reduce(function (x, z) { return x + stockOf(p, z); }, 0); }, 0)]]) + tbl(['Product', 'Category', 'S', 'M', 'L', 'XL', 'Status'], products().map(function (p) {
          var low = options().sizes.some(function (z) { return stockOf(p, z) <= 2; });
          return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.category) + '</td>' + options().sizes.map(function (z) { return '<td>' + stockOf(p, z) + '</td>'; }).join('') + '<td>' + (low ? '<span class="badge badge-sale">Low</span>' : 'OK') + '</td></tr>';
        }));
      } else if (moduleId === 'delivery') {
        var list = orders.filter(function (o) { return ['Delivery', 'Shipped', 'Packaging', 'Processing'].indexOf(o.status) !== -1; });
        main = adminHead('Delivery Management') + statChips([['awaiting delivery', list.length], ['due on these', fmt(list.reduce(function (a, o) { return a + ((+o.total || 0) - (+o.paid || 0)); }, 0))]]) + tbl(['Order', 'Customer', 'Area', 'Total', 'Due', 'Status', ''], list.map(function (o) {
          return '<tr><td>' + esc(o.id) + '</td><td>' + esc(o.name || 'Guest') + '</td><td>' + esc(o.area || '') + '</td><td>' + fmt(o.total) + '</td><td>' + fmt((+o.total || 0) - (+o.paid || 0)) + '</td><td><span class="badge badge-status">' + esc(o.status) + '</span></td>' +
            '<td><button type="button" class="btn btn-dark btn-sm" data-act="adm-deliver" data-id="' + esc(o.id) + '">Mark delivered</button></td></tr>';
        }));
      } else if (moduleId === 'measurements') {
        main = adminHead('Measurement Management') + statChips([['profiles', demoMeasurements().length], ['pending approval', demoMeasurements().filter(function (x) { return x.approved === false; }).length]]) + tbl(['ID', 'Customer', 'Profile', 'Date', 'By', 'Status'], demoMeasurements().map(function (x) {
          return '<tr><td>' + esc(x.id) + '</td><td>' + esc(demoCustomer().name) + '</td><td>' + esc(x.profile) + '</td><td>' + esc(x.date) + '</td><td>' + esc(x.by || '') + '</td><td>' + (x.approved === false ? 'Pending' : 'Approved') + '</td></tr>';
        }));
      } else if (moduleId === 'categories') {
        main = adminHead('Category Management') + statChips([['categories', shopCats().length], ['pieces', products().length]]) + tbl(['Category', 'Products'], shopCats().map(function (c) {
          return '<tr><td>' + esc(c) + '</td><td>' + products().filter(function (p) { return p.category === c; }).length + '</td></tr>';
        }));
      } else if (moduleId === 'suppliers') {
        main = adminHead('Supplier Management') + statChips([['suppliers', 3], ['fabrics sourced', fabrics().length]]) + tbl(['Supplier', 'Contact', 'Area', 'Supplies'], [
          '<tr><td>Islampur Textile House</td><td>Mr. Faruk</td><td>Islampur</td><td>Cotton, silk, finished goods</td></tr>',
          '<tr><td>Rupganj Weavers</td><td>Mrs. Amena</td><td>Narayanganj</td><td>Jamdani, lace, sequins</td></tr>',
          '<tr><td>Chawkbazar Trims</td><td>Mr. Liton</td><td>Chawkbazar</td><td>Thread, buttons, zippers</td></tr>'
        ]) + demoNote('Demo supplier list for this prototype.');
      } else if (moduleId === 'content') {
        main = adminHead('Website Content & SEO') + statChips([['blog posts', blogPosts().length], ['FAQs', faqs().length]]) + '<h3>Blog posts</h3>' + tbl(['Slug', 'Title', 'Date'], blogPosts().map(function (p) {
          return '<tr><td>' + esc(p.slug) + '</td><td>' + esc(p.title) + '</td><td>' + esc(p.date) + '</td></tr>';
        })) + '<h3>FAQs</h3><p>' + faqs().length + ' published questions (demo content).</p>';
      } else if (moduleId === 'roles') {
        main = adminHead('Role & Permission Management') + statChips([['demo roles', roles().length], ['staff roles', ADMIN_ROLES.length + 1]]) + tbl(['Role', 'Home', 'Demo access'], roles().map(function (r) {
          return '<tr><td>' + esc(r.label) + '</td><td>' + esc(r.home || '') + '</td><td>' + (ADMIN_ROLES.indexOf(r.id) !== -1 ? 'Admin modules (demo)' : r.id === 'measure-staff' ? 'Staff app' : r.id === 'customer' ? 'Customer account' : 'Public store') + '</td></tr>';
        })) + '<p class="price-note">Demo role switcher only — not real access control.</p>';
      } else {
        main = adminHead('System Settings', true) +
          '<div class="kpi-grid">' +
          '<div class="kpi card rv"><b>' + orders.length + '</b><span>Demo orders</span></div>' +
          '<div class="kpi card rv" data-d="0.07"><b>' + bookings.length + '</b><span>Demo bookings</span></div>' +
          '<div class="kpi card rv" data-d="0.14"><b>' + products().length + '</b><span>Products</span></div>' +
          '<div class="kpi card rv" data-d="0.21"><b>' + designs().length + '</b><span>Designs</span></div>' +
          '<div class="kpi card rv" data-d="0.28"><b>' + roles().length + '</b><span>Demo roles</span></div></div>' +
          '<div class="card form-card rv"><h3>Demo data in this browser</h3><p>Everything here lives only in this browser. Reset restores the seeded demo orders, bookings and settings.</p>' +
          '<div class="card-actions"><button type="button" class="btn btn-ghost danger" data-act="reset-demo">Reset demo data</button>' +
          '<a class="btn btn-gold" href="' + B('admin/') + '?module=dashboard">Open dashboard</a>' +
          '<a class="btn btn-ghost" href="' + B('') + '">Back to store</a></div></div>' +
          '<div class="card form-card rv"><h3>Store details (demo)</h3>' +
          '<div class="sum-line"><span>Outlet</span><b>Jamuna Future Park, Dhaka</b></div>' +
          '<div class="sum-line"><span>Home measurement areas</span><b>' + zones().length + ' Dhaka areas</b></div>' +
          '<div class="sum-line"><span>Free inside-Dhaka delivery from</span><b>' + fmt(options().delivery.freeAbove) + '</b></div>' +
          '<div class="sum-line"><span>Home visit fee</span><b>' + fmt(options().visitFee.home) + '</b></div>' +
          '<p class="price-note">Demo settings — the live store manages these from its own admin.</p></div>';
      }
    } else {
      main = adminHead('Admin', true) + '<p class="empty">This demo module has no records yet.</p>';
    }
    return page('admin', head('Admin (demo)', 'Demo <em class="accent">dashboard</em>') + adminShell(moduleId, main));
  }

  var POS = { cart: [], discount: 0, method: 'Cash' };
  function posTotals() {
    var sub = POS.cart.reduce(function (a, l) { var p = productOf(l.pid); return a + (p ? saleOf(p) : 0) * l.qty; }, 0);
    var disc = Math.min(sub, Math.max(0, +POS.discount || 0));
    return { subtotal: sub, discount: disc, total: sub - disc };
  }
  function posView() {
    seedDemoIfEmpty();
    if (!isAdminRole() && S().role !== 'store-manager') return page('pos', head('POS (demo)', 'Demo <em class="accent">till</em>') +
      gateCard('mood-eid', 'Festive outfits in the outlet', 'Demo role required',
        '<p>POS is shown to demo store roles. Switch <b>“View the demo as”</b> (top of the page) to Store Manager or Super Admin. This browser demo is not real access control.</p>',
        '<a class="btn btn-gold" href="' + B('') + '">Back to store</a>'));
    var t = posTotals();
    return page('pos', head('POS (demo)', 'Demo <em class="accent">till</em>') + demoNote('Demo till — sales create demo outlet orders.') +
      '<div class="pos-layout"><div class="pos-grid">' + products().filter(function (p) { return p.active !== false; }).map(function (p) {
        return '<button type="button" class="pos-item card" data-act="pos-add" data-id="' + esc(p.id) + '">' + pic(imgKeyOf(p), p.name, 'pos-img', 300, 240) + '<b>' + esc(p.name) + '</b><span>' + fmt(saleOf(p)) + '</span></button>';
      }).join('') + '</div>' +
      '<aside class="pos-cart card"><h2>Bill</h2><div data-pos-lines>' + posLinesHTML() + '</div>' +
      field('Discount (৳)', '<input class="input" type="number" min="0" value="' + (+POS.discount || 0) + '" data-in="pos-discount">') +
      '<p class="q-label">Payment</p><div class="chip-row">' + ['Cash', 'bKash', 'Nagad', 'Card'].map(function (x) {
        return '<button type="button" class="chip' + (POS.method === x ? ' is-on' : '') + '" data-act="pos-method" data-v="' + x + '">' + x + '</button>';
      }).join('') + '</div>' +
      '<div class="sum-box" data-pos-sum>' + posSumHTML(t) + '</div>' +
      '<button type="button" class="btn btn-gold btn-block" data-act="pos-checkout"' + (POS.cart.length ? '' : ' disabled') + '>Complete sale &amp; receipt</button>' +
      '<div data-pos-receipt></div></aside></div>');
  }
  function posLinesHTML() {
    if (!POS.cart.length) return '<p class="empty">Tap a product to add it.</p>';
    return POS.cart.map(function (l, i) {
      var p = productOf(l.pid); if (!p) return '';
      return '<div class="sum-line item"><span>' + esc(p.name) + '<small>' + esc(l.size) + ' × ' + l.qty + '</small></span>' +
        '<span class="qty"><button type="button" data-act="pos-qty" data-i="' + i + '" data-d="-1" aria-label="Decrease">−</button><button type="button" data-act="pos-qty" data-i="' + i + '" data-d="1" aria-label="Increase">+</button></span><b>' + fmt(saleOf(p) * l.qty) + '</b></div>';
    }).join('');
  }
  function posSumHTML(t) {
    return '<div class="sum-line"><span>Subtotal</span><b>' + fmt(t.subtotal) + '</b></div>' +
      '<div class="sum-line"><span>Discount</span><b>−' + fmt(t.discount) + '</b></div>' +
      '<div class="sum-line total"><span>Total</span><b data-pos-total>' + fmt(t.total) + '</b></div>';
  }
  function refreshPos() {
    var lines = $('[data-pos-lines]'); if (lines) { lines.innerHTML = posLinesHTML(); wire(lines); }
    var sum = $('[data-pos-sum]'); if (sum) sum.innerHTML = posSumHTML(posTotals());
    var btn = $('[data-act="pos-checkout"]'); if (btn) btn.disabled = !POS.cart.length;
    $$('[data-act="pos-method"]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-v') === POS.method); });
    var tot = $('[data-pos-total]'); if (tot) odo(tot, posTotals().total);
  }

  var STAFF = [
    { id: 'S-F1', name: 'Shirin Akter', zones: ['Gulshan', 'Banani', 'Baridhara', 'Bashundhara'], rating: 4.9 },
    { id: 'S-F2', name: 'Moushumi Roy', zones: ['Uttara', 'Bashundhara', 'Baridhara'], rating: 4.8 },
    { id: 'S-F3', name: 'Hasina Parvin', zones: ['Dhanmondi', 'Mohammadpur', 'Mirpur'], rating: 4.7 },
    { id: 'S-F4', name: 'Rokeya Khatun', zones: ['Gulshan', 'Banani', 'Mirpur', 'Dhanmondi'], rating: 4.8 }
  ];
  var STAFF_PICK = 'S-F1';
  function staffView() {
    seedDemoIfEmpty();
    var role = S().role;
    if (role !== 'measure-staff' && !isAdminRole()) {
      return page('staff', head('Staff app (demo)', 'Measurement <em class="accent">staff</em>') +
        gateCard('story-measure', 'Home measurement visit', 'Demo role required',
          '<p>Switch <b>“View the demo as”</b> (top of the page) to Female Measurement Staff to open the staff app. This browser demo is not real access control.</p>',
          '<a class="btn btn-gold" href="' + B('') + '">Back to store</a>'));
    }
    var me = STAFF.filter(function (x) { return x.id === STAFF_PICK; })[0] || STAFF[0];
    var mine = S().bookings.filter(function (b) { return b.status !== 'Completed' && b.status !== 'Cancelled'; }).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    return page('staff', head('Staff app (demo)', 'Measurement <em class="accent">staff</em>') +
      demoNote('Demo staff app — assignments come from demo bookings in this browser.') +
      '<div class="staff-head card"><div><h2>' + esc(me.name) + '</h2><p class="price-note">Verified female measurement staff · ★ ' + me.rating + ' · Areas: ' + me.zones.join(', ') + '</p></div>' +
      '<select class="input" data-ch="staff-pick" aria-label="Choose staff member">' + STAFF.map(function (x) { return '<option value="' + x.id + '"' + (me.id === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></div>' +
      '<h2 class="h-display h-3">Today &amp; upcoming assignments</h2>' +
      (mine.length ? mine.map(function (b) {
        var step = Math.min(9, Math.max(0, +b.step || 1));
        var d = b.designId ? designOf(b.designId) : null;
        return '<article class="card job-card"><div class="p-body"><div class="order-head"><b>' + esc(b.id) + '</b><span class="badge badge-status">' + esc(b.status) + '</span></div>' +
          '<p>' + esc(b.name || '') + ' · ' + maskPhone(b.phone) + ' · ' + esc(b.area || '') + ' · ' + esc(b.date) + ' · ' + esc(b.slot) + ' · ' + esc(b.category || '') + (d ? ' · ' + esc(d.name) : '') + '</p>' +
          '<ol class="steps timeline-h">' + FIELD_STEPS.map(function (s, k) {
            return '<li class="' + (k < step ? 'done' : k === step ? 'on' : '') + '"><span class="dot">' + (k < step ? '✓' : k + 1) + '</span><span class="step-name">' + esc(s) + '</span></li>';
          }).join('') + '</ol>' +
          (step < 9 ? '<button type="button" class="btn btn-gold" data-act="staff-step" data-id="' + esc(b.id) + '">Complete: ' + esc(FIELD_STEPS[step]) + '</button>' : '<p class="price-note">Visit complete.</p>') +
          (step >= 5 ? '<div class="acc"><button type="button" data-act="acc-toggle" aria-expanded="false"><span>Measurement form</span><span class="chev" aria-hidden="true">▾</span></button><div class="acc-body"><div class="acc-in">' +
            '<form data-form="staff-measure" data-id="' + esc(b.id) + '">' + Object.keys(MEASURE_GROUPS).map(function (g) {
              return '<h4>' + esc(g) + '</h4><div class="msr-form-grid">' + MEASURE_GROUPS[g].map(function (f) {
                return '<label>' + esc(f) + '<input class="input" type="number" step="0.1" min="5" max="80" name="' + esc(g + '.' + f) + '" value="' + MEASURE_DEFAULTS[g + '.' + f] + '"></label>';
              }).join('') + '</div>';
            }).join('') +
            field('Fit preference', '<select class="input" name="fit"><option>Regular Fit</option><option>Slim Fit</option><option>Loose Fit</option></select>') +
            field('Notes', '<input class="input" name="notes" maxlength="120" placeholder="Keep side slits modest">') +
            honeypot() + '<button type="submit" class="btn btn-dark">Submit measurement</button></form></div></div></div>' : '') +
          '</div></article>';
      }).join('') : '<p class="empty">No open assignments.</p>') +
      '<p><a href="' + B('') + '">← Back to store</a></p>' +
      '<button type="button" class="btn btn-ghost danger" data-act="reset-demo">Reset demo data</button>');
  }

  /* ================= wiring ================= */
  var CUR = { route: '', params: {} };
  function rerender(keepScroll) {
    document.body.classList.remove('sheet-open');
    document.documentElement.classList.remove('sheet-open');
    var y = keepScroll ? W.scrollY : 0;
    var main = $('main.page');
    var fn = (W.VIEWS || {})[CUR.route];
    if (!main || !fn) { if (W.renderApp) W.renderApp(); return; }
    var tmp = document.createElement('div');
    tmp.innerHTML = fn(CUR.params);
    var fresh = tmp.firstElementChild;
    if (!fresh) return;
    main.replaceWith(fresh);
    var after = (W.AFTER || {})[CUR.route];
    if (after) { try { after(CUR.params); } catch (e) { if (W.console) console.error(e); } }
    if (W.ANIM) W.ANIM.init(document.getElementById('app'));
    counts();
    if (keepScroll) W.scrollTo(0, y); else W.scrollTo(0, 0);
  }
  function revealFallback() {
    setTimeout(function () { $$('.rv').forEach(function (e) { e.classList.add('in'); }); }, 1400);
  }
  function paintDynamics(root) {
    root = root || document;
    $$('.swatch[data-hex], .p-dot[data-hex], .sw-dot[data-hex]', root).forEach(function (b) {
      var hex = b.getAttribute('data-hex');
      if (/^#[0-9a-f]{6}$/i.test(hex || '')) b.style.background = hex;
    });
    $$('.progress-fill[data-w]', root).forEach(function (f) { f.style.width = Math.min(100, Math.max(0, +f.getAttribute('data-w') || 0)) + '%'; });
    $$('.bar[data-h]', root).forEach(function (b) { b.style.height = Math.min(100, Math.max(4, +b.getAttribute('data-h') || 4)) + '%'; });
    $$('.jp-bar i[data-w]', root).forEach(function (b) { b.style.width = Math.min(100, Math.max(0, +b.getAttribute('data-w') || 0)) + '%'; });
    $$('.hotspot[data-x]', root).forEach(function (h) { h.style.left = (+h.getAttribute('data-x') || 50) + '%'; h.style.top = (+h.getAttribute('data-y') || 50) + '%'; });
    $$('img[data-imgkey]', root).forEach(function (img) {
      if (img.getAttribute('data-fb')) return;
      img.setAttribute('data-fb', '1');
      img.addEventListener('error', function () {
        var picEl = img.closest('picture');
        if (picEl) $$('source', picEl).forEach(function (s) { s.remove(); });
        if (img.getAttribute('data-imgkey') !== 'three-piece') { img.setAttribute('data-imgkey', 'three-piece'); img.src = B('assets/img/prod-noor.jpg'); }
      });
    });
  }
  var ACTIONS = {
    'wish': function (el) { toggleWish(el.getAttribute('data-id'), el); if (CUR.route === 'account') rerender(true); },
    'review-helpful': function (el) {
      var k = el.getAttribute('data-k'); if (!k) return;
      var s = S(); s.helpfulReviews = s.helpfulReviews || {}; s.helpfulVoted = s.helpfulVoted || {};
      if (s.helpfulVoted[k]) { s.helpfulVoted[k] = false; s.helpfulReviews[k] = Math.max(0, (s.helpfulReviews[k] || 1) - 1); }
      else { s.helpfulVoted[k] = true; s.helpfulReviews[k] = (s.helpfulReviews[k] || 0) + 1; }
      persist();
      el.classList.remove('popped'); void el.offsetWidth; el.classList.add('popped');
      el.classList.toggle('is-on', !!s.helpfulVoted[k]);
      el.setAttribute('aria-pressed', s.helpfulVoted[k] ? 'true' : 'false');
      el.textContent = 'Helpful' + (s.helpfulReviews[k] ? ' · ' + s.helpfulReviews[k] : '');
      toast(s.helpfulVoted[k] ? 'Thanks for your feedback' : 'Feedback removed');
    },
    'quick': function (el) { var p = productOf(el.getAttribute('data-id')); if (p) openModal(quickHTML(p)); },
    'add': function (el) { var p = productOf(el.getAttribute('data-id')); if (p) openModal(quickHTML(p)); },
    'modal-close': function () { closeModal(); },
    'q-color': function (el) {
      Q.color = el.getAttribute('data-v');
      $$('[data-act="q-color"]').forEach(function (b) { b.classList.toggle('is-on', b === el); });
      var n = $('[data-q-color-name]'); if (n) n.textContent = Q.color;
      var p = productOf(Q.pid), media = $('[data-q-media]');
      if (p && media) { media.innerHTML = pic(colorImgKey(p, Q.color), p.name, 'quick-img'); paintDynamics(media); }
    },
    'q-size': function (el) {
      Q.size = el.getAttribute('data-v');
      $$('[data-act="q-size"]').forEach(function (b) { b.classList.toggle('is-on', b === el); });
      var e = $('[data-err="qsize"]'); if (e) e.textContent = '';
    },
    'q-add': function (el) {
      if (!Q.size) { var e = $('[data-err="qsize"]'); if (e) e.textContent = 'Please choose a size first.'; toast('Please choose a size first'); return; }
      addToBag(Q.pid, Q.size, Q.color, 1, el); closeModal();
    },
    'size-guide': function () { openModal(sizeGuideHTML()); },
    'size-reco': function (el) { var p = productOf(el.getAttribute('data-id')); if (p) openModal(sizeRecoHTML(p)); },
    'p-color': function (el) {
      PS.color = el.getAttribute('data-v');
      $$('[data-act="p-color"]').forEach(function (b) { b.classList.toggle('is-on', b === el); });
      var n = $('[data-p-color-name]'); if (n) n.textContent = PS.color;
      var p = productOf(PS.pid);
      if (p) {
        PS.view = 'front';
        gallerySet(colorImgKey(p, PS.color), 'Front');
        var thumbs = $('[data-gallery-thumbs]');
        if (thumbs) { thumbs.innerHTML = galleryThumbsHTML(p); wire(thumbs); }
      }
      updateStickyHint();
    },
    'p-size': function (el) {
      PS.size = el.getAttribute('data-v');
      $$('[data-act="p-size"]').forEach(function (b) { b.classList.toggle('is-on', b === el); });
      var e = $('[data-err="psize"]'); if (e) e.textContent = '';
      var row = $('[data-size-row]'); if (row) row.classList.remove('needs-size');
      updateStickyHint();
    },
    'p-qty': function (el) {
      PS.qty = Math.max(1, Math.min(10, PS.qty + (+el.getAttribute('data-d') || 0)));
      var n = $('[data-p-qty]'); if (n) n.textContent = PS.qty;
    },
    'p-add': function (el) {
      if (!PS.size) {
        var e = $('[data-err="psize"]'); if (e) { e.textContent = 'Please choose a size first.'; e.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        var row = $('[data-size-row]');
        if (row) { row.classList.remove('needs-size'); void row.offsetWidth; row.classList.add('needs-size'); }
        toast('Please choose a size first'); return;
      }
      if (addToBag(PS.pid, PS.size, PS.color, PS.qty, el)) morphCheck(el);
    },
    'p-buy': function (el) {
      if (!PS.size) { ACTIONS['p-add'](el); return; }
      if (addToBag(PS.pid, PS.size, PS.color, PS.qty, el)) nav(B('checkout/'));
    },
    'gal-view': function (el) {
      PS.view = el.getAttribute('data-v');
      $$('[data-act="gal-view"]').forEach(function (b) { b.classList.toggle('is-on', b === el); });
      gallerySet(el.getAttribute('data-key'), el.getAttribute('data-v'));
    },
    'zoom': function () {
      var p = productOf(PS.pid); if (!p) return;
      var views = productViewsFor(p), cur = views.filter(function (v) { return v[0] === PS.view; })[0] || views[0];
      openModal('<div class="modal-pad"><button type="button" class="icon-btn modal-x" data-act="modal-close" aria-label="Close">✕</button><h2 class="h-display h-3">' + esc(p.name) + ' — ' + esc(cur[2]) + '</h2>' + pic(cur[1], p.name + ' ' + cur[2], 'zoom-img', 1200, 1400, true) + '</div>');
    },
    'bundle-add': function (el) {
      var p = productOf(el.getAttribute('data-id')); if (!p) return;
      if (!PS.size) { var e = $('[data-err="psize"]'); if (e) e.textContent = 'Choose a size for this piece first.'; toast('Choose a size first'); return; }
      var o = options(), ids = (o.bundles || {})[p.id] || [];
      if (!ids.length) ids = products().filter(function (x) { return x.id !== p.id && x.category === 'Accessories'; }).slice(0, 2).map(function (x) { return x.id; });
      addToBag(p.id, PS.size, PS.color, 1, el);
      ids.forEach(function (id) { var x = productOf(id); if (x) addToBag(id, 'M', defaultColorOf(x), 1, el); });
      var bSave = (W.DolaCore && W.DolaCore.bundleSaveFor) ? W.DolaCore.bundleSaveFor([p.id].concat(ids)) : 0;
      toast('Bundle added to bag', bSave ? 'The −5% bundle saving applies in your bag total.' : 'Review sizes in your bag before checkout.');
    },
    'shop-cat': function (el) { SHOP.cat = el.getAttribute('data-v'); refreshShop(); },
    'shop-type': function (el) { SHOP.type = el.getAttribute('data-v'); refreshShop(); },
    'shop-color': function (el) { var v = el.getAttribute('data-v'); SHOP.color = SHOP.color === v ? '' : v; refreshShop(); },
    'shop-size': function (el) { var v = el.getAttribute('data-v'); SHOP.size = SHOP.size === v ? '' : v; refreshShop(); },
    'shop-clear': function () {
      SHOP = { q: '', cat: 'All', type: 'all', sort: 'featured', size: '', color: '', max: 15000 };
      var q = document.querySelector('[data-in="shop-q"]'); if (q) q.value = '';
      var mx = document.querySelector('[data-in="shop-max"]'); if (mx) mx.value = '15000';
      var so = document.querySelector('[data-ch="shop-sort"]'); if (so) so.value = 'featured';
      var lab = mx && mx.closest('.field') && mx.closest('.field').querySelector('label');
      if (lab) lab.textContent = 'Max price: ' + fmt(15000);
      refreshShop();
    },
    'filters-open': function () { openFilters(); },
    'filters-close': function () { closeFilters(); },
    'd-cat': function (el) { DF.cat = el.getAttribute('data-v'); refreshDesigns(); },
    'd-clear': function () { DF = { cat: 'All', style: 'All', occasion: 'All', fabric: 'All' }; rerender(true); },
    'design-open': function (el) { var d = designOf(el.getAttribute('data-id')); if (d) openModal(designModalHTML(d)); },
    'fquiz': function (el) {
      FQ[el.getAttribute('data-k')] = el.getAttribute('data-v');
      rerender(true);
    },
    'bk-cat': function (el) {
      BK.category = el.getAttribute('data-v');
      var d = BK.designId ? designOf(BK.designId) : null;
      if (d && d.category !== BK.category) BK.designId = '';
      if (BK.designSource === 'gallery' && !BK.designId) {
        var first = designs().filter(function (x) { return x.category === BK.category; })[0] || designs()[0];
        if (first) { BK.designId = first.id; BK.fabric = first.fabric || BK.fabric; if (first.color) BK.color = first.color; }
      }
      refreshBook();
    },
    'bk-set': function (el) {
      var k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
      BK[k] = v;
      if (k === 'designSource' && v === 'gallery' && !BK.designId) {
        var first = designs().filter(function (x) { return x.category === BK.category; })[0] || designs()[0];
        if (first) { BK.designId = first.id; BK.fabric = first.fabric || BK.fabric; }
      }
      if (k === 'slot') { var e = $('[data-err="slot"]'); if (e) e.textContent = ''; $$('[data-act="bk-set"][data-k="slot"]').forEach(function (b) { b.classList.toggle('is-on', b === el); }); saveBook(); refreshBookSummary(); return; }
      refreshBook();
    },
    'bk-color': function (el) {
      BK.color = el.getAttribute('data-v');
      $$('[data-act="bk-color"]').forEach(function (b) { b.classList.toggle('is-on', b === el); });
      var n = $('[data-bk-color-name]'); if (n) n.textContent = BK.color;
      saveBook(); refreshBookSummary();
    },
    'bk-design': function (el) {
      var d = designOf(el.getAttribute('data-id')); if (!d) return;
      BK.designId = d.id; BK.category = d.category; BK.fabric = d.fabric; if (d.color) BK.color = d.color;
      refreshBook();
    },
    'bk-studio': function (el) { BK.studio[el.getAttribute('data-k')] = el.getAttribute('data-v'); refreshBook(); },
    'bk-express': function (el) { BK.express = el.getAttribute('data-v') === 'on'; refreshBook(); },
    'bk-mode': function (el) { BK.mode = el.getAttribute('data-v'); refreshBook(); },
    'bk-hot': function (el) {
      var s = MEASURE_STEPS[+el.getAttribute('data-i') || 0];
      var out = $('[data-fit-out]');
      if (out && s) out.innerHTML = '<b>' + esc(s[0]) + '</b> — ' + esc(s[2]) + ' <span class="price-note">Standard: ' + MEASURE_DEFAULTS[s[1]] + '″</span>';
      $$('[data-act="bk-hot"]').forEach(function (b) { b.classList.toggle('is-on', b === el); });
    },
    'bk-next': function () {
      var errs = validateBookStep();
      if (Object.keys(errs).length) { showBookErrs(errs); return; }
      BK.step = Math.min(7, BK.step + 1); refreshBook();
    },
    'bk-back': function () { BK.step = Math.max(1, BK.step - 1); refreshBook(); },
    'bk-confirm': function (el) {
      if (el.disabled) return;
      el.disabled = true;
      setTimeout(function () { el.disabled = false; }, 1500);
      completeBooking();
    },
    'bk-new': function () { BK = freshBook(); saveBook(); rerender(false); },
    'bag-qty': function (el) {
      var s = S(), i = +el.getAttribute('data-i'), l = s.bag[i]; if (!l) return;
      var cap = 10, p = productOf(linePid(l));
      if (p && p.stock && l.size && p.stock[l.size] != null) cap = Math.min(10, Math.max(1, p.stock[l.size]));
      var want = (+l.qty || 1) + (+el.getAttribute('data-d') || 0);
      l.qty = Math.max(1, Math.min(cap, want));
      if (want > cap) toast('Only ' + cap + ' in stock', 'Quantity capped at available stock (demo).');
      persist(); counts(); rerender(true);
    },
    'bag-remove': function (el) {
      var item = el.closest('.bag-line');
      var doRemove = function () { var s = S(); s.bag.splice(+el.getAttribute('data-i'), 1); persist(); counts(); toast('Removed from bag'); rerender(true); };
      if (item && !(W.ANIM && W.ANIM.reduced)) { item.classList.add('removing'); setTimeout(doRemove, 360); } else doRemove();
    },
    'bag-wish': function (el) {
      var s = S(), i = +el.getAttribute('data-i'), l = s.bag[i];
      if (!l) return;
      var pid = linePid(l);
      if (pid && s.wishlist.map(String).indexOf(String(pid)) === -1) s.wishlist.push(pid);
      s.bag.splice(i, 1);
      persist(); counts(); toast('Saved to wishlist', 'Find it under Account → Wishlist.');
      rerender(true);
    },
    'bag-area': function (el) {
      BAG_AREA = el.getAttribute('data-v');
      S().checkoutArea = BAG_AREA; persist(); rerender(true);
    },
    'track-own': function (el) {
      var o = S().orders.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (o) { TRACK.result = o; TRACK.err = ''; rerender(true); }
    },
    'acc-toggle': function (el) {
      var acc = el.closest('.acc'); if (!acc) return;
      var open = acc.classList.toggle('open');
      el.setAttribute('aria-expanded', open ? 'true' : 'false');
    },
    'be-customer': function () {
      S().role = 'customer'; persist();
      var sel = document.getElementById('roleSelect'); if (sel) sel.value = 'customer';
      toast('Viewing as demo customer', 'Sample account data is shown.');
      rerender(false);
    },
    'msr-toggle': function (el) {
      var box = document.getElementById('msr-' + el.getAttribute('data-id'));
      if (box) { box.hidden = !box.hidden; el.textContent = box.hidden ? 'Show values' : 'Hide values'; }
    },
    'msr-delete': function (el) {
      var s = S();
      s.measurements = demoMeasurements().filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      persist(); toast('Measurement deleted (demo)'); rerender(true);
    },
    'addr-default': function (el) {
      var s = S(); s.addresses = demoAddresses().map(function (a) { a.isDefault = a.id === el.getAttribute('data-id'); return a; });
      persist(); toast('Default address updated (demo)'); rerender(true);
    },
    'addr-delete': function (el) {
      var s = S(); s.addresses = demoAddresses().filter(function (a) { return a.id !== el.getAttribute('data-id'); });
      persist(); toast('Address deleted (demo)'); rerender(true);
    },
    'appt-cancel': function (el) {
      var b = S().bookings.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (b) { b.status = 'Cancelled'; persist(); toast('Appointment cancelled (demo)'); rerender(true); }
    },
    'appt-reschedule': function (el) {
      var b = S().bookings.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (b) { b.date = addDaysISO(1, b.date); persist(); toast('Moved to ' + b.date + ' (demo)', 'Reschedule is free up to 3 hours before your slot.'); rerender(true); }
    },
    'mg-fit': function (el) { MG.fit = el.getAttribute('data-v'); rerender(true); },
    'mg-goto': function (el) { MG.step = +el.getAttribute('data-v'); rerender(true); },
    'mg-next': function () {
      if (MG.step >= 1 && MG.step <= MEASURE_STEPS.length) {
        var s = MEASURE_STEPS[MG.step - 1], v = +(MG.values[s[1]]);
        if (!v || v < 5 || v > 80) {
          var e = $('[data-err="mg"]'); if (e) e.textContent = 'Enter a value between 5 and 80 inches.';
          toast('Enter a value between 5 and 80 inches'); return;
        }
      }
      MG.step = Math.min(MEASURE_STEPS.length + 1, MG.step + 1); rerender(true);
    },
    'mg-back': function () { MG.step = Math.max(0, MG.step - 1); rerender(true); },
    'mg-save': function () {
      var s = S();
      if (isCustomer()) {
        s.measurements = demoMeasurements();
        s.measurements.unshift({ id: 'DL-MSR-' + nextSeq(), profile: MG.fit || 'Regular Fit', fit: MG.fit || 'Regular Fit', date: todayISO(), by: 'Self (guided)', approved: true, values: Object.assign({}, MEASURE_DEFAULTS, MG.values) });
        persist(); toast('Measurement saved (demo)'); nav(B('account/measurements/'));
      } else {
        bookInit({});
        BK.mode = 'self'; BK.measures = Object.assign({}, MG.values); BK.fitPref = MG.fit || BK.fitPref; BK.step = 5;
        saveBook(); toast('Measurements added to your booking (demo)'); nav(B('book/'));
      }
    },
    'gift-amount': function (el) { GC.amount = +el.getAttribute('data-v'); rerender(true); },
    'copy-code': function (el) {
      var code = el.getAttribute('data-v');
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(function () { toast('Code copied', code); }, function () { toast(code); });
      else toast(code);
    },
    'reset-demo': function () {
      openModal('<div class="modal-pad center"><h2 class="h-display h-3">Reset demo data?</h2><p>This restores demo orders, bookings, bag and settings in this browser.</p><div class="card-actions center"><button type="button" class="btn btn-dark" data-act="reset-confirm">Reset demo</button><button type="button" class="btn btn-ghost" data-act="modal-close">Cancel</button></div></div>');
    },
    'reset-confirm': function () {
      closeModal();
      if (W.resetDemo) { try { W.resetDemo(); } catch (e) { /* local reset below */ } }
      var s = S(), role = s.role;
      s.bag = []; s.wishlist = []; s.orders = []; s.bookings = []; s.payments = []; s.coupon = ''; s.giftCards = []; s.myGiftCodes = [];
      s.myReviews = []; s.leads = []; s.measurements = []; s.addresses = []; s.bookDraft = null; s.lastOrder = null;
      s.loyaltyPoints = isCustomer() ? 120 : 0; s._viewsSeeded = false; s.role = role;
      BK = null; MG = null; TRACK = { result: null, err: '' }; POS = { cart: [], discount: 0, method: 'Cash' };
      try { localStorage.removeItem((W.DolaCore && W.DolaCore.LS_KEY) || 'dola4-state-v1'); } catch (e) { /* ignore */ }
      persist(); counts();
      toast('Demo data reset');
      if (W.renderApp) W.renderApp(); else rerender(false);
    },
    'adm-order-confirm': function (el) {
      var o = S().orders.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (o) { o.status = o.type === 'custom' ? 'Confirmed' : 'Pending'; persist(); toast(o.id + ' confirmed (demo)'); rerender(true); }
    },
    'adm-order-advance': function (el) {
      var o = S().orders.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (!o) return;
      if (o.status === 'Awaiting confirmation call') { ACTIONS['adm-order-confirm'](el); return; }
      var st = trackStage(o);
      if (st.i < st.flow.length - 1) { o.status = st.flow[st.i + 1]; if (/delivered/i.test(o.status)) o.paid = o.total; persist(); toast(o.id + ' → ' + o.status); rerender(true); }
    },
    'adm-order-refund': function (el) {
      var o = S().orders.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (o) { o.refunded = o.paid; o.paid = 0; persist(); toast('Refund recorded (demo)', o.id); rerender(true); }
    },
    'adm-deliver': function (el) {
      var o = S().orders.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (o) { o.status = 'Delivered'; o.paid = o.total; persist(); toast(o.id + ' delivered (demo)'); rerender(true); }
    },
    'adm-prod-toggle': function (el) {
      var p = productOf(el.getAttribute('data-id')); if (p) { p.active = p.active === false; saveOverride('products', p.id, { active: p.active }); persist(); rerender(true); }
    },
    'adm-design-toggle': function (el) {
      var d = designOf(el.getAttribute('data-id')); if (d) { d.active = d.active === false; saveOverride('designs', d.id, { active: d.active }); persist(); rerender(true); }
    },
    'adm-coupon-toggle': function (el) {
      var c = coupons().filter(function (x) { return x.code === el.getAttribute('data-id'); })[0];
      if (c) { c.active = c.active === false; saveOverride('coupons', c.code, { active: c.active }); persist(); toast('Coupon ' + c.code + (c.active ? ' activated' : ' deactivated') + ' (demo)'); rerender(true); }
    },
    'adm-rev-approve': function (el) {
      var s = S(), rv = (s.myReviews || [])[+el.getAttribute('data-i')];
      if (rv) { rv.status = 'Published'; persist(); toast('Review approved (demo)'); rerender(true); }
    },
    'adm-rev-reject': function (el) {
      var s = S(); (s.myReviews || []).splice(+el.getAttribute('data-i'), 1);
      persist(); toast('Review rejected (demo)'); rerender(true);
    },
    'pos-add': function (el) {
      var p = productOf(el.getAttribute('data-id')); if (!p) return;
      var found = POS.cart.filter(function (l) { return l.pid === p.id && l.size === 'M'; })[0];
      if (found) found.qty = Math.min(10, found.qty + 1); else POS.cart.push({ pid: p.id, size: 'M', qty: 1 });
      refreshPos();
    },
    'pos-qty': function (el) {
      var l = POS.cart[+el.getAttribute('data-i')]; if (!l) return;
      l.qty += +el.getAttribute('data-d') || 0;
      if (l.qty <= 0) POS.cart.splice(+el.getAttribute('data-i'), 1);
      if (l.qty > 10) l.qty = 10;
      refreshPos();
    },
    'pos-method': function (el) { POS.method = el.getAttribute('data-v'); refreshPos(); },
    'pos-checkout': function (el) {
      if (!POS.cart.length || el.disabled) return;
      el.disabled = true;
      var t = posTotals(), s = S();
      var oid = 'DL-ORD-' + nextSeq();
      var order = {
        id: oid, customerId: 'WALK-IN', name: 'Outlet customer (demo)', phone: '', type: 'ready', channel: 'Outlet',
        items: POS.cart.map(function (l) { var p = productOf(l.pid); return { name: p.name, productId: p.id, category: p.category, size: l.size, color: '', qty: l.qty, price: saleOf(p) }; }),
        subtotal: t.subtotal, discount: +POS.discount || 0, deliveryFee: 0, visitFee: 0, total: t.total, paid: t.total, refunded: 0,
        method: POS.method === 'Cash' ? 'Cash on Delivery' : POS.method, status: 'Delivered', date: todayISO(), area: 'Outlet', history: []
      };
      s.orders.push(order);
      s.payments = s.payments || []; s.payments.push({ id: 'PAY-' + oid.slice(-4), orderId: oid, customerId: 'WALK-IN', amount: t.total, method: order.method, date: todayISO(), kind: 'Payment' });
      order.items.forEach(function (it) { var p = productOf(it.productId); if (p && p.stock && p.stock[it.size] != null) p.stock[it.size] = Math.max(0, p.stock[it.size] - it.qty); });
      persist(); counts();
      var receipt = '<div class="receipt"><h3>Dola Fashion — Demo receipt</h3><p>' + esc(oid) + ' · ' + esc(todayISO()) + ' · Outlet (demo)</p>' +
        order.items.map(function (it) { return '<div class="sum-line"><span>' + esc(it.name) + ' × ' + it.qty + '</span><b>' + fmt(it.price * it.qty) + '</b></div>'; }).join('') +
        '<div class="sum-line total"><span>Total (' + esc(POS.method) + ')</span><b>' + fmt(t.total) + '</b></div>' +
        '<p class="price-note">Demo receipt — no real sale was made.</p><button type="button" class="btn btn-ghost btn-sm" data-act="print-receipt">Print receipt</button></div>';
      POS.cart = []; POS.discount = 0;
      var out = $('[data-pos-receipt]'); if (out) { out.innerHTML = receipt; wire(out); }
      refreshPos();
      toast('Sale complete (demo)', oid + ' · ' + fmt(t.total));
    },
    'print-receipt': function () { W.print(); },
    'staff-step': function (el) {
      var b = S().bookings.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (!b) return;
      b.step = Math.min(9, (+b.step || 1) + 1);
      b.status = b.step >= 9 ? 'Completed' : b.step >= 5 ? 'In Progress' : 'Assigned';
      persist(); toast('Step complete: ' + FIELD_STEPS[b.step - 1]); rerender(true);
    }
  };
  function refreshBookSummary() {
    var side = $('.wizard-side .book-sum');
    if (side) { var tmp = document.createElement('div'); tmp.innerHTML = bookSummaryHTML(); side.replaceWith(tmp.firstElementChild); }
    var tot = $('[data-book-total]'); if (tot) odo(tot, bookingTotals(BK).total);
  }
  var INPUTS = {
    'shop-q': function (el) {
      SHOP.q = el.value.slice(0, 60);
      clearTimeout(SHOP._qt); SHOP._qt = setTimeout(function () { refreshShop(true); }, 140);
    },
    'shop-max': function (el) {
      SHOP.max = +el.value || 15000;
      var lab = el.closest('.field') && el.closest('.field').querySelector('label');
      if (lab) lab.textContent = 'Max price: ' + fmt(SHOP.max);
      refreshShop();
    },
    'bk-note': function (el) { BK.designNote = el.value; saveBook(); },
    'bk-notes': function (el) { BK.notes = el.value; saveBook(); },
    'bk-monogram': function (el) { BK.studio.monogram = el.value.slice(0, 12); saveBook(); refreshBookSummary(); },
    'bk-measure': function (el) { BK.measures[el.getAttribute('data-k')] = el.value; saveBook(); },
    'bk-gname': function (el) { BK.groupNames = BK.groupNames || ['']; BK.groupNames[+el.getAttribute('data-i')] = el.value; saveBook(); },
    'mg-value': function (el) {
      MG.values[el.getAttribute('data-k')] = el.value;
      var conf = fitConfidence(MG.values, MG.fit);
      var bar = $('[data-conf-bar]'); if (bar) bar.style.width = conf + '%';
      var num = $('[data-conf-num]'); if (num) num.textContent = conf + '%';
    },
    'pos-discount': function (el) { POS.discount = Math.max(0, +el.value || 0); refreshPos(); },
    'admin-filter': function (el) {
      var q = el.value.toLowerCase();
      $$('.admin-main table tbody tr').forEach(function (tr) { tr.hidden = q && tr.textContent.toLowerCase().indexOf(q) === -1; });
    }
  };
  var CHANGES = {
    'pay-method': function (el) {
      $$('.pay-opt').forEach(function (o) { o.classList.toggle('is-on', o.contains(el) && el.checked); });
    },
    'district': function (el) {
      var area = ['Savar', 'Keraniganj', 'Outside Dhaka'].indexOf(String(el.value).trim()) !== -1 ? 'outside' : 'inside';
      if (area !== BAG_AREA) { BAG_AREA = area; S().checkoutArea = area; persist(); rerender(true); }
    },
    'shop-sort': function (el) { SHOP.sort = el.value; refreshShop(); },
    'd-style': function (el) { DF.style = el.value; refreshDesigns(); },
    'd-occasion': function (el) { DF.occasion = el.value; refreshDesigns(); },
    'd-fabric': function (el) { DF.fabric = el.value; refreshDesigns(); },
    'est-area': function (el) {
      PS.area = el.value;
      var p = productOf(PS.pid); if (!p) return;
      var est = deliveryEstimate(PS.area, deliveryLabel(p, PS.size).made);
      var out = $('[data-est-out]'); if (out) out.textContent = est.text;
    },
    'bk-upload': function (el) {
      var f = el.files && el.files[0];
      var err = $('[data-err="upload"]');
      if (!f) return;
      var okTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (okTypes.indexOf(f.type) === -1) { if (err) err.textContent = 'Only JPG, PNG or WebP images are accepted.'; el.value = ''; return; }
      if (f.size > 8 * 1024 * 1024) { if (err) err.textContent = 'Image must be 8 MB or smaller.'; el.value = ''; return; }
      BK.uploadName = f.name; saveBook(); refreshBook();
    },
    'bk-area': function (el) { BK.area = el.value; saveBook(); },
    'bk-group': function (el) { BK.groupCount = +el.value || 1; saveBook(); refreshBook(); },
    'bk-date': function (el) {
      BK.date = el.value; BK.slot = ''; saveBook(); refreshBook();
    },
    'bk-toggle': function (el) { BK[el.getAttribute('data-k')] = el.checked; saveBook(); },
    'bk-agree': function (el) { BK.agree = el.checked; saveBook(); var e = $('[data-err="agree"]'); if (e && el.checked) e.textContent = ''; },
    'bag-size': function (el) {
      var l = S().bag[+el.getAttribute('data-i')]; if (l) { l.size = el.value; persist(); counts(); rerender(true); }
    },
    'giftwrap': function (el) { S().giftWrap = el.checked; persist(); rerender(true); },
    'loyalty': function (el) { S().useLoyalty = el.checked; persist(); rerender(true); },
    'setting': function (el) {
      S().settings[el.getAttribute('data-k')] = el.checked; persist();
      var main = $('main.page');
      if (main) { main.classList.toggle('rm', !!S().settings.reducedMotion); main.classList.toggle('low-data', !!S().settings.lowData); }
      document.body.classList.toggle('low-data', !!S().settings.lowData);
      toast('Setting saved (demo)');
    },
    'adm-prod-price': function (el) {
      var p = productOf(el.getAttribute('data-id'));
      var v = Math.max(1, Math.round(+el.value || 0));
      if (p && v) { p.price = v; p.salePrice = Math.round(v * (1 - (p.discount || 0) / 100)); saveOverride('products', p.id, { price: v }); persist(); toast(p.name + ' price updated (demo)'); rerender(true); }
    },
    'adm-assign': function (el) {
      var b = S().bookings.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (b) { b.staffName = el.value; persist(); toast('Assigned to ' + el.value + ' (demo)'); }
    },
    'staff-pick': function (el) { STAFF_PICK = el.value; rerender(true); }
  };
  var FORMS = {
    'review': function (form) {
      var v = formVals(form); if (isBot(v)) { toast('Thank you'); return; }
      var errs = {};
      if (!String(v.name || '').trim()) errs.name = 'Please enter your name.';
      if (!v.rating) errs.rating = 'Please choose a rating.';
      if (String(v.text || '').trim().length < 4) errs.text = 'Please write a few words.';
      if (!setErr(form, errs)) return;
      var s = S(); s.myReviews = s.myReviews || [];
      s.myReviews.push({ productId: form.getAttribute('data-id'), name: String(v.name).trim().slice(0, 60), rating: +v.rating, text: String(v.text).trim().slice(0, 600), date: todayISO(), status: 'Pending' });
      persist(); toast('Review submitted (demo)', 'It will appear after moderation.');
      rerender(true);
    },
    'qa-ask': function (form) {
      var v = formVals(form); if (isBot(v)) { toast('Thank you'); return; }
      var errs = {};
      if (!String(v.name || '').trim()) errs.name = 'Please enter your name.';
      if (String(v.question || '').trim().length < 5) errs.question = 'Please write your question.';
      if (!setErr(form, errs)) return;
      toast('Question sent (demo)', 'Our team answers before publishing.');
      form.reset();
    },
    'size-reco': function (form) {
      var v = formVals(form); if (isBot(v)) return;
      var errs = {};
      if (!(+v.height >= 120 && +v.height <= 210)) errs.height = 'Enter height in cm (120–210).';
      if (!(+v.weight >= 30 && +v.weight <= 180)) errs.weight = 'Enter weight in kg (30–180).';
      if (!setErr(form, errs)) return;
      var r = recommendSize(v.height, v.weight, v.usual);
      var out = document.getElementById('reco-out');
      if (out && r) out.innerHTML = '<p class="note-box">Recommended size: <b>' + esc(r.size) + '</b> (BMI ' + r.bmi + ', demo guidance). Between sizes? Custom Fit is tailored to you.</p>';
    },
    'mg-reco': function (form) {
      var v = formVals(form); if (isBot(v)) return;
      var errs = {};
      if (!(+v.height >= 120 && +v.height <= 210)) errs.height = 'Enter height in cm (120–210).';
      if (!(+v.weight >= 30 && +v.weight <= 180)) errs.weight = 'Enter weight in kg (30–180).';
      if (!setErr(form, errs)) return;
      MG.reco = recommendSize(v.height, v.weight, v.usual);
      rerender(true);
    },
    'bk-details': function (form) {
      var v = formVals(form); if (isBot(v)) { toast('Thank you'); return; }
      ['name', 'phone', 'email', 'address', 'landmark'].forEach(function (k) { if (v[k] != null) BK[k] = v[k]; });
      if (v.area) BK.area = v.area;
      BK.groupNames = BK.groupNames || ['']; BK.groupNames[0] = BK.name;
      var errs = {};
      if (!String(BK.name || '').trim()) errs.name = 'Please enter your full name.';
      if (!validBDPhone(BK.phone)) errs.phone = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX).';
      if (!validEmail(BK.email)) errs.email = 'Enter a valid email address.';
      if (BK.mode !== 'outlet') {
        if (BK.mode === 'home' && zones().indexOf(BK.area) === -1) errs.area = 'Home visits cover 8 areas. Please choose Outlet Measurement for ' + BK.area + '.';
        if (!String(BK.address || '').trim()) errs.address = 'Please enter your home address.';
      }
      if (BK.mode === 'existing' && !isCustomer()) errs.area = 'Existing measurements need the demo Customer role, or choose Home / Outlet.';
      saveBook();
      if (!setErr(form, errs)) return;
      toast('Details saved', 'Now pick your date and time slot.');
      BK.step = 6; refreshBook();
    },
    'coupon': function (form) {
      var v = formVals(form);
      BAG_COUPON = String(v.code || '').trim().slice(0, 24);
      S().coupon = BAG_COUPON; persist();
      var t = totals(BAG_AREA, BAG_COUPON);
      if (t.discount > 0) confettiAt(form.querySelector('button'), 30);
      toast(t.couponMsg || (BAG_COUPON ? 'Coupon checked' : 'Coupon cleared'));
      rerender(true);
    },
    'bk-coupon': function (form) {
      var v = formVals(form); if (isBot(v)) return;
      BK.coupon = String(v.code || '').trim().slice(0, 24).toUpperCase();
      saveBook();
      var m = bookingTotals(BK);
      if (m.discount > 0) confettiAt(form.querySelector('button'), 30);
      toast(m.couponMsg || (BK.coupon ? 'Coupon checked' : 'Coupon cleared'));
      refreshBook();
    },
    'giftcard-apply': function (form) {
      var v = formVals(form);
      S().giftCardCode = String(v.code || '').trim().slice(0, 24).toUpperCase();
      persist();
      var t = totals(BAG_AREA, BAG_COUPON);
      toast(t.giftMsg || 'Gift card checked');
      rerender(true);
    },
    'checkout': function (form) {
      var v = formVals(form); if (isBot(v)) { toast('Thank you'); return; }
      var errs = {};
      if (!String(v.name || '').trim()) errs.name = 'Please enter your full name.';
      if (!validBDPhone(v.phone)) errs.phone = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX).';
      if (!validEmail(v.email)) errs.email = 'Enter a valid email address.';
      if (!String(v.district || '').trim()) errs.district = 'Please choose your district / area.';
      /* delivery area follows the district so the fee can never mismatch */
      if (v.district) {
        var derivedArea = ['Savar', 'Keraniganj', 'Outside Dhaka'].indexOf(String(v.district).trim()) !== -1 ? 'outside' : 'inside';
        if (derivedArea !== BAG_AREA) { BAG_AREA = derivedArea; S().checkoutArea = BAG_AREA; persist(); }
      }
      if (!String(v.address || '').trim()) errs.address = 'Please enter your address.';
      if (!setErr(form, errs)) return;
      placeOrder(v);
    },
    'track': function (form) {
      var v = formVals(form); if (isBot(v)) { toast('Thank you'); return; }
      var errs = {};
      if (!String(v.orderId || '').trim()) errs.orderId = 'Please enter your order number.';
      if (!validBDPhone(v.phone)) errs.phone = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX).';
      if (!setErr(form, errs)) return;
      var o = findOrder(v.orderId, v.phone);
      TRACK.result = o; TRACK.err = o ? '' : 'No order found with that number and phone. Please check both and try again.';
      rerender(true);
    },
    'contact': function (form) {
      var v = formVals(form); if (isBot(v)) { toast('Message sent (demo)'); return; }
      var errs = {};
      if (!String(v.name || '').trim()) errs.name = 'Please enter your name.';
      if (!validBDPhone(v.phone)) errs.phone = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX).';
      if (!validEmail(v.email)) errs.email = 'Enter a valid email address.';
      if (String(v.message || '').trim().length < 5) errs.message = 'Please write your message.';
      if (!setErr(form, errs)) return;
      var s = S(); s.leads = s.leads || [];
      s.leads.push({ id: 'LD-' + nextSeq(), name: String(v.name).trim().slice(0, 60), contact: normPhone(v.phone), message: String(v.message).trim().slice(0, 500), source: 'Contact form', date: todayISO(), handled: false });
      persist(); toast('Message sent (demo)', 'We would reply by phone in the live store.');
      form.reset();
    },
    'address': function (form) {
      var v = formVals(form); if (isBot(v)) return;
      var errs = {};
      if (!String(v.label || '').trim()) errs.label = 'Please add a label (e.g. Home).';
      if (!String(v.line || '').trim()) errs.line = 'Please enter the address.';
      if (!setErr(form, errs)) return;
      var s = S(); s.addresses = demoAddresses();
      s.addresses.push({ id: 'A-' + nextSeq(), label: String(v.label).trim().slice(0, 30), line: String(v.line).trim().slice(0, 200), area: v.area, isDefault: false });
      persist(); toast('Address added (demo)'); rerender(true);
    },
    'profile': function (form) {
      var v = formVals(form); if (isBot(v)) return;
      var errs = {};
      if (!String(v.name || '').trim()) errs.name = 'Please enter your name.';
      if (!validBDPhone(v.phone)) errs.phone = 'Enter a valid Bangladeshi mobile number.';
      if (!validEmail(v.email) || !String(v.email || '').trim()) errs.email = 'Enter a valid email address.';
      if (!setErr(form, errs)) return;
      var s = S();
      s.customer = Object.assign({}, demoCustomer(), { name: String(v.name).trim().slice(0, 60), phone: normPhone(v.phone), email: String(v.email).trim().slice(0, 80), area: v.area, fitPrefs: { fit: v.fit, note: String(v.fitNote || '').slice(0, 120) } });
      persist(); toast('Profile saved (demo)'); rerender(true);
    },
    'giftcard-buy': function (form) {
      var v = formVals(form); if (isBot(v)) { toast('Thank you'); return; }
      var errs = {};
      if (!String(v.name || '').trim()) errs.name = 'Please enter your name.';
      if (!setErr(form, errs)) return;
      var s = S(); s.giftCards = s.giftCards || []; s.myGiftCodes = s.myGiftCodes || [];
      var seq = nextSeq();
      var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', tail = '';
      var rnd = new Uint32Array(6);
      if (W.crypto && W.crypto.getRandomValues) W.crypto.getRandomValues(rnd);
      else for (var ri = 0; ri < 6; ri++) rnd[ri] = Math.floor(Math.random() * 4294967296);
      for (var i = 0; i < 6; i++) tail += chars[rnd[i] % chars.length];
      var card = { code: 'DOLA-GIFT-' + tail, amount: GC.amount, balance: GC.amount, status: 'Active', buyer: String(v.name).trim().slice(0, 60), recipient: String(v.recipient || '').trim().slice(0, 60), date: todayISO(), customerId: isCustomer() ? demoCustomer().id : 'GUEST' };
      s.giftCards.push(card); s.myGiftCodes.push(card.code);
      GC.last = card; persist();
      toast('Gift card created (demo)', card.code + ' · ' + fmt(card.amount));
      rerender(true);
    },
    'giftcard-check': function (form) {
      var v = formVals(form); if (isBot(v)) return;
      var code = String(v.code || '').trim().toUpperCase();
      var errs = {};
      if (!code) errs.code = 'Enter a gift card code.';
      if (!setErr(form, errs)) return;
      var g = (S().giftCards || []).filter(function (x) { return String(x.code).toUpperCase() === code; })[0];
      GC.check = g ? ('Balance: ' + fmt(g.balance) + ' · Status: ' + g.status + ' · Bought ' + g.date) : 'This gift card code is not valid.';
      rerender(true);
    },
    'search': function (form) {
      var v = formVals(form);
      var q = sanitizeQuery(v.q);
      nav(B('search/') + (q ? '?q=' + encodeURIComponent(q) : ''));
    },
    'coupon-admin': function (form) {
      var v = formVals(form); if (isBot(v)) return;
      var errs = {};
      if (!String(v.code || '').trim()) errs.code = 'Enter a coupon code.';
      if (!(+v.value > 0)) errs.value = 'Enter a value above 0.';
      if (!setErr(form, errs)) return;
      var list = coupons();
      list.push({ code: String(v.code).trim().toUpperCase().slice(0, 24), kind: v.kind, value: +v.value, min: +v.min || 0, active: true, uses: 0 });
      persist(); toast('Coupon created (demo)'); rerender(true);
    },
    'staff-measure': function (form) {
      var v = formVals(form); if (isBot(v)) return;
      var s = S(), b = s.bookings.filter(function (x) { return x.id === form.getAttribute('data-id'); })[0];
      var values = {};
      Object.keys(v).forEach(function (k) { if (k.indexOf('.') !== -1) values[k] = +v[k] || MEASURE_DEFAULTS[k]; });
      s.measurements = demoMeasurements();
      s.measurements.unshift({ id: 'DL-MSR-' + nextSeq(), profile: v.fit || 'Regular Fit', fit: v.fit || 'Regular Fit', date: todayISO(), by: (STAFF.filter(function (x) { return x.id === STAFF_PICK; })[0] || STAFF[0]).name, approved: true, values: values, bookingId: b ? b.id : '' });
      if (b) { b.step = Math.max(+b.step || 1, 8); b.status = 'In Progress'; }
      persist(); toast('Measurement submitted (demo)'); rerender(true);
    }
  };
  function wire(root) {
    root = root || document;
    $$('[data-act]', root).forEach(function (el) {
      if (el.getAttribute('data-wired')) return;
      el.setAttribute('data-wired', '1');
      el.addEventListener('click', function (ev) {
        var act = el.getAttribute('data-act');
        if (ACTIONS[act]) { ev.preventDefault(); ACTIONS[act](el, ev); }
      });
    });
    $$('form[data-form]', root).forEach(function (form) {
      if (form.getAttribute('data-wired')) return;
      form.setAttribute('data-wired', '1');
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!guard(form)) return;
        var name = form.getAttribute('data-form');
        if (FORMS[name]) FORMS[name](form, ev);
      });
    });
    $$('[data-in]', root).forEach(function (el) {
      if (el.getAttribute('data-wired-in')) return;
      el.setAttribute('data-wired-in', '1');
      el.addEventListener('input', function () { var n = el.getAttribute('data-in'); if (INPUTS[n]) INPUTS[n](el); });
    });
    $$('[data-ch]', root).forEach(function (el) {
      if (el.getAttribute('data-wired-ch')) return;
      el.setAttribute('data-wired-ch', '1');
      el.addEventListener('change', function () { var n = el.getAttribute('data-ch'); if (CHANGES[n]) CHANGES[n](el); });
    });
    paintDynamics(root);
  }
  function commonAfter(route, params) {
    CUR = { route: route, params: params || {} };
    var main = $('main.page');
    if (main) wire(main);
    /* v6: bag/checkout totals roll with the odometer */
    if ((route === 'bag' || route === 'checkout') && W.ANIM && W.ANIM.odometer) {
      var tEl = document.querySelector('[data-total]');
      if (tEl) { var tv = parseFloat(String(tEl.textContent).replace(/[^0-9.]/g, '')) || 0; W.ANIM.odometer(tEl, tv, fmt); }
    }
    if (W.__cdInt && route !== 'collections') { clearInterval(W.__cdInt); W.__cdInt = null; }
    revealFallback();
    counts();
  }
  function after(route, extra) {
    return function (params) {
      commonAfter(route, params);
      if (extra) extra(params);
    };
  }

  /* ================= register ================= */
  loadExtras();
  W.VIEWS = W.VIEWS || {};
  W.AFTER = W.AFTER || {};
  var ROUTES = {
    'shop': [shopView, after('shop', function () { initShopFilters(); })],
    'product': [productView, after('product', function () {
      initGallery();
      var bar = document.querySelector('.sticky-bar');
      var cta = document.querySelector('[data-act="p-add"]');
      if (bar && cta && 'IntersectionObserver' in W) {
        var io2 = new IntersectionObserver(function (en) { bar.classList.toggle('show', !en[0].isIntersecting); }, { threshold: 0 });
        io2.observe(cta);
      } else if (bar) bar.classList.add('show');
    })],
    'designs': [designsView, after('designs')],
    'dressmaking': [dressmakingView, after('dressmaking')],
    'book': [bookView, after('book')],
    'bag': [bagView, after('bag')],
    'checkout': [checkoutView, after('checkout')],
    'tracking': [trackingView, after('tracking')],
    'account': [accountView, after('account')],
    'blog': [blogView, after('blog')],
    'blogPost': [blogPostView, after('blogPost')],
    'faq': [faqView, after('faq')],
    'outlet': [outletView, after('outlet')],
    'about': [aboutView, after('about')],
    'contact': [contactView, after('contact')],
    'privacy': [privacyView, after('privacy')],
    'delivery': [deliveryView, after('delivery')],
    'collections': [collectionsView, after('collections', function () { initCountdown(); })],
    'measure-guide': [measureGuideView, after('measure-guide')],
    'gift-cards': [giftCardsView, after('gift-cards')],
    'search': [searchView, after('search')],
    'admin': [adminView, after('admin', function () { seedDemoIfEmpty(); })],
    'staff': [staffView, after('staff', function () { seedDemoIfEmpty(); })],
    'pos': [posView, after('pos', function () { seedDemoIfEmpty(); refreshPos(); })],
    'notfound': [notFoundView, after('notfound')]
  };
  Object.keys(ROUTES).forEach(function (r) {
    W.VIEWS[r] = ROUTES[r][0];
    W.AFTER[r] = ROUTES[r][1];
  });
  /* aliases for safety with alternate route names */
  W.VIEWS['custom-dressmaking'] = dressmakingView; W.AFTER['custom-dressmaking'] = W.AFTER['dressmaking'];
  W.VIEWS['our-story'] = aboutView; W.AFTER['our-story'] = W.AFTER['about'];
  W.VIEWS['delivery-policy'] = deliveryView; W.AFTER['delivery-policy'] = W.AFTER['delivery'];
  W.VIEWS['track'] = trackingView; W.AFTER['track'] = W.AFTER['tracking'];
  W.VIEWS['404'] = notFoundView; W.AFTER['404'] = W.AFTER['notfound'];
})();
