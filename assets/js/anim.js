/* Dola Fashion v4 — animation engine.
   Visibility contract: content is visible by default in CSS.
   This file adds html.js-anim only after a successful init;
   any failure leaves the page fully readable. */
(function () {
  'use strict';
  var reduced = false, lowData = false, fine = false;
  try {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var conn = navigator.connection || {};
    lowData = !!(conn.saveData || /2g/.test(conn.effectiveType || ''));
    if (localStorage.getItem('dola-low-data') === '1') lowData = true;
    /* site Settings toggles (Account → Settings) also count */
    try {
      var st = window.state && window.state.settings;
      if (st) { if (st.reducedMotion) reduced = true; if (st.lowData) lowData = true; }
    } catch (e2) {}
    /* honour live OS toggles — CSS media query reacts instantly, JS follows */
    var rmq = window.matchMedia('(prefers-reduced-motion: reduce)');
    var onRm = function (e) {
      reduced = e.matches;
      if (window.ANIM) window.ANIM.reduced = reduced;
      document.documentElement.classList.toggle('no-anim', reduced);
      if (reduced) document.querySelectorAll('.rv:not(.in), .rv-clip:not(.in)').forEach(function (el) { el.classList.add('in'); });
    };
    if (rmq.addEventListener) rmq.addEventListener('change', onRm);
    else if (rmq.addListener) rmq.addListener(onRm);
  } catch (e) { /* guards only */ }

  function raf(fn) { return window.requestAnimationFrame ? requestAnimationFrame(fn) : setTimeout(fn, 16); }

  /* Reveal observer + stagger (Overlapping Action — Stagger Cascade) */
  var io = null;
  var revealGlobalOn = false;
  function revealSweep(mult) {
    document.querySelectorAll('.rv:not(.in), .rv-clip:not(.in), .trust-item:not(.in), .review-card:not(.in)').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * mult) el.classList.add('in');
    });
  }
  function revealInit(scope) {
    var els = scope.querySelectorAll('.rv:not(.in), .rv-clip:not(.in), .trust-item:not(.in), .review-card:not(.in)');
    if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('in'); }); return; }
    /* fresh observer per render: detached elements from the old route are dropped */
    if (io) io.disconnect();
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px 10% 0px' });
    els.forEach(function (el) { io.observe(el); });
    /* Safety sweep: anything already in (or near) the viewport must end
       visible even if the observer missed it — content never stays blank.
       Global listeners register ONCE; timers re-arm per render. */
    [1200, 2600, 4200].forEach(function (ms) { setTimeout(function () { revealSweep(1.3); }, ms); });
    setTimeout(function () { revealSweep(2.2); }, 6000);
    if (!revealGlobalOn) {
      revealGlobalOn = true;
      var sweepIv = setInterval(function () { revealSweep(1.3); }, 700);
      setTimeout(function () { clearInterval(sweepIv); }, 20000);
      window.addEventListener('load', function () { revealSweep(1.3); setTimeout(function () { revealSweep(2.2); }, 2500); });
      var sweepRaf = null;
      window.addEventListener('scroll', function () {
        if (sweepRaf) return;
        sweepRaf = requestAnimationFrame(function () { sweepRaf = null; revealSweep(1.3); });
      }, { passive: true });
    }
  }

  /* Split headline words (Split Letters Rise / Headline Accent Word) */
  function splitHeads(scope) {
    scope.querySelectorAll('[data-split]:not(.split-done)').forEach(function (h) {
      h.classList.add('split-done');
      var walk = function (node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 1 && n.classList && n.classList.contains('accent')) {
            /* Split Letters Rise: accent word rises letter by letter */
            var txt = n.textContent; n.textContent = '';
            txt.split('').forEach(function (ch, li) {
              var o = document.createElement('span'); o.className = 'split-l';
              var inn = document.createElement('span'); inn.textContent = ch === ' ' ? '\u00a0' : ch;
              inn.style.setProperty('--i', li); o.appendChild(inn); n.appendChild(o);
            });
            return;
          }
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (w) {
              if (!w.trim()) { frag.appendChild(document.createTextNode(w)); return; }
              var outer = document.createElement('span'); outer.className = 'split-w';
              var inner = document.createElement('span'); inner.textContent = w;
              outer.appendChild(inner); frag.appendChild(outer);
            });
            node.replaceChild(frag, n);
          } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
        });
      };
      walk(h);
      h.querySelectorAll('.split-w').forEach(function (w, i) { w.style.setProperty('--i', i); });
      h.classList.add('in');
    });
  }

  /* Magnetic buttons (Magnetic Pull) — desktop only */
  function magneticInit(scope) {
    if (!fine || reduced) return;
    scope.querySelectorAll('.btn-gold:not(.mag-on), .btn-dark:not(.mag-on)').forEach(function (b) {
      b.classList.add('mag-on');
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * 0.22;
        var y = (e.clientY - r.top - r.height / 2) * 0.32;
        b.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  /* Ripple click feedback (Ripple Click) */
  function rippleInit(scope) {
    if (reduced) return;
    scope.querySelectorAll('.btn:not(.rip-on)').forEach(function (b) {
      b.classList.add('rip-on');
      b.addEventListener('pointerdown', function (e) {
        var r = b.getBoundingClientRect();
        var s = document.createElement('span'); s.className = 'ripple';
        var d = Math.max(r.width, r.height);
        s.style.width = s.style.height = d + 'px';
        s.style.left = (e.clientX - r.left - d / 2) + 'px';
        s.style.top = (e.clientY - r.top - d / 2) + 'px';
        b.appendChild(s);
        setTimeout(function () { s.remove(); }, 650);
      });
    });
  }

  /* Tilt-to-cursor (Tilt) — desktop only, transform only */
  function tiltInit(scope) {
    if (!fine || reduced) return;
    scope.querySelectorAll('[data-tilt]:not(.tilt-on)').forEach(function (el) {
      el.classList.add('tilt-on');
      var max = parseFloat(el.getAttribute('data-tilt')) || 7;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'perspective(900px) rotateY(' + (px * max) + 'deg) rotateX(' + (-py * max) + 'deg)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* Marquee duplication (Marquee Dual Direction uses .rev tracks) */
  function marqueeInit(scope) {
    scope.querySelectorAll('.ticker-track:not(.mq-on)').forEach(function (t) {
      t.classList.add('mq-on');
      t.innerHTML += t.innerHTML; /* duplicate once for a seamless -50% loop */
    });
  }

  /* Odometer (Odometer Digits / Roll Up) */
  function odometer(el, value, fmt) {
    if (!el) return;
    var text = fmt ? fmt(value) : String(Math.round(value));
    if (reduced || lowData) { el.textContent = text; el.setAttribute('data-v', value); return; }
    var digits = text.replace(/[^0-9]/g, '').length || 1;
    /* roll FROM the previous value's digits so a money total is never
       unreadable for long; first paint rolls quickly from 0 */
    var prevText = '';
    var prevRaw = el.getAttribute('data-v');
    if (prevRaw != null && prevRaw !== '') prevText = (fmt ? fmt(parseFloat(prevRaw)) : String(Math.round(parseFloat(prevRaw)))).replace(/[^0-9]/g, '');
    var newDigits = text.replace(/[^0-9]/g, '');
    while (prevText.length < newDigits.length) prevText = '0' + prevText;
    el.setAttribute('aria-label', text);
    el.innerHTML = '';
    el.setAttribute('data-v', value);
    var di = 0;
    text.split('').forEach(function (ch) {
      if (/[0-9]/.test(ch)) {
        var from = parseInt(prevText.charAt(di) || '0', 10);
        var wrap = document.createElement('span'); wrap.className = 'odo'; wrap.setAttribute('aria-hidden', 'true');
        var col = document.createElement('span'); col.className = 'col';
        for (var k = 0; k <= 9; k++) { var i = document.createElement('i'); i.textContent = k; col.appendChild(i); }
        var last = document.createElement('i'); last.textContent = ch; col.appendChild(last);
        col.style.transform = 'translateY(-' + from + 'em)';
        wrap.appendChild(col); el.appendChild(wrap);
        (function (c, d, idx) {
          raf(function () { setTimeout(function () { c.style.transform = 'translateY(-' + d + 'em)'; }, 20 + idx * 30); });
        })(col, parseInt(ch, 10), di++);
      } else {
        var s = document.createElement('span'); s.textContent = ch; el.appendChild(s);
      }
    });
    /* settle to plain text after the roll so screen readers + copy stay clean */
    setTimeout(function () { if (el.getAttribute('data-v') === String(value)) { el.textContent = text; el.removeAttribute('aria-label'); } }, 950 + digits * 30);
  }

  /* Gold dust canvas (Gold Dust Canvas / Float) — light, pauses off-screen */
  var dustCanvas = null, dustStop = null;
  function dustInit(canvas) {
    if (!canvas || reduced || lowData) return;
    if (dustCanvas === canvas) return;
    if (dustStop) { dustStop(); dustStop = null; }
    dustCanvas = canvas;
    var ctx = canvas.getContext('2d'); if (!ctx) return;
    var W, H, parts = [], running = true, visible = true;
    function size() {
      var r = canvas.parentElement.getBoundingClientRect();
      W = canvas.width = Math.min(1600, r.width); H = canvas.height = Math.min(1000, r.height);
    }
    size(); window.addEventListener('resize', size, { passive: true });
    var N = window.innerWidth < 700 ? 34 : 64;
    for (var i = 0; i < N; i++) parts.push({
      x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.1,
      vy: -(0.0006 + Math.random() * 0.0016), vx: (Math.random() - 0.5) * 0.0007,
      ph: Math.random() * 6.28, sp: 0.4 + Math.random() * 0.9
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () { running = !document.hidden; });
    var t = 0;
    (function loop() {
      if (!canvas.isConnected) { if (dustCanvas === canvas) dustCanvas = null; return; }
      raf(loop);
      if (!visible || !running || reduced) return;
      t += 0.016;
      ctx.clearRect(0, 0, W, H);
      parts.forEach(function (p) {
        p.y += p.vy; p.x += p.vx + Math.sin(t * p.sp + p.ph) * 0.0004;
        if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
        if (p.x < -0.02) p.x = 1.02; if (p.x > 1.02) p.x = -0.02;
        var a = 0.35 + 0.4 * Math.abs(Math.sin(t * p.sp + p.ph));
        ctx.beginPath();
        ctx.arc(p.x * W, p.y * H, p.r, 0, 6.29);
        ctx.fillStyle = 'rgba(212,175,106,' + a.toFixed(2) + ')';
        ctx.fill();
      });
    })();
    dustStop = function () { running = false; window.removeEventListener('resize', size); if (dustCanvas === canvas) dustCanvas = null; };
  }

  /* Sewing-thread scroll progress (Scroll Thread Progress / Scrub Path Draw) */
  var scrollFxOn = false;
  function scrollFx() {
    /* story thread draw */
    var path = document.querySelector('.story-thread .draw');
    var zone = document.querySelector('[data-thread-zone]');
    if (path && zone && !reduced) {
      var len = 1200;
      try { len = path.getTotalLength(); } catch (e) { /* fallback */ }
      if (!path.__lenSet) { path.style.strokeDasharray = len; path.__lenSet = true; }
      var r = zone.getBoundingClientRect();
      var vh = window.innerHeight || 800;
      var p = Math.min(1, Math.max(0, (vh * 0.7 - r.top) / Math.max(1, r.height)));
      path.style.strokeDashoffset = len * (1 - p);
    }
    /* hero parallax */
    if (!reduced && !lowData) {
      var hero = document.querySelector('.hero');
      if (hero) {
        var media = hero.querySelector('.hero-media .imgbox');
        var copy = hero.querySelector('.hero-copy');
        var y = window.scrollY || 0;
        var h = hero.offsetHeight || 800;
        if (y <= h) {
          if (media) media.style.translate = '0 ' + (y * 0.18) + 'px';
          if (copy) { copy.style.transform = 'translateY(' + (y * -0.06) + 'px)'; copy.style.opacity = Math.max(0.25, 1 - y / (h * 0.9)); }
        }
      }
    }
  }
  function threadInit() {
    if (scrollFxOn) { scrollFx(); return; }
    scrollFxOn = true;
    var ticking = false;
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; raf(function () { ticking = false; scrollFx(); }); } }, { passive: true });
    scrollFx();
  }

  /* Hero parallax layers — handled by the shared scrollFx dispatcher */
  function parallaxInit() { threadInit(); }

  /* Page-transition curtain on internal navigation (light) */
  function curtainNav() {
    var c = document.querySelector('.page-curtain');
    if (!c) {
      c = document.createElement('div'); c.className = 'page-curtain'; c.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 6; i++) { var s = document.createElement('i'); s.style.setProperty('--i', i); c.appendChild(s); }
      document.body.appendChild(c);
    }
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
    setTimeout(function () { c.classList.remove('go'); }, 1100);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-nav]');
    if (!a || reduced) return;
    curtainNav();
  });

  /* Confetti burst (Booking Success Confetti / Coupon Apply Burst /
     Confetti Physics Burst) — DOM pieces, transform+opacity only,
     gold/cream/black palette, silent under reduced-motion. */
  function confettiBurst(opts) {
    if (reduced || lowData) return;
    opts = opts || {};
    var n = opts.count || 42;
    var host = document.createElement('div');
    host.className = 'confetti-host'; host.setAttribute('aria-hidden', 'true');
    document.body.appendChild(host);
    var cols = ['#b69560', '#d4af6a', '#e9dcc0', '#111110', '#8f723f'];
    var cx = opts.x != null ? opts.x : window.innerWidth / 2;
    var cy = opts.y != null ? opts.y : window.innerHeight * 0.38;
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i');
      p.className = 'confetti-piece';
      var ang = Math.random() * Math.PI * 2;
      var dist = 90 + Math.random() * 260;
      var dx = Math.cos(ang) * dist;
      var dy = Math.sin(ang) * dist * 0.7 + 190 + Math.random() * 140;
      var rot = (Math.random() * 540 - 270).toFixed(0);
      var w = 6 + Math.random() * 6;
      p.style.left = cx + 'px'; p.style.top = cy + 'px';
      p.style.width = w + 'px'; p.style.height = (w * (0.5 + Math.random())) + 'px';
      p.style.background = cols[i % cols.length];
      if (i % 3 === 0) p.style.borderRadius = '50%';
      host.appendChild(p);
      if (p.animate) {
        p.animate([
          { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
          { transform: 'translate(calc(-50% + ' + (dx * 0.55).toFixed(0) + 'px), calc(-50% + ' + (dy * 0.35 - 70).toFixed(0) + 'px)) rotate(' + (rot * 0.5) + 'deg)', opacity: 1, offset: 0.45 },
          { transform: 'translate(calc(-50% + ' + dx.toFixed(0) + 'px), calc(-50% + ' + dy.toFixed(0) + 'px)) rotate(' + rot + 'deg)', opacity: 0 }
        ], { duration: 1250 + Math.random() * 650, easing: 'cubic-bezier(.22,.61,.21,1)', delay: Math.random() * 90, fill: 'forwards' });
      }
    }
    setTimeout(function () { host.remove(); }, 2300);
  }

  /* Site-wide sewing-thread scroll progress (Scroll Thread Progress /
     Progress Thread Fill) — gold thread fills as the page scrolls. */
  var progressOn = false;
  function scrollProgressInit() {
    if (progressOn || reduced) return;
    progressOn = true;
    var bar = document.createElement('div');
    bar.className = 'scroll-thread'; bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<i></i>';
    document.body.appendChild(bar);
    var fill = bar.firstChild;
    var ticking = false;
    function update() {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, (window.scrollY || 0) / max)) : 0;
      fill.style.transform = 'scaleX(' + p + ')';
      bar.classList.toggle('show', p > 0.004);
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; raf(update); } }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  }

  function init(scope) {
    scope = scope || document;
    try {
      document.documentElement.classList.add('js-anim');
      scrollProgressInit();
      if (lowData) document.documentElement.classList.add('low-data');
      if (reduced) document.documentElement.classList.add('no-anim');
      splitHeads(scope);
      revealInit(scope);
      magneticInit(scope);
      rippleInit(scope);
      tiltInit(scope);
      marqueeInit(scope);
      threadInit(scope);
      parallaxInit(scope);
      var dust = scope.querySelector('.hero-dust');
      if (dust) dustInit(dust);
      /* Count-up numbers (Savings Count Up / Delivery Estimate Count) */
      scope.querySelectorAll('[data-count]:not(.cnt-on)').forEach(function (el) {
        el.classList.add('cnt-on');
        var target = parseFloat(el.getAttribute('data-count')) || 0;
        if (!('IntersectionObserver' in window) || reduced) { el.textContent = target; return; }
        var ob = new IntersectionObserver(function (en) {
          if (!en[0].isIntersecting) return; ob.disconnect();
          var t0 = null;
          (function step(ts) {
            if (!t0) t0 = ts;
            var p = Math.min(1, (ts - t0) / 1300);
            el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
            if (p < 1) raf(step);
          })(performance.now());
        }, { threshold: 0.4 });
        ob.observe(el);
      });
    } catch (err) {
      /* fail open: remove animation gate so everything stays visible */
      document.documentElement.classList.remove('js-anim');
      document.documentElement.classList.add('no-anim');
      scope.querySelectorAll('.rv').forEach(function (el) { el.classList.add('in'); });
    }
  }

  window.ANIM = { init: init, odometer: odometer, curtainNav: curtainNav, confetti: confettiBurst, reduced: reduced, lowData: lowData };
})();
