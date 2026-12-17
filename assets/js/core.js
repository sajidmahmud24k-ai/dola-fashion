/* Dola Fashion v4 — CORE layer: utils, safe state, SINGLE math source, UI helpers.
   Money rules (v3/sir, exact): stitching Kurti 500 / Three Piece 900 / Dress 1200 /
   Other 2200; fabric priced per outfit (Cotton Lawn 850 … Jamdani 4600, own fabric 0) — the fabric charge covers cloth for one full outfit;
   home visit 200; delivery inside Dhaka 80 (free at/above ৳5,000 after discount),
   outside 150; outlet pickup 0; bridal/wedding advance 50%; other custom orders may
   start with a ৳500 booking advance; Custom Fit size +500; bundle saving 5%.
   outfitMath() is the ONLY place prices are computed — design cards, the outfit
   builder, booking and checkout (via bagMath) all call it.
   No inline style attributes in any string built here (CSP). Animations use
   transform/opacity only. Loadable in browser and Node (browser-only code guarded). */
(function (root) {
  'use strict';

  var D = root.DOLA || null;
  if (!D && typeof require === 'function') { try { D = require('./data.js'); } catch (e) { D = null; } }
  if (!D) throw new Error('Dola core: data.js must load before core.js');

  /* ---------- escaping & formatting ---------- */
  var ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC_MAP[c]; }); }

  /* Lakh (Indian) grouping: 1,00,000 — deterministic, no ICU dependency. */
  function groupLakh(n) {
    var neg = n < 0; n = Math.abs(Math.round(n));
    var s = String(n);
    if (s.length <= 3) return (neg ? '-' : '') + s;
    var head = s.slice(0, -3), tail = s.slice(-3), out = [];
    while (head.length > 2) { out.unshift(head.slice(-2)); head = head.slice(0, -2); }
    if (head) out.unshift(head);
    return (neg ? '-' : '') + out.join(',') + ',' + tail;
  }
  function fmtBDT(n) { return '৳' + groupLakh(Number(n) || 0); }
  var money = fmtBDT;

  function clamp(n, lo, hi) { n = Number(n); if (!isFinite(n)) n = lo; return Math.min(hi, Math.max(lo, n)); }
  function intQty(q) { return clamp(Math.round(Number(q) || 1), 1, 99); }

  /* ---------- lookups & allowlists ---------- */
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function productOf(id) { return byId(D.PRODUCTS, id); }
  function designOf(id) { return byId(D.DESIGNS, id); }
  function fabricOf(idOrName) {
    if (!idOrName) return null;
    var f = byId(D.FABRICS, idOrName);
    if (f) return f;
    for (var i = 0; i < D.FABRICS.length; i++) if (D.FABRICS[i].name === idOrName) return D.FABRICS[i];
    return null;
  }
  function roleOf(id) { return byId(D.ROLES, id); }
  function lookOf(id) { return byId(D.LOOKS, id); }

  var ALLOW = {
    productIds: D.PRODUCTS.map(function (p) { return p.id; }),
    designIds: D.DESIGNS.map(function (d) { return d.id; }),
    fabricIds: D.FABRICS.map(function (f) { return f.id; }),
    roleIds: D.ROLES.map(function (r) { return r.id; }),
    sizes: D.SIZES.concat([D.CUSTOM_FIT_SIZE]),
    areas: D.ALL_AREAS.slice(),
    homeAreas: D.AREAS.filter(function (a) { return a.homeVisit; }).map(function (a) { return a.name; }),
    slots: D.SLOTS.slice(),
    fulfilments: D.FULFILMENT.map(function (f) { return f.id; }),
    stitchingKeys: Object.keys(D.STITCHING)
  };
  function isValidProductId(id) { return ALLOW.productIds.indexOf(id) >= 0; }
  function isValidDesignId(id) { return ALLOW.designIds.indexOf(id) >= 0; }
  function isValidFabricId(id) { return !!fabricOf(id); }
  function isValidSize(s) { return ALLOW.sizes.indexOf(s) >= 0; }
  function isValidRoleId(id) { return ALLOW.roleIds.indexOf(id) >= 0; }
  function isValidArea(a) { return ALLOW.areas.indexOf(a) >= 0; }
  function isHomeArea(a) { return ALLOW.homeAreas.indexOf(a) >= 0; }
  function isValidSlot(s) { return ALLOW.slots.indexOf(s) >= 0; }
  function isValidFulfilment(f) { return ALLOW.fulfilments.indexOf(f) >= 0; }
  /* Param guard for routes: returns the id only if allowlisted, else null. */
  function safeParam(kind, value) {
    var v = String(value == null ? '' : value).trim();
    if (kind === 'product') return isValidProductId(v) ? v : null;
    if (kind === 'design') return isValidDesignId(v) ? v : null;
    if (kind === 'fabric') { var f = fabricOf(v); return f ? f.id : null; }
    if (kind === 'size') return isValidSize(v) ? v : null;
    if (kind === 'role') return isValidRoleId(v) ? v : null;
    return null;
  }

  /* ---------- options math ---------- */
  function optPrice(list, key) {
    if (!key) return 0;
    for (var i = 0; i < list.length; i++) if (list[i].id === key || list[i].name === key) return list[i].price;
    return 0;
  }
  /* options: {neckline, sleeve, length, addons:[ids], monogram:'text', size} or an array of addon ids.
     Returns {total, detail:{neckline,sleeve,length,addons,monogram,customFit}} */
  function optionsMath(options) {
    var o = options || {};
    if (Array.isArray(o)) o = { addons: o };
    var neckline = optPrice(D.OPTIONS.neckline, o.neckline);
    var sleeve = optPrice(D.OPTIONS.sleeve, o.sleeve);
    var length = optPrice(D.OPTIONS.length, o.length);
    var addons = 0, groupChoice = {};
    (o.addons || []).forEach(function (id) {
      var a = byId(D.OPTIONS.addons, id);
      if (!a || a.id === 'monogram') return;
      if (a.group) groupChoice[a.group] = a.price; /* one choice per group; last wins, order-independent */
      else addons += a.price;
    });
    Object.keys(groupChoice).forEach(function (g) { addons += groupChoice[g]; });
    var monogramText = String(o.monogram || '').trim().slice(0, D.monogramMax);
    var monogram = monogramText ? optPrice(D.OPTIONS.addons, 'monogram') : 0;
    var customFit = o.size === D.CUSTOM_FIT_SIZE ? D.customFitFee : 0;
    return {
      total: neckline + sleeve + length + addons + monogram + customFit,
      detail: { neckline: neckline, sleeve: sleeve, length: length, addons: addons, monogram: monogram, monogramText: monogramText, customFit: customFit }
    };
  }

  /* ---------- coupon validation ---------- */
  function validateCoupon(code, subtotal) {
    var c = null, wanted = String(code || '').trim().toUpperCase();
    if (!wanted) return { ok: false, discount: 0, coupon: null, msg: '' };
    for (var i = 0; i < D.COUPONS.length; i++) if (D.COUPONS[i].code.toUpperCase() === wanted) c = D.COUPONS[i];
    if (!c) return { ok: false, discount: 0, coupon: null, msg: 'This coupon code is not valid.' };
    if (!c.active) return { ok: false, discount: 0, coupon: c, msg: 'This coupon is no longer active.' };
    if ((Number(subtotal) || 0) < c.min) return { ok: false, discount: 0, coupon: c, msg: 'This coupon needs a minimum order of ' + fmtBDT(c.min) + '.' };
    var discount = c.kind === 'percent' ? Math.round(subtotal * c.value / 100) : Math.min(c.value, subtotal);
    return { ok: true, discount: discount, coupon: c, msg: 'Coupon applied: −' + fmtBDT(discount) };
  }

  /* ---------- THE math source ---------- */
  function fulfilmentOf(id) { return byId(D.FULFILMENT, id) || D.FULFILMENT[0]; }
  function deliveryFor(fulfilment, afterDiscount) {
    if (fulfilment === 'outlet') return 0;
    if (fulfilment === 'delivery-outside') return D.DELIVERY.outside;
    /* home-visit & delivery-inside: inside-Dhaka rate, free at/above threshold */
    return afterDiscount >= D.DELIVERY.freeAbove ? 0 : D.DELIVERY.inside;
  }
  /* 50% advance applies to bridal outfits only: a Bridal-category design, or a
     booking whose chosen category is Bridal. A wedding-occasion Three Piece
     (DL-DSN-101) is a regular custom order — optional ৳500 booking advance or
     pay on delivery. An explicit sel.bridal flag alone never forces 50%
     (guards against a stale/default flag leaking into a normal selection).
     Ready gown products pay on delivery (v3 rule). */
  function isBridal(sel, design, product) {
    if (design) return design.category === 'Bridal';
    if (sel && sel.category === 'Bridal') return true;
    if (product) return false;
    if (sel && sel.bridal === true && sel.occasion === 'Wedding' && !sel.category) return true;
    return false;
  }

  /* outfitMath({designId|productId|category, fabricId, yards, options, qty,
                 fulfilment, coupon, payChoice, express})
     -> {stitching, fabricCost, optionsCost, subtotal, delivery, visitFee,
         discount, couponMsg, total, advance, due, bridal, qty, unitTotal,
         yards, fabric, design, product, optionsDetail, deliveryDays}
     Defaults: design's default fabric + fabricYards, qty 1, outlet pickup. */
  function outfitMath(sel) {
    sel = sel || {};
    var design = sel.designId ? designOf(sel.designId) : null;
    var product = !design && sel.productId ? productOf(sel.productId) : null;
    var qty = intQty(sel.qty);
    var fulfilment = isValidFulfilment(sel.fulfilment) ? sel.fulfilment : 'outlet';
    var fInfo = fulfilmentOf(fulfilment);
    var visitFee = fInfo.visitFee;
    var opts = optionsMath(sel.options);
    var stitching = 0, fabricCost = 0, fabric = null, yards = 0, unitBase = 0;

    var alteration = sel.alteration ? (D.ALTERATIONS[sel.alteration] || D.ALTERATIONS.hem) : null;
    var premium = 0;
    if (alteration) {
      stitching = alteration.price; fabricCost = 0; unitBase = alteration.price;
    } else if (product) {
      /* Always derive from price+discount so an admin price edit can never
         make the card and the bag disagree. */
      unitBase = salePriceOf(product);
      stitching = 0; fabricCost = 0;
    } else {
      var stitchKey = design ? design.stitchingKey : (D.STITCHING[sel.category] != null ? sel.category : 'Three Piece');
      stitching = D.STITCHING[stitchKey];
      fabric = fabricOf(sel.fabricId || sel.fabric) || (design ? fabricOf(design.defaultFabricId) : D.FABRICS[0]);
      yards = sel.yards != null ? clamp(Number(sel.yards), 0, 20) : (design ? design.fabricYards : (D.DEFAULT_YARDS[stitchKey] || 3));
      /* Sir/v3 price model (exact totals): design price already includes its
         default fabric; swapping fabric adds only the price difference.
         Category path: stitching + fabric price. `premium` (design &
         finishing) may be negative where the sir design price sits below
         stitching + default fabric (104/106/108) — itemised lines must still
         sum exactly: stitching + fabricCost + premium + options = unitTotal. */
      fabricCost = fabric.pricePerYard;
      if (design) {
        var defFabric = fabricOf(design.defaultFabricId) || fabric;
        premium = design.v3BasePrice - stitching - defFabric.pricePerYard;
        unitBase = stitching + fabricCost + premium;
      } else {
        unitBase = stitching + fabricCost;
      }
    }
    var optionsCost = opts.total;
    var unitTotal = unitBase + optionsCost;
    var expressPer = sel.express ? Math.max(300, Math.round((product ? unitBase : stitching) * 0.5)) : 0;
    var express = expressPer * qty;
    var subtotal = unitTotal * qty + express;

    var cv = validateCoupon(sel.coupon, subtotal);
    var discount = cv.discount;
    var after = subtotal - discount;
    var delivery = deliveryFor(fulfilment, after);
    var total = after + visitFee + delivery;

    var bridal = isBridal(sel, design, product);
    var advance = 0;
    if (bridal) advance = Math.round(total * D.bridalAdvancePct / 100);
    else if (!product && sel.payChoice === 'advance') advance = D.bookingAdvance;
    advance = Math.min(total, advance);

    return {
      stitching: stitching, fabricCost: fabricCost, premium: premium, optionsCost: optionsCost,
      optionsDetail: opts.detail, express: express, expressPer: expressPer,
      subtotal: subtotal, discount: discount, coupon: cv.ok ? cv.coupon : null, couponMsg: cv.msg,
      visitFee: visitFee, delivery: delivery, total: total,
      advance: advance, due: total - advance, bridal: bridal,
      alteration: alteration ? alteration.price : 0, alterationLabel: alteration ? alteration.label : '',
      qty: qty, unitTotal: unitTotal, yards: yards,
      fabric: fabric, design: design, product: product,
      fulfilment: fulfilment,
      deliveryDays: product && !product.madeToOrder ? '2–4 working days' : (sel.express ? '4–7 working days (demo express)' : '7–14 working days')
    };
  }

  /* Design card "from" price — by definition the outfitMath total at outlet pickup. */
  function designCardPrice(designId) {
    return outfitMath({ designId: designId, fulfilment: 'outlet' }).total;
  }

  /* Bundle saving (v3 bundleMath): 5% off the set when every partner is present. */
  function bundleSaveFor(productIds, qtyMap) {
    var set = {};
    (productIds || []).forEach(function (id) { set[id] = true; });
    var save = 0;
    Object.keys(D.BUNDLES).forEach(function (pid) {
      var partners = D.BUNDLES[pid];
      if (!set[pid]) return;
      for (var i = 0; i < partners.length; i++) if (!set[partners[i]]) return;
      var sum = [pid].concat(partners).reduce(function (a, id) { var p = productOf(id); return a + (p ? salePriceOf(p) : 0); }, 0);
      var sets = 1;
      if (qtyMap) sets = Math.max(1, Math.min.apply(null, [pid].concat(partners).map(function (id) { return qtyMap[id] || 1; })));
      save += (sum - Math.round(sum * (100 - D.bundlePct) / 100)) * sets;
    });
    return save;
  }

  /* Checkout math: every line priced through outfitMath; coupon + bundle applied
     once on the bag subtotal; delivery/visit once for the whole bag. */
  function bagMath(lines, fulfilment, couponCode) {
    lines = Array.isArray(lines) ? lines : [];
    fulfilment = isValidFulfilment(fulfilment) ? fulfilment : 'delivery-inside';
    var priced = lines.map(function (l) {
      var opts = {};
      var srcOpts = (l.options && typeof l.options === 'object') ? l.options : {};
      Object.keys(srcOpts).forEach(function (k) { opts[k] = srcOpts[k]; });
      if (l.size && !opts.size) opts.size = l.size;
      var m = outfitMath({
        designId: l.designId, productId: l.pid || l.productId || (isValidProductId(l.id) ? l.id : null), category: l.category,
        fabricId: l.fabricId, yards: l.yards, options: opts, qty: l.qty,
        fulfilment: 'outlet', express: l.express, alteration: l.alteration
      });
      return { line: l, math: m, lineTotal: m.subtotal };
    });
    var subtotal = priced.reduce(function (a, x) { return a + x.lineTotal; }, 0);
    var cv = validateCoupon(couponCode, subtotal);
    var pids = lines.map(function (l) { return l.pid || l.productId; }).filter(Boolean);
    var qtyMap = {};
    lines.forEach(function (l) { var id = l.pid || l.productId; if (id) qtyMap[id] = (qtyMap[id] || 0) + intQty(l.qty); });
    var bundleDiscount = bundleSaveFor(pids, qtyMap);
    var after = subtotal - cv.discount - bundleDiscount;
    var fInfo = fulfilmentOf(fulfilment);
    var delivery = lines.length === 0 ? 0 : deliveryFor(fulfilment, after);
    var visitFee = lines.length === 0 ? 0 : fInfo.visitFee;
    var total = after + delivery + visitFee;
    var bridal = priced.some(function (x) { return x.math.bridal; });
    var bridalSubtotal = priced.reduce(function (a, x) { return a + (x.math.bridal ? x.lineTotal : 0); }, 0);
    var advance = bridal ? Math.min(total, Math.round(bridalSubtotal * D.bridalAdvancePct / 100)) : 0;
    return {
      lines: priced, subtotal: subtotal, discount: cv.discount, coupon: cv.ok ? cv.coupon : null,
      couponMsg: cv.msg, bundleDiscount: bundleDiscount, delivery: delivery, visitFee: visitFee,
      total: total, advance: advance, due: total - advance, bridal: bridal,
      pointsEarn: Math.floor(total / D.LOYALTY.earnPer), fulfilment: fulfilment
    };
  }

  /* Try-the-Look totals — same numbers the bag will show (bundle saving included). */
  function lookTotals(lookId) {
    var look = lookOf(lookId);
    if (!look) return null;
    var items = look.items.map(function (it) {
      var p = productOf(it.pid);
      return { pid: it.pid, x: it.x, y: it.y, product: p, price: p ? salePriceOf(p) : 0 };
    });
    var sum = items.reduce(function (a, x) { return a + x.price; }, 0);
    var save = bundleSaveFor(items.map(function (x) { return x.pid; }));
    return { look: look, items: items, sum: sum, save: save, total: sum - save };
  }

  /* ---------- safe storage + state ---------- */
  var LS_KEY = 'dola4-state-v1';
  var STATE_VERSION = 1;
  function storageGet(key) {
    try { if (typeof localStorage === 'undefined') return null; return localStorage.getItem(key); }
    catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { if (typeof localStorage === 'undefined') return false; localStorage.setItem(key, value); return true; }
    catch (e) { return false; }
  }
  function storageRemove(key) {
    try { if (typeof localStorage !== 'undefined') localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }
  function defaultState() {
    return {
      version: STATE_VERSION, bag: [], wishlist: [], orders: [], bookings: [],
      role: 'guest', coupon: '', fulfilment: 'delivery-inside',
      settings: { reducedMotion: false, lowData: false },
      checkoutArea: 'inside', giftWrap: false, useLoyalty: false, giftCardCode: '',
      loyaltyPoints: null, seq: 7000, giftCards: [], customer: null
    };
  }
  function validLine(l) {
    if (!l || typeof l !== 'object') return false;
    if (l.pid != null && !isValidProductId(l.pid)) return false;
    if (l.designId != null && !isValidDesignId(l.designId)) return false;
    if (l.pid == null && l.designId == null) return false;
    return true;
  }
  function shapeState(raw) {
    var s = defaultState();
    if (!raw || typeof raw !== 'object') return s; /* older versions migrate by filling defaults */
    if (Array.isArray(raw.bag)) s.bag = raw.bag.filter(validLine).map(function (l) {
      return { pid: l.pid || null, designId: l.designId || null, category: l.category || null, fabricId: l.fabricId || null,
        yards: l.yards != null ? clamp(Number(l.yards), 0, 20) : null, options: (l.options && typeof l.options === 'object') ? l.options : {},
        size: isValidSize(l.size) ? l.size : 'M', color: typeof l.color === 'string' ? l.color.slice(0, 40) : '', qty: intQty(l.qty),
        express: !!l.express, alteration: (typeof l.alteration === 'string' && D.ALTERATIONS[l.alteration]) ? l.alteration : null };
    });
    if (Array.isArray(raw.wishlist)) s.wishlist = raw.wishlist.filter(function (id) { return isValidProductId(id) || isValidDesignId(id); });
    if (Array.isArray(raw.orders)) s.orders = raw.orders.filter(function (o) { return o && typeof o === 'object' && typeof o.id === 'string'; });
    if (Array.isArray(raw.bookings)) s.bookings = raw.bookings.filter(function (b) { return b && typeof b === 'object' && typeof b.id === 'string'; });
    if (isValidRoleId(raw.role)) s.role = raw.role;
    if (typeof raw.coupon === 'string') s.coupon = raw.coupon.slice(0, 40);
    if (isValidFulfilment(raw.fulfilment)) s.fulfilment = raw.fulfilment;
    if (raw.settings && typeof raw.settings === 'object') {
      s.settings.reducedMotion = !!raw.settings.reducedMotion;
      s.settings.lowData = !!raw.settings.lowData;
    }
    /* Demo UI fields used by the views layer, preserved with type checks. */
    s.checkoutArea = raw.checkoutArea === 'outside' ? 'outside' : 'inside';
    s.giftWrap = !!raw.giftWrap;
    s.useLoyalty = !!raw.useLoyalty;
    s.giftCardCode = typeof raw.giftCardCode === 'string' ? raw.giftCardCode.slice(0, 40) : '';
    s.loyaltyPoints = (typeof raw.loyaltyPoints === 'number' && isFinite(raw.loyaltyPoints)) ? Math.max(0, Math.floor(raw.loyaltyPoints)) : null;
    s.seq = (typeof raw.seq === 'number' && isFinite(raw.seq)) ? Math.floor(raw.seq) : 7000;
    s.giftCards = Array.isArray(raw.giftCards) ? raw.giftCards.filter(function (g) {
      return g && typeof g === 'object' && typeof g.code === 'string' && typeof g.balance === 'number' && isFinite(g.balance);
    }).map(function (g) { return { code: g.code.slice(0, 40), balance: Math.max(0, g.balance), status: g.status === 'Active' ? 'Active' : 'Used', amount: (typeof g.amount === 'number' && isFinite(g.amount)) ? g.amount : g.balance, customerId: typeof g.customerId === 'string' ? g.customerId.slice(0, 40) : null, date: typeof g.date === 'string' ? g.date.slice(0, 20) : '', recipient: typeof g.recipient === 'string' ? g.recipient.slice(0, 60) : '', buyer: typeof g.buyer === 'string' ? g.buyer.slice(0, 60) : '' }; }) : [];
    s.customer = (raw.customer && typeof raw.customer === 'object' && typeof raw.customer.name === 'string') ? raw.customer : null;
    /* preserve views-layer extras (bookDraft, payments, recentIds, ...) */
    Object.keys(raw).forEach(function (k) { if (!(k in s) && k !== 'version') s[k] = raw[k]; });
    return s;
  }
  var state = null;
  function syncRootState() { try { root.state = state; } catch (e) { /* ignore */ } }
  function loadState() {
    var parsed = null;
    var rawText = storageGet(LS_KEY);
    if (rawText) { try { parsed = JSON.parse(rawText); } catch (e) { parsed = null; } }
    state = shapeState(parsed);
    syncRootState();
    return state;
  }
  function saveState() {
    if (!state) loadState();
    return storageSet(LS_KEY, JSON.stringify(state));
  }
  function getState() { if (!state) loadState(); return state; }
  function setState(patch) {
    var s = getState();
    Object.keys(patch || {}).forEach(function (k) { s[k] = patch[k]; });
    state = shapeState(s);
    syncRootState();
    saveState();
    return state;
  }
  function resetState() { state = defaultState(); syncRootState(); saveState(); return state; }
  function prefersReducedMotion() {
    var s = getState();
    if (s.settings.reducedMotion || s.settings.lowData) return true;
    try { return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  /* Bag / wishlist helpers (all pricing still goes through outfitMath/bagMath). */
  function addToBag(line) {
    var s = getState();
    if (!validLine(line)) return s;
    var cloneOpts = function (o) { var c = {}; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { c[k] = o[k]; }); return c; };
    var opts = cloneOpts(line.options);
    var keyOf = function (l) { return JSON.stringify([l.pid || '', l.designId || '', l.category || '', l.size || '', l.color || '', l.fabricId || '', l.yards != null ? l.yards : '', l.express ? 1 : 0, l.alteration || '', JSON.stringify(cloneOpts(l.options))]); };
    var key = keyOf(line);
    var found = null;
    s.bag.forEach(function (l) { if (keyOf(l) === key) found = l; });
    if (found) found.qty = intQty(found.qty + intQty(line.qty));
    else s.bag.push({ pid: line.pid || null, designId: line.designId || null, category: line.category || null, fabricId: line.fabricId || null, yards: line.yards != null ? line.yards : null, options: opts, size: isValidSize(line.size) ? line.size : 'M', color: line.color || '', qty: intQty(line.qty), express: !!line.express, alteration: (typeof line.alteration === 'string' && D.ALTERATIONS[line.alteration]) ? line.alteration : null });
    saveState();
    return s;
  }
  function bagCount() { return getState().bag.reduce(function (a, l) { return a + intQty(l.qty); }, 0); }
  function toggleWishlist(id) {
    var s = getState();
    var i = s.wishlist.indexOf(id);
    if (i >= 0) s.wishlist.splice(i, 1); else if (isValidProductId(id) || isValidDesignId(id)) s.wishlist.push(id);
    saveState();
    return s.wishlist.indexOf(id) >= 0;
  }

  /* ---------- form guards ---------- */
  var HONEYPOT_NAME = 'dola_hp_field';
  function honeypotHTML() {
    return '<label class="hp-field" aria-hidden="true">Leave this field empty<input type="text" name="' + HONEYPOT_NAME + '" tabindex="-1" autocomplete="off"></label>';
  }
  function honeypotTripped(formData) {
    if (!formData) return false;
    var v = typeof formData.get === 'function' ? formData.get(HONEYPOT_NAME) : formData[HONEYPOT_NAME];
    return !!(v && String(v).trim());
  }
  /* Double-submit guard: wraps a handler so it can run only once until released. */
  function createSubmitGuard() {
    var busy = false;
    return {
      run: function (fn) {
        if (busy) return false;
        busy = true;
        try { var out = fn(); if (out && typeof out.then === 'function') { var g = this; out.then(function () { g.release(); }, function () { g.release(); }); } return true; }
        catch (e) { busy = false; throw e; }
      },
      release: function () { busy = false; },
      get busy() { return busy; }
    };
  }
  function guardForm(form, onSubmit) {
    if (!form || typeof form.addEventListener !== 'function') return null;
    var guard = createSubmitGuard();
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      guard.run(function () {
        var fd = null;
        try { fd = new FormData(form); } catch (e) { fd = null; }
        if (honeypotTripped(fd)) { guard.release(); return; }
        var btns = form.querySelectorAll('button[type="submit"], input[type="submit"]');
        btns.forEach(function (b) { b.disabled = true; });
        var done = function () { btns.forEach(function (b) { b.disabled = false; }); guard.release(); };
        var out = onSubmit(fd, form);
        if (out && typeof out.then === 'function') out.then(done, done); else done();
      });
    });
    return guard;
  }
  function validateUpload(file) {
    var okTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!file) return 'Choose a photo to continue.';
    if (okTypes.indexOf(file.type) < 0) return 'Only JPG, PNG or WebP images are accepted.';
    if (file.size > 8 * 1024 * 1024) return 'Image must be 8 MB or smaller.';
    return '';
  }

  /* ---------- browser UI helpers (guarded) ---------- */
  var hasDOM = typeof document !== 'undefined' && typeof window !== 'undefined';
  function ensureLiveRegion() {
    var el = document.getElementById('dola-live');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dola-live'; el.className = 'sr-only';
      el.setAttribute('aria-live', 'polite'); el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    return el;
  }
  function toast(message, ms) {
    if (!hasDOM) return;
    ensureLiveRegion().textContent = message;
    var box = document.getElementById('dola-toasts');
    if (!box) { box = document.createElement('div'); box.id = 'dola-toasts'; box.className = 'toast-box'; document.body.appendChild(box); }
    /* single-toast queue: never stack more than two */
    while (box.children.length >= 2) box.removeChild(box.firstChild);
    var t = document.createElement('div');
    t.className = 'toast'; t.textContent = message;
    box.appendChild(t);
    if (!prefersReducedMotion() && t.animate) {
      t.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 220, easing: 'ease-out' });
    }
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, ms || 3200);
  }

  /* Modal with focus trap + Esc + focus restore. Renders into #modalRoot >
     .modal-box (shared contract with the views layer). build(bodyEl) fills
     content, or pass an HTML string. */
  var modalCleanup = null;
  function closeModal() {
    if (modalCleanup) { var c = modalCleanup; modalCleanup = null; c(); return; }
    if (hasDOM) { var r = document.getElementById('modalRoot'); if (r) r.innerHTML = ''; }
  }
  function openModal(build, opts) {
    if (!hasDOM) return null;
    opts = opts || {};
    closeModal();
    var lastFocus = document.activeElement;
    var rootEl = document.getElementById('modalRoot');
    if (!rootEl) { rootEl = document.createElement('div'); rootEl.id = 'modalRoot'; document.body.appendChild(rootEl); }
    var overlay = document.createElement('div');
    overlay.className = 'modal-veil open'; overlay.setAttribute('data-veil', '');
    var dialog = document.createElement('div');
    dialog.className = 'modal-box modal'; dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true');
    if (opts.label) dialog.setAttribute('aria-label', opts.label);
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button'; closeBtn.className = 'modal-close'; closeBtn.textContent = 'Close';
    closeBtn.setAttribute('aria-label', 'Close dialog');
    var body = document.createElement('div'); body.className = 'modal-body';
    dialog.appendChild(closeBtn); dialog.appendChild(body); overlay.appendChild(dialog);
    rootEl.appendChild(overlay);
    if (typeof build === 'function') build(body);
    else if (typeof build === 'string') body.innerHTML = build;
    function focusables() {
      return Array.prototype.slice.call(dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
    }
    function close() {
      document.removeEventListener('keydown', onKey, true);
      if (modalCleanup === close) modalCleanup = null;
      rootEl.innerHTML = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      if (typeof opts.onClose === 'function') opts.onClose();
    }
    modalCleanup = close;
    function onKey(ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); close(); return; }
      if (ev.key !== 'Tab') return;
      var f = focusables(); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKey, true);
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (ev) { if (ev.target === overlay) close(); });
    var f0 = focusables(); if (f0.length) f0[0].focus(); else closeBtn.focus();
    return { close: close, body: body, dialog: dialog };
  }

  /* Fly-to-bag: clone flies in an arc (WAAPI, transform/opacity only). */
  function flyToBag(fromEl, toEl) {
    if (!hasDOM || !fromEl || !toEl || prefersReducedMotion()) return;
    try {
      var a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
      var dot = document.createElement('div');
      dot.className = 'fly-dot'; dot.setAttribute('aria-hidden', 'true');
      /* v6: fly the product thumbnail itself (Add To Bag Fly Arc), dot fallback */
      var srcImg = fromEl.closest ? (fromEl.closest('.p-card, .product-grid, .quick-grid, article, section') || document).querySelector('img') : null;
      if (srcImg && srcImg.currentSrc) {
        dot.className = 'fly-img';
        var im = document.createElement('img'); im.src = srcImg.currentSrc; im.alt = '';
        dot.appendChild(im);
        dot.style.left = (a.left + a.width / 2 - 26) + 'px';
        dot.style.top = (a.top + a.height / 2 - 34) + 'px';
      } else {
        dot.style.left = (a.left + a.width / 2 - 9) + 'px';
        dot.style.top = (a.top + a.height / 2 - 9) + 'px';
      }
      document.body.appendChild(dot);
      var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
      var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      var lift = Math.min(120, Math.abs(dx) * 0.35 + 40);
      var anim = dot.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: 'translate(' + (dx * 0.5) + 'px,' + (dy * 0.5 - lift) + 'px) scale(.8)', opacity: 1, offset: 0.55 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.35)', opacity: 0.4 }
      ], { duration: 620, easing: 'cubic-bezier(.3,.7,.3,1)' });
      var done = function () { if (dot.parentNode) dot.parentNode.removeChild(dot); };
      if (anim && anim.finished && anim.finished.then) anim.finished.then(done, done); else setTimeout(done, 700);
    } catch (e) { /* animation is decoration only */ }
  }

  /* Odometer-style price animator: counts between values, ends exact. */
  function animatePrice(el, from, to, ms) {
    if (!el) return;
    from = Number(from) || 0; to = Number(to) || 0;
    if (!hasDOM || prefersReducedMotion() || from === to) { el.textContent = fmtBDT(to); return; }
    var dur = ms || 450, t0 = null;
    function tick(ts) {
      if (t0 == null) t0 = ts;
      var k = Math.min(1, (ts - t0) / dur);
      var eased = 1 - Math.pow(1 - k, 3);
      el.textContent = fmtBDT(Math.round(from + (to - from) * eased));
      if (k < 1) requestAnimationFrame(tick); else el.textContent = fmtBDT(to);
    }
    requestAnimationFrame(tick);
  }

  /* Reveal-on-scroll with mandatory visibility fallback: IO when available,
     plus a timeout that reveals everything regardless — content can never
     stay invisible if IO fails or JS partially errors. */
  function revealOnScroll(selector, opts) {
    if (!hasDOM) return;
    opts = opts || {};
    var els = Array.prototype.slice.call(document.querySelectorAll(selector || '.reveal'));
    if (!els.length) return;
    var show = function (el) { el.classList.add('is-visible'); };
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') { els.forEach(show); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { show(en.target); io.unobserve(en.target); } });
    }, { threshold: opts.threshold != null ? opts.threshold : 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
    setTimeout(function () { els.forEach(show); }, opts.fallbackMs || 1600);
  }

  /* Error boundary: friendly banner, page stays usable, no crash loop. */
  var errShown = false;
  function installErrorBoundary() {
    if (!hasDOM || installErrorBoundary.done) return;
    installErrorBoundary.done = true;
    window.addEventListener('error', function () {
      if (errShown) return;
      errShown = true;
      try {
        var bar = document.createElement('div');
        bar.className = 'error-banner'; bar.setAttribute('role', 'alert');
        var msg = document.createElement('span');
        msg.textContent = 'Something went wrong on this page. Your bag and bookings are saved.';
        var btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'btn btn-ghost'; btn.textContent = 'Reload page';
        btn.addEventListener('click', function () { window.location.reload(); });
        bar.appendChild(msg); bar.appendChild(btn);
        document.body.insertBefore(bar, document.body.firstChild);
      } catch (e) { /* never throw inside the boundary */ }
    });
  }
  if (hasDOM) installErrorBoundary();

  /* ---------- v3-shaped adapters (delegate to the single math source) ---------- */
  function studioAddons(studio) {
    var s = studio || {}, out = [];
    var map = {
      buttons: { Pearl: 'buttons-pearl', Gold: 'buttons-gold' },
      lining: { Cotton: 'lining-cotton', Silk: 'lining-silk' },
      embroidery: { Light: 'embroidery-light', Heavy: 'embroidery-heavy' }
    };
    Object.keys(map).forEach(function (g) { if (s[g] && map[g][s[g]]) out.push(map[g][s[g]]); });
    return out;
  }
  function translateSel(sel) {
    sel = sel || {};
    var modeFulfilment = { home: 'home-visit', outlet: 'outlet', existing: 'delivery-inside', self: 'delivery-inside' };
    var opts = {};
    var src = (sel.options && typeof sel.options === 'object' && !Array.isArray(sel.options)) ? sel.options : {};
    Object.keys(src).forEach(function (k) { opts[k] = src[k]; });
    if (sel.neckline) opts.neckline = sel.neckline;
    if (sel.sleeve) opts.sleeve = sel.sleeve;
    if (sel.length) opts.length = sel.length;
    if (sel.size) opts.size = sel.size;
    var addons = (opts.addons || []).concat(studioAddons(sel.studio));
    if (addons.length) opts.addons = addons;
    if (sel.studio && sel.studio.monogram) opts.monogram = sel.studio.monogram;
    var alteration = sel.alteration || ((sel.service === 'alteration' || sel.mode === 'alteration' || sel.category === 'Alteration') ? (sel.alterationType || 'hem') : null);
    return {
      designId: sel.designId || null, productId: sel.productId || sel.pid || null,
      category: sel.category, fabricId: sel.fabricId || sel.fabric || null,
      yards: sel.yards, options: opts, qty: sel.qty != null ? sel.qty : sel.groupCount,
      fulfilment: sel.fulfilment || modeFulfilment[sel.mode] || 'outlet',
      coupon: sel.coupon, payChoice: sel.payChoice, express: sel.express,
      alteration: alteration, bridal: sel.bridal, occasion: sel.occasion
    };
  }
  function withV3Fields(m) {
    var d = m.optionsDetail || {};
    m.fabric = m.fabricCost;
    m.adj = (d.neckline || 0) + (d.sleeve || 0) + (d.length || 0);
    m.studio = (d.addons || 0) + (d.monogram || 0);
    m.studioDetail = {
      buttons: 0, lining: 0, embroidery: 0,
      monogram: d.monogram || 0, monogramText: d.monogramText || '', total: m.studio
    };
    m.premium = (typeof m.premium === 'number') ? m.premium : 0;
    if (m.outfit == null) m.outfit = m.unitTotal;
    m.visit = m.visitFee;
    return m;
  }
  /* Accepts both the v4 signature and the v3 flat signature; same math. */
  function outfitMathAny(sel) { return withV3Fields(outfitMath(translateSel(sel))); }
  function bookingMath(sel) {
    var t = translateSel(sel);
    var m = outfitMath(t);
    var group = m.qty;
    return withV3Fields({
      stitching: m.stitching, fabricCost: m.fabricCost, premium: m.premium, optionsCost: m.optionsCost,
      optionsDetail: m.optionsDetail, express: m.express, expressPer: m.expressPer,
      subtotal: m.subtotal, discount: m.discount, coupon: m.coupon, couponMsg: m.couponMsg,
      visitFee: m.visitFee, delivery: m.delivery, total: m.total,
      advance: m.advance, due: m.due, bridal: m.bridal,
      alteration: m.alteration, alterationLabel: m.alterationLabel,
      qty: group, unitTotal: m.unitTotal, yards: m.yards, fabric: m.fabric,
      design: m.design, product: m.product, fulfilment: m.fulfilment,
      deliveryDays: m.deliveryDays,
      outfit: m.unitTotal * group, perPerson: m.unitTotal, groupCount: group
    });
  }
  /* Checkout totals for the current state bag (v3 bagMath rules: coupon,
     5% bundle, free inside delivery ≥ ৳5,000 after discount, gift wrap ৳100,
     loyalty 100 pts = ৳50 up to 20%, gift-card balance). */
  function bagTotals() {
    var s = getState();
    var fulfilment = s.checkoutArea === 'outside' ? 'delivery-outside' : 'delivery-inside';
    var base = bagMath(s.bag, fulfilment, s.coupon);
    var giftWrap = (s.giftWrap && s.bag.length) ? 100 : 0;
    var after = base.subtotal - base.discount - base.bundleDiscount;
    var balance = (typeof s.loyaltyPoints === 'number' && isFinite(s.loyaltyPoints)) ? s.loyaltyPoints : (s.role === 'customer' ? (D.DEMO_CUSTOMER ? D.DEMO_CUSTOMER.loyaltyPoints : 0) : 0);
    var loyaltyDiscount = 0, loyaltyUsed = 0;
    if (s.useLoyalty && after > 0) {
      var units = Math.min(Math.floor(balance / D.LOYALTY.redeemPoints), Math.floor(after * D.LOYALTY.maxPct / 100 / D.LOYALTY.redeemValue));
      loyaltyUsed = units * D.LOYALTY.redeemPoints;
      loyaltyDiscount = units * D.LOYALTY.redeemValue;
    }
    var payable = after - loyaltyDiscount + base.delivery + base.visitFee + giftWrap;
    var giftApplied = 0, giftMsg = '', giftCard = null;
    var gcode = String(s.giftCardCode || '').trim().toUpperCase();
    if (gcode) {
      giftCard = (s.giftCards || []).filter(function (g) { return String(g.code).toUpperCase() === gcode; })[0] || null;
      if (!giftCard) giftMsg = 'This gift card code is not valid.';
      else if (giftCard.status !== 'Active' || !(giftCard.balance > 0)) giftMsg = 'This gift card has no balance left.';
      else { giftApplied = Math.min(giftCard.balance, payable); giftMsg = 'Gift card applied: −' + fmtBDT(giftApplied) + ' (balance left ' + fmtBDT(giftCard.balance - giftApplied) + ')'; }
    }
    var total = payable - giftApplied;
    var advance = base.bridal ? Math.min(total, Math.round(total * D.bridalAdvancePct / 100)) : 0;
    return {
      subtotal: base.subtotal, discount: base.discount, bundleDiscount: base.bundleDiscount, bundle: base.bundleDiscount,
      delivery: base.delivery, visitFee: base.visitFee, visit: base.visitFee,
      giftWrap: giftWrap, loyaltyDiscount: loyaltyDiscount, loyaltyUsed: loyaltyUsed,
      giftApplied: giftApplied, giftMsg: giftMsg, giftCard: giftApplied ? giftCard : null,
      total: total, couponMsg: base.couponMsg, coupon: base.coupon,
      pointsEarn: Math.floor(total / D.LOYALTY.earnPer), afterDiscount: after,
      advance: advance, due: total - advance, bridal: base.bridal, lines: base.lines
    };
  }
  function salePriceOf(p) { return p ? Math.round(p.price * (1 - (p.discount || 0) / 100)) : 0; }
  function odometer(el, to) {
    if (!el) return;
    var from = parseInt(String(el.textContent || '').replace(/[^\d-]/g, ''), 10);
    animatePrice(el, isFinite(from) ? from : 0, to);
  }
  function flyToBagAuto(fromEl) {
    if (!hasDOM || !fromEl) return;
    var target = document.querySelector('[data-bag-target]') || document.getElementById('bagBtn') ||
      document.querySelector('.bag-btn, [data-act="bag-open"], [data-action="bag-open"]') ||
      document.querySelector('a[href$="/bag"], a[href$="/bag/"]');
    if (target) flyToBag(fromEl, target);
  }
  function toastAny(msg, sub) { toast(sub ? msg + ' — ' + sub : msg); }

  var api = {
    DOLA: D,
    esc: esc, fmtBDT: fmtBDT, money: money, groupLakh: groupLakh,
    clamp: clamp, intQty: intQty,
    productOf: productOf, designOf: designOf, fabricOf: fabricOf, roleOf: roleOf, lookOf: lookOf,
    ALLOW: ALLOW, isValidProductId: isValidProductId, isValidDesignId: isValidDesignId,
    isValidFabricId: isValidFabricId, isValidSize: isValidSize, isValidRoleId: isValidRoleId,
    isValidArea: isValidArea, isHomeArea: isHomeArea, isValidSlot: isValidSlot,
    isValidFulfilment: isValidFulfilment, safeParam: safeParam,
    optionsMath: optionsMath, validateCoupon: validateCoupon,
    outfitMath: outfitMath, designCardPrice: designCardPrice,
    bundleSaveFor: bundleSaveFor, bagMath: bagMath, lookTotals: lookTotals,
    LS_KEY: LS_KEY, STATE_VERSION: STATE_VERSION,
    storageGet: storageGet, storageSet: storageSet, storageRemove: storageRemove,
    defaultState: defaultState, shapeState: shapeState,
    loadState: loadState, saveState: saveState, getState: getState, setState: setState, resetState: resetState,
    prefersReducedMotion: prefersReducedMotion,
    addToBag: addToBag, bagCount: bagCount, toggleWishlist: toggleWishlist,
    HONEYPOT_NAME: HONEYPOT_NAME, honeypotHTML: honeypotHTML, honeypotTripped: honeypotTripped,
    createSubmitGuard: createSubmitGuard, guardForm: guardForm, validateUpload: validateUpload,
    toast: toast, openModal: openModal, closeModal: closeModal, flyToBag: flyToBag,
    animatePrice: animatePrice, odometer: odometer, revealOnScroll: revealOnScroll, installErrorBoundary: installErrorBoundary,
    outfitMathAny: outfitMathAny, bookingMath: bookingMath, bagTotals: bagTotals, salePrice: salePriceOf
  };
  root.DolaCore = api;
  if (hasDOM) {
    /* Shared globals for the views/home layers — all delegate to the code above. */
    root.esc = esc; root.fmtBDT = fmtBDT; root.money = money;
    root.outfitMath = outfitMathAny; root.bookingMath = bookingMath;
    root.bagMath = bagMath; root.bagTotals = bagTotals;
    root.validateCoupon = validateCoupon; root.salePrice = salePriceOf;
    root.designCardPrice = designCardPrice; root.lookTotals = lookTotals;
    root.toast = toastAny; root.openModal = openModal; root.closeModal = closeModal;
    root.flyToBag = flyToBagAuto; root.odometer = odometer;
    root.animatePrice = animatePrice; root.revealOnScroll = revealOnScroll;
    root.state = getState(); root.saveState = saveState; root.loadState = loadState;
    root.getState = getState; root.setState = setState; root.resetState = resetState;
    root.addToBag = addToBag; root.bagCount = bagCount; root.toggleWishlist = toggleWishlist;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
