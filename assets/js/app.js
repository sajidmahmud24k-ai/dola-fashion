/* Dola Fashion v4 — router + shell wiring */
(function () {
  'use strict';
  var ROUTE_NAMES = ['shop', 'product', 'designs', 'custom-dressmaking', 'book', 'bag', 'checkout', 'tracking', 'account', 'blog', 'faq', 'outlet', 'our-story', 'contact', 'privacy', 'delivery-policy', 'collections', 'measure-guide', 'gift-cards', 'search', 'admin', 'staff', 'pos', 'dhaka-home-measurement'];
  var ROUTE_MAP = {
    '': 'home', 'shop': 'shop', 'product': 'product', 'designs': 'designs',
    'custom-dressmaking': 'dressmaking', 'book': 'book', 'bag': 'bag', 'checkout': 'checkout',
    'tracking': 'tracking', 'account': 'account', 'blog': 'blog', 'faq': 'faq', 'outlet': 'outlet',
    'our-story': 'about', 'contact': 'contact', 'privacy': 'privacy', 'delivery-policy': 'delivery',
    'collections': 'collections', 'measure-guide': 'measure-guide', 'gift-cards': 'gift-cards',
    'search': 'search', 'admin': 'admin', 'staff': 'staff', 'pos': 'pos',
    'dhaka-home-measurement': 'measure-guide'
  };

  function baseFromScript() {
    try {
      var s = document.currentScript;
      if (s && s.src) {
        var marker = '/assets/js/app.js';
        var path = new URL(s.src).pathname;
        var idx = path.lastIndexOf(marker);
        if (idx !== -1) return path.slice(0, idx + 1);
      }
    } catch (e) { /* fall through to pathname heuristic */ }
    return null;
  }
  function computeBase() {
    var fromScript = baseFromScript();
    if (fromScript) return fromScript;
    var parts = location.pathname.split('/').filter(Boolean);
    for (var i = 0; i < parts.length; i++) {
      if (ROUTE_NAMES.indexOf(parts[i]) !== -1) {
        return '/' + parts.slice(0, i).join('/') + (i ? '/' : '');
      }
    }
    return location.pathname.replace(/[^/]*$/, '');
  }
  var BASE = computeBase();

  function relSegments(pathname) {
    var p = pathname || location.pathname;
    var rel;
    if (p.indexOf(BASE) === 0) rel = p.slice(BASE.length);
    else if (p === BASE.replace(/\/$/, '')) rel = '';
    else {
      var parts = p.split('/').filter(Boolean);
      var idx = -1;
      for (var i = 0; i < parts.length; i++) {
        if (ROUTE_NAMES.indexOf(parts[i]) !== -1) { idx = i; break; }
      }
      rel = idx === -1 ? parts.join('/') : parts.slice(idx).join('/');
    }
    return rel.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  }

  /* Canonical route for a pathname, or null when the first segment is
     unknown (URL is left untouched and the notfound view renders). */
  function canonicalPathFor(pathname) {
    var seg = relSegments(pathname);
    var head = seg[0] || '';
    if (!head) return BASE;
    if (ROUTE_MAP[head] === undefined) return null;
    if (head === 'product' || head === 'account' || head === 'blog') {
      return BASE + head + '/' + (seg[1] ? seg[1] + '/' : '');
    }
    if (head === 'admin') return BASE + 'admin/' + (seg[1] ? '?module=' + encodeURIComponent(seg[1]) : '');
    return BASE + head + '/';
  }
  function canonicalizeLocation() {
    var c = canonicalPathFor(location.pathname);
    if (c && c !== location.pathname) {
      history.replaceState({}, '', c + location.search + location.hash);
    }
  }

  function isRelativeHref(raw) {
    return raw === '.' || raw === '..' || raw.indexOf('./') === 0 || raw.indexOf('../') === 0;
  }
  function cleanRelativePath(rawPath) {
    var trailing = /\/$/.test(rawPath);
    var out = [];
    var parts = rawPath.split('/');
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p === '' || p === '.') continue;
      if (p === '..') { out.pop(); continue; }
      out.push(p);
    }
    if (!out.length) return BASE;
    return BASE + out.join('/') + (trailing ? '/' : '');
  }
  function absolutizeHref(raw) {
    var cut = raw.search(/[?#]/);
    var pathPart = cut === -1 ? raw : raw.slice(0, cut);
    var suffix = cut === -1 ? '' : raw.slice(cut);
    return cleanRelativePath(pathPart) + suffix;
  }
  /* Rewrite shell anchors whose href begins ./ or ../ (repeated prefixes
     included) to BASE + cleaned path. Hash links, absolute/external URLs,
     mailto/tel/data/blob and protocol-relative links never match the
     relative test, so they are left untouched. */
  function rewriteRelativeLinks(root) {
    var scope = root || document;
    if (!scope.querySelectorAll) return;
    var anchors = scope.querySelectorAll('a[href]');
    for (var i = 0; i < anchors.length; i++) {
      var raw = anchors[i].getAttribute('href');
      if (!raw) continue;
      var plainRelative = raw.charAt(0) !== '/' && raw.charAt(0) !== '#' && raw.charAt(0) !== '?' &&
        !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) && raw.indexOf('//') !== 0;
      if (!isRelativeHref(raw) && !plainRelative) continue;
      anchors[i].setAttribute('href', absolutizeHref(raw));
    }
  }

  function absolutizeAttr(el, attr) {
    var raw = el.getAttribute(attr);
    if (!raw || raw.charAt(0) === '/' || raw.charAt(0) === '#') return;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) || raw.indexOf('//') === 0) return;
    el.setAttribute(attr, absolutizeHref(raw));
  }
  /* Browsers re-resolve the favicon URL after pushState navigation, so a
     relative shell icon/manifest/logo would 404 against the pushed path.
     Anchor them to BASE once at boot. Stylesheets/scripts are already
     loaded and are not re-resolved, so they are left alone. */
  function rewriteShellAssets() {
    var links = document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]');
    for (var i = 0; i < links.length; i++) absolutizeAttr(links[i], 'href');
    var imgs = document.querySelectorAll('header img[src]');
    for (var j = 0; j < imgs.length; j++) absolutizeAttr(imgs[j], 'src');
  }
  /* Same defence for images rendered after boot (footer logo, view
     images): a relative src would resolve against the current pushed or
     deep URL and 404. Runs synchronously right after the markup is
     inserted, before lazy loads start. */
  function rewriteRelativeImgs(root) {
    var scope = root || document;
    if (!scope.querySelectorAll) return;
    var imgs = scope.querySelectorAll('img[src]');
    for (var i = 0; i < imgs.length; i++) absolutizeAttr(imgs[i], 'src');
    var srcsets = scope.querySelectorAll('img[srcset], source[srcset]');
    for (var j = 0; j < srcsets.length; j++) {
      var raw = srcsets[j].getAttribute('srcset');
      if (!raw) continue;
      var fixed = raw.split(',').map(function (part) {
        var bits = part.trim().split(/\s+/);
        if (bits[0] && bits[0].charAt(0) !== '/' && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(bits[0])) bits[0] = absolutizeHref(bits[0]);
        return bits.join(' ');
      }).join(', ');
      srcsets[j].setAttribute('srcset', fixed);
    }
  }

  /* Resolve a clicked anchor to an in-app target, or null to let the
     browser handle it (external, scheme, hash, _blank handled by caller). */
  function resolveClickUrl(a) {
    var raw = a.getAttribute('href');
    if (!raw || raw.charAt(0) === '#') return null;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) return null;
    if (raw.indexOf('//') === 0) return null;
    var url;
    try {
      if (isRelativeHref(raw) || (raw.charAt(0) !== '/' && raw.charAt(0) !== '?')) {
        url = new URL(absolutizeHref(raw), location.origin);
      } else {
        url = new URL(raw, location.href);
      }
    } catch (e) { return null; }
    if (url.origin !== location.origin) return null;
    var c = canonicalPathFor(url.pathname);
    if (c) url.pathname = c;
    else if (url.pathname.indexOf(BASE) !== 0) return null;
    return url.pathname + url.search + url.hash;
  }
  window.B = function (p) { return BASE + String(p || '').replace(/^\//, ''); };
  window.BASE = BASE;

  function parseRoute() {
    var seg = relSegments(location.pathname);
    var head = seg[0] || '';
    var view = ROUTE_MAP[head];
    if (view === undefined) return { view: 'notfound', params: {} };
    var params = {};
    if (head === 'product') params.id = seg[1] || '';
    if (head === 'account') params.view = seg[1] || 'overview';
    if (head === 'blog' && seg[1]) { view = 'blogPost'; params.slug = seg[1]; }
    var qs = new URLSearchParams(location.search);
    qs.forEach(function (v, k) { if (k !== 'id' && k !== 'view' && k !== 'slug') params[k] = v; });
    return { view: view, params: params };
  }

  var app = document.getElementById('app');

  var firstRender = true;
  var navToken = 0;
  function render() {
    navToken++;
    /* route-change cleanup: timers, modals, scroll locks from the old view */
    if (window.__routeCleanup) { try { window.__routeCleanup(); } catch (e) {} window.__routeCleanup = null; }
    if (window.closeModal) { try { window.closeModal(); } catch (e) {} }
    document.body.style.overflow = '';
    document.body.classList.remove('sheet-open', 'modal-open');
    canonicalizeLocation();
    lastPathSearch = location.pathname + location.search;
    var r = parseRoute();
    var viewFn = (window.VIEWS || {})[r.view] || (window.VIEWS || {}).notfound;
    if (!viewFn) { app.innerHTML = '<main class="page"><p>Loading…</p></main>'; return; }
    try {
      app.innerHTML = viewFn(r.params);
    } catch (e) {
      app.innerHTML = '<main class="page"><h1>Something went wrong</h1><p>Please reload the page.</p></main>';
      if (window.console) console.error(e);
    }
    var after = (window.AFTER || {})[r.view];
    if (after) { try { after(r.params); } catch (e2) { if (window.console) console.error(e2); } }
    rewriteRelativeLinks(app);
    rewriteRelativeImgs(app);
    if (window.ANIM) window.ANIM.init(app);
    markScrollables(app);
    document.title = titleFor(r);
    updateCounts();
    /* aria-current on the active nav link */
    var navSeg = relSegments(location.pathname)[0] || '';
    document.querySelectorAll('#navLinks a[href]').forEach(function (a) {
      var seg = relSegments(new URL(a.getAttribute('href'), location.href).pathname)[0] || '';
      if (seg && seg === navSeg) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    /* hash links scroll to their section; otherwise top (or restored pos) */
    var hashId = location.hash ? decodeURIComponent(location.hash.slice(1)) : '';
    var hashEl = hashId ? document.getElementById(hashId) : null;
    var restoreY = (history.state && typeof history.state.y === 'number' && !hashEl) ? history.state.y : null;
    if (hashEl) {
      var smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(function () { hashEl.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' }); }, 60);
    } else if (restoreY != null) window.scrollTo(0, restoreY);
    else window.scrollTo(0, 0);
    /* Focus the view heading on in-app navigations only; on first load leave
       focus at the document start so the skip link is the first Tab stop. */
    if (!firstRender) {
      var h1 = app.querySelector('h1');
      if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
      else app.focus({ preventScroll: true });
    }
    firstRender = false;
  }

  /* instruction 41: mark rails/tables that truly overflow sideways so the
     fade-edge hint shows only then; re-marked on resize */
  var SCROLLABLE_SEL = '.rack-track,.muse-row,.rail,.fab-fan,.rack-filters,.gallery-thumbs,.design-rail,.recent-strip .rail,.book-steps,.admin-side,.filter-selects,.review-grid,.parade-track,.tbl-wrap';
  function markScrollables(scope) {
    (scope || document).querySelectorAll(SCROLLABLE_SEL).forEach(function (el) {
      el.classList.toggle('can-scroll', el.scrollWidth > el.clientWidth + 1);
    });
  }
  var markT = null;
  window.addEventListener('resize', function () { clearTimeout(markT); markT = setTimeout(function () { markScrollables(document); }, 160); });
  window.addEventListener('load', function () { markScrollables(document); });
  window.__markScrollables = markScrollables;

  function titleFor(r) {
    var base = 'Dola Fashion';
    var names = { home: base + ' — Custom Tailoring & Ready Outfits', shop: 'Shop — ' + base, product: 'Product — ' + base, designs: 'Designs — ' + base, dressmaking: 'Custom Dressmaking — ' + base, book: 'Book a Fitting — ' + base, bag: 'Your Bag — ' + base, checkout: 'Checkout — ' + base, tracking: 'Track Order — ' + base, account: 'Account — ' + base, blog: 'Blog — ' + base, blogPost: 'Blog — ' + base, faq: 'FAQ — ' + base, outlet: 'Outlet — ' + base, about: 'Our Story — ' + base, contact: 'Contact — ' + base, privacy: 'Privacy — ' + base, delivery: 'Delivery Policy — ' + base, collections: 'Collections — ' + base, 'measure-guide': 'Measurement Guide — ' + base, 'gift-cards': 'Gift Cards — ' + base, search: 'Search — ' + base, admin: 'Admin (Demo) — ' + base, staff: 'Staff (Demo) — ' + base, pos: 'POS (Demo) — ' + base, notfound: 'Not Found — ' + base };
    if (r.view === 'product' && window.DOLA && r.params.id) {
      var p = (window.DOLA.PRODUCTS || []).filter(function (x) { return x.id === r.params.id; })[0];
      if (p) return p.name + ' — ' + base;
    }
    if (r.view === 'blogPost' && window.DOLA && r.params.slug) {
      var post = (window.DOLA.POSTS || []).filter(function (x) { return x.slug === r.params.slug; })[0];
      if (post) return post.title + ' — ' + base;
    }
    return names[r.view] || base;
  }

  function updateCounts() {
    if (!window.state) return;
    var bagN = window.state.bag.reduce(function (s, i) { return s + i.qty; }, 0);
    var bc = document.getElementById('bagCount');
    var wc = document.getElementById('wishCount');
    if (bc) { bc.textContent = bagN; bc.hidden = bagN === 0; }
    if (wc) { wc.textContent = window.state.wishlist.length; wc.hidden = window.state.wishlist.length === 0; }
    var pill = document.getElementById('bagPill');
    if (pill && window.bagTotals) {
      var t = window.bagTotals();
      var seg0 = relSegments(location.pathname)[0] || '';
      var pillOff = bagN === 0 || seg0 === 'bag' || seg0 === 'checkout';
      pill.hidden = pillOff;
      pill.classList.toggle('show', !pillOff);
      var pt = document.getElementById('bagPillTotal');
      if (pt) pt.textContent = window.fmtBDT ? window.fmtBDT(t.total) : '';
    }
  }
  window.updateCounts = updateCounts;
  window.renderApp = render;

  /* v7 curtain transition: ivory/gold panels + DOLA logo close over the
     old page, the route swaps underneath, then the curtains part.
     Total ~900 ms; any interruption or failure falls back to an instant
     render — navigation is never blocked. */
  function curtainEl() {
    var c = document.getElementById('curtainTransition');
    if (c && !c.dataset.built) {
      c.dataset.built = '1';
      c.innerHTML = '<span class="ct-panel ct-l"></span><span class="ct-panel ct-r"></span>' +
        '<span class="ct-seam"></span>' +
        '<span class="ct-logo"><img src="' + B('assets/img/logo-dark.png') + '" alt="" width="420" height="140" decoding="async"><span class="ct-shine"></span></span>';
    }
    return c;
  }
  function curtainAllowed() {
    return !!(window.ANIM && !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      !(window.ANIM && window.ANIM.reduced));
  }
  function runCurtain(myToken, swap) {
    var c = curtainEl();
    if (!c || !curtainAllowed()) { swap(); return; }
    c.classList.remove('open'); c.classList.add('on');
    setTimeout(function () {
      if (myToken !== navToken) { c.classList.remove('on', 'open'); return; }
      swap();
      requestAnimationFrame(function () { c.classList.add('open'); });
      setTimeout(function () { if (myToken === navToken) c.classList.remove('on', 'open'); }, 520);
    }, 340);
    /* failsafe: never leave the curtain up */
    setTimeout(function () { c.classList.remove('on', 'open'); }, 1600);
  }

  var lastPathSearch = location.pathname + location.search;
  function scrollToHash() {
    var hashId = location.hash ? decodeURIComponent(location.hash.slice(1)) : '';
    var el = hashId ? document.getElementById(hashId) : null;
    var smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (el) el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    else window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
  }
  function navigate(url) {
    var myToken = ++navToken;
    try { history.replaceState({ y: window.scrollY }, '', location.href); } catch (e) {}
    var dest = url;
    try {
      var u = new URL(url, location.href);
      if (u.origin === location.origin) {
        var canon = canonicalPathFor(u.pathname);
        if (canon) u.pathname = canon;
        dest = u.pathname + u.search + u.hash;
        /* Hash-only move on the same page (e.g. "Shop the Rack" -> #rack):
           no curtain, no re-render — just scroll. The curtain is for page
           changes; re-rendering here restarted the hero and looked like
           navigation had failed. */
        if (u.pathname + u.search === location.pathname + location.search) {
          var c = curtainEl(); if (c) c.classList.remove('on', 'open');
          history.pushState({}, '', dest);
          scrollToHash();
          return;
        }
      }
    } catch (e) { /* keep dest as given */ }
    runCurtain(myToken, function () { history.pushState({}, '', dest); lastPathSearch = location.pathname + location.search; render(); });
  }
  window.navigate = navigate;

  document.addEventListener('click', function (ev) {
    if (ev.defaultPrevented) return;
    if (ev.button !== undefined && ev.button !== 0) return;
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    if (a.target === '_blank') return;
    if (a.hasAttribute('download')) return;
    var target = resolveClickUrl(a);
    if (!target) return;
    ev.preventDefault();
    navigate(target);
  });
  window.addEventListener('popstate', function () {
    var myToken = ++navToken;
    /* Back/forward within the same page (hash only): scroll, no curtain. */
    if (location.pathname + location.search === lastPathSearch) {
      var c = curtainEl(); if (c) c.classList.remove('on', 'open');
      scrollToHash();
      return;
    }
    lastPathSearch = location.pathname + location.search;
    runCurtain(myToken, function () { render(); });
  });

  function wireShell() {
    rewriteRelativeLinks(document);
    rewriteShellAssets();
    rewriteRelativeImgs(document);
    var burger = document.getElementById('navBurger');
    var links = document.getElementById('navLinks');
    if (burger && links) {
      burger.addEventListener('click', function () {
        var open = links.classList.toggle('open');
        burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      links.addEventListener('click', function () { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); });
    }
    var sb = document.getElementById('searchBtn');
    var sp = document.getElementById('searchPanel');
    if (sb && sp) {
      sb.setAttribute('aria-expanded', 'false');
      sb.addEventListener('click', function () {
        sp.hidden = !sp.hidden;
        if (!sp.hidden && links) { links.classList.remove('open'); if (burger) burger.setAttribute('aria-expanded', 'false'); }
        sb.setAttribute('aria-expanded', sp.hidden ? 'false' : 'true');
        if (!sp.hidden) { var i = document.getElementById('searchInput'); if (i) i.focus(); }
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && !sp.hidden) { sp.hidden = true; sb.setAttribute('aria-expanded', 'false'); sb.focus(); }
      });
    }
    var sf = document.getElementById('searchForm');
    if (sf) sf.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var q = document.getElementById('searchInput').value.trim().slice(0, 60);
      if (sp) { sp.hidden = true; if (sb) sb.setAttribute('aria-expanded', 'false'); }
      navigate(B('search/') + (q ? '?q=' + encodeURIComponent(q) : ''));
    });
    var sel = document.getElementById('roleSelect');
    if (sel && window.DOLA && window.DOLA.ROLES) {
      sel.innerHTML = window.DOLA.ROLES.map(function (r) {
        return '<option value="' + window.esc(r.id) + '">' + window.esc(r.label) + '</option>';
      }).join('');
      sel.value = window.state.role;
      sel.addEventListener('change', function () {
        window.state.role = sel.value;
        window.saveState();
        var role = window.DOLA.ROLES.filter(function (r) { return r.id === sel.value; })[0];
        var note = document.getElementById('roleNote');
        if (note) note.textContent = 'Demo view — not real access control.';
        if (role) navigate(B(role.home));
      });
    }
    var header = document.getElementById('siteHeader');
    window.addEventListener('scroll', function () {
      if (header) header.classList.toggle('scrolled', window.scrollY > 24);
    }, { passive: true });
  }

  function boot() {
    if (app && !app.innerHTML.trim()) {
      app.innerHTML = '<div class="d-loader" role="status" aria-label="Loading Dola Fashion"><svg viewBox="0 0 64 64" aria-hidden="true"><path class="d-path" d="M18 8v48M18 8h14c14 0 22 9 22 24S46 56 32 56H18"/></svg><span class="eyebrow">Dola Fashion</span></div>';
    }
    wireShell();
    if (window.renderFooter) window.renderFooter();
    rewriteRelativeLinks(document);
    rewriteRelativeImgs(document);
    render();
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register(B('sw.js')).catch(function () {});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
