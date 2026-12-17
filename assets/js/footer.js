/* Dola Fashion v4 — footer (renders into #footer) + back-to-top + newsletter */
(function () {
  'use strict';
  function esc(s) {
    if (typeof window.esc === 'function') return window.esc(s);
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* Base fallback derived from this script's own URL, so links and the logo
     are correct even if render() runs before app.js defines window.B. */
  var SCRIPT_BASE = (function () {
    try {
      var s = document.currentScript || document.querySelector('script[src*="assets/js/footer.js"]');
      var src = s && s.getAttribute('src');
      if (src) {
        var abs = new URL(src, window.location.href);
        return abs.pathname.replace(/assets\/js\/footer\.js.*$/, '');
      }
    } catch (e) { /* fall through */ }
    return '/';
  })();
  function B(p) {
    if (typeof window.B === 'function') return window.B(p);
    if (!p || p.charAt(0) === '#') return SCRIPT_BASE + p;
    return SCRIPT_BASE + String(p).replace(/^\//, '');
  }
  function toast(title, msg) {
    if (typeof window.toast === 'function') return window.toast(title, msg);
    var stack = document.querySelector('.toast-stack');
    if (!stack) { stack = document.createElement('div'); stack.className = 'toast-stack'; document.body.appendChild(stack); }
    var t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = '<span class="t-check"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M4 12.5l5 5L20 6.5" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg></span><div><b></b><p></p></div><span class="t-bar"></span>';
    t.querySelector('b').textContent = title; t.querySelector('p').textContent = msg || '';
    stack.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, 3600);
  }
  var D = window.DOLA || {};
  var outlet = D.OUTLET || (D.outlet) || { name: 'Dola Fashion flagship outlet', place: 'Jamuna Future Park, Kuril, Dhaka', hours: 'Daily 11:00 AM – 8:00 PM' };
  var phone = D.PHONE || D.phone || '+880 1892-580609';
  var tel = D.TEL || D.tel || 'tel:+8801892580609';

  var shop = [['Three Piece', 'shop/?cat=Three%20Piece'], ['Two Piece', 'shop/?q=Two-Piece'], ['Kurti', 'shop/?cat=Kurti'], ['Bridal', 'shop/?cat=Custom%20Outfits'], ['Accessories', 'shop/?cat=Accessories'], ['All pieces', 'shop/']];
  var explore = [['Our story', 'our-story/'], ['Designs', 'designs/'], ['Try the Look', '#look'], ['Pick a Fabric', '#fabric'], ['The Rack', '#rack'], ['Journal', 'blog/']];
  var support = [['Book a fitting', 'book/'], ['Measure guide', 'measure-guide/'], ['Track order', 'tracking/'], ['FAQ', 'faq/'], ['Contact', 'contact/'], ['Outlet', 'outlet/']];
  var legal = [['Delivery & returns', 'delivery-policy/'], ['Privacy & terms', 'privacy/'], ['Gift cards', 'gift-cards/'], ['FAQ', 'faq/'], ['Wishlist', 'account/wishlist/']];
  function col(title, links) {
    return '<nav class="foot-col" aria-label="' + esc(title) + '"><h4>' + esc(title) + '</h4>' +
      links.map(function (l) { return '<a href="' + esc(B(l[1])) + '" data-nav>' + esc(l[0]) + '</a>'; }).join('') + '</nav>';
  }

  function render() {
    var mount = document.getElementById('footer');
    if (!mount) return;
    mount.innerHTML =
      '<footer class="site-footer">' +
      '<div class="foot-ghost" aria-hidden="true">DOLA</div>' +
      '<div class="wrap foot-top">' +
        '<div class="foot-grid">' +
          '<div>' +
            '<img class="foot-logo" src="' + esc(B('assets/img/dola-logo-transparent.png')) + '" alt="Dola Fashion" width="220" height="64" loading="lazy">' +
            '<p class="foot-tag">Cut to your measure, <span class="accent">worn</span> with pride.</p>' +
            '<p class="foot-blurb">Women\u2019s three-piece, two-piece, kurti and bridal outfits, measured at home by female staff and stitched in Dhaka.</p>' +
            '<p class="mt-16"><a href="' + esc(tel) + '" class="foot-phone">' + esc(phone) + '</a><br><span class="foot-addr">' + esc(outlet.place) + ' \u00b7 ' + esc(outlet.hours) + '</span></p>' +
          '</div>' +
          col('Shop', shop) + col('Explore', explore) + col('Support', support) + col('Legal', legal) +
        '</div>' +
        '<div class="foot-news foot-news-wrap">' +
          '<h4 class="foot-h4">The Dola letter</h4>' +
          '<p>New fabrics, Eid slots and fitting days \u2014 once in a while, never noisy. Demo newsletter: nothing is sent anywhere yet.</p>' +
          '<form class="news-form" id="news-form" novalidate>' +
            '<span aria-hidden="true"><label class="hp" for="news-hp">Leave this empty</label><input class="hp" id="news-hp" name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true"></span>' +
            '<input class="input" id="news-email" name="email" type="email" maxlength="120" placeholder="Your email address" aria-label="Email address" aria-describedby="news-err" required>' +
            '<button class="btn btn-gold" type="submit">Join the letter</button>' +
          '</form>' +
          '<small class="news-err" id="news-err" role="alert"></small>' +
        '</div>' +
      '</div>' +
      '<div class="wrap foot-bottom">' +
        '<span>\u00a9 ' + new Date().getFullYear() + ' Dola Fashion. Demo website \u2014 prices, reviews and outlet details are demo data; orders and payments are simulated.</span>' +
        '<span><a href="' + esc(B('privacy/')) + '" data-nav>Privacy</a> \u00b7 <a href="' + esc(B('delivery-policy/')) + '" data-nav>Delivery</a> \u00b7 <a href="' + esc(B('faq/')) + '" data-nav>FAQ</a></span>' +
      '</div>' +
      '</footer>';

    var form = document.getElementById('news-form');
    var busy = false;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var hp = document.getElementById('news-hp');
      if (hp && hp.value) return; /* honeypot: silent drop */
      var email = document.getElementById('news-email');
      var errEl = document.getElementById('news-err');
      var v = (email.value || '').trim().toLowerCase();
      function setErr(msg) {
        if (errEl) errEl.textContent = msg;
        email.setAttribute('aria-invalid', msg ? 'true' : 'false');
        email.classList.toggle('err', !!msg);
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
        setErr('Please enter a complete email address, like name@example.com.');
        email.classList.remove('err'); void email.offsetWidth; email.classList.add('err');
        email.focus(); return;
      }
      setErr('');
      busy = true;
      var already = false;
      try {
        var list = [];
        try { list = JSON.parse(localStorage.getItem('dola-v4-newsletter') || '[]'); } catch (err) { list = []; }
        if (Array.isArray(list)) {
          if (list.indexOf(v) === -1) { list.push(v); localStorage.setItem('dola-v4-newsletter', JSON.stringify(list.slice(-200))); }
          else already = true;
        }
      } catch (err) { /* storage optional */ }
      if (already) toast('Already on the list', 'This email is already subscribed (demo).');
      else toast('You are on the list', 'Demo only \u2014 no email was sent. Thank you for joining.');
      email.value = '';
      setTimeout(function () { busy = false; }, 600);
    });
  }

  function backTop() {
    var btn = document.createElement('button');
    btn.className = 'back-top'; btn.type = 'button';
    btn.setAttribute('aria-label', 'Back to top');
    btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    document.body.appendChild(btn);
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () { ticking = false; btn.classList.toggle('show', (window.scrollY || 0) > 700); });
    }, { passive: true });
    btn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: (window.DolaCore && window.DolaCore.prefersReducedMotion && window.DolaCore.prefersReducedMotion()) ? 'auto' : 'smooth' }); });
  }

  /* Do not self-render on load: app.js defines window.B first and then calls
     renderFooter(). Rendering earlier would use fallback URLs and could
     404 the footer logo on deep routes. The script-URL base above stays as
     a safety net if renderFooter is ever called standalone. */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', backTop);
  else backTop();
  window.renderFooter = render;
})();
