// Uhuru Limited site scripts. The page is complete without them; each block only adds motion or convenience.

document.getElementById('year').textContent = new Date().getFullYear();

// Hero line art: thin lines fanning out from a point off-screen, drawn on canvas.
// They wave gently all the time and the whole fan rotates as the page scrolls.
(function () {
  var cv = document.querySelector('canvas.hero-art');
  if (!cv || !cv.getContext || !window.requestAnimationFrame) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var rad = Math.PI / 180, SEG = 28, N = 150, BW = 1440, BH = 700, MAX_ROT = 0.6;
  var ctx = cv.getContext('2d'), W = 0, H = 0, k = 1, ox = 0;
  var rot = 0, rotTarget = 0, wave = 0, visible = true, prev = null;
  function size() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    k = Math.max(W / BW, H / BH); ox = W - BW * k;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 1;
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < N; i++) {
      var u = i / (N - 1);
      // Origin beyond the top-right corner; the fan is wider than the view so it can rotate.
      var ga = (50 + 170 * u) * rad - rot, gb = (80 + 150 * u) * rad - rot;
      var px = 1580 + 160 * Math.cos(ga), py = -150 + 160 * Math.sin(ga);
      var dx = 1180 + 1650 * Math.cos(gb) - px, dy = -140 + 1650 * Math.sin(gb) - py;
      var len = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / len, ny = dx / len;
      // A light tint of the Uhuru navy.
      ctx.strokeStyle = 'rgba(169,203,224,' + (0.16 + 0.5 * Math.sin(Math.PI * u)).toFixed(3) + ')';
      ctx.beginPath();
      for (var j = 0; j <= SEG; j++) {
        var s = j / SEG;
        // Slight wave across the line, pinned at both ends.
        var off = 9 * Math.sin(Math.PI * s) * Math.sin(s * 2.2 * Math.PI * 2 + u * 5 - wave);
        var x = ox + (px + dx * s + nx * off) * k, y = (py + dy * s + ny * off) * k;
        if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
  function frame(ms) {
    if (prev === null) prev = ms;
    wave += Math.min(ms - prev, 100) / 1000 * 0.35; prev = ms;
    rot += (rotTarget - rot) * 0.08;
    draw();
    if (visible) requestAnimationFrame(frame); else prev = null;
  }
  function onScroll() { rotTarget = Math.min(MAX_ROT, window.pageYOffset * 0.0008); }
  size(); draw();
  window.addEventListener('resize', function () { size(); draw(); });
  if (still) return;
  onScroll(); rot = rotTarget;
  window.addEventListener('scroll', onScroll, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      var now = e[0].isIntersecting;
      if (now && !visible) { visible = true; requestAnimationFrame(frame); }
      visible = now;
    }).observe(cv);
  }
  requestAnimationFrame(frame);
})();

// Route map: routes draw out from Hong Kong one at a time as the map scrolls into view,
// in the order of the country list, and the dotted factory route flows with the scroll.
(function () {
  var map = document.querySelector('.route-map'), list = document.querySelector('#europe .markets');
  if (!map || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var arcs = [].slice.call(map.querySelectorAll('.map-arcs path'));
  var dots = [].slice.call(map.querySelectorAll('.map-dots circle')).slice(0, arcs.length);
  var labels = [].slice.call(map.querySelectorAll('.map-labels text')).slice(0, arcs.length);
  var main = map.querySelector('.map-main');
  arcs.forEach(function (a) { a.setAttribute('pathLength', '1'); a.style.strokeDasharray = '1'; });
  var ORDER = list ? [].slice.call(list.children).map(function (li) { return li.textContent.trim(); }) : [];
  var slot = arcs.map(function (a, i) { var k = labels[i] ? ORDER.indexOf(labels[i].textContent.trim()) : -1; return k < 0 ? i : k; });
  var ticking = false;
  function update() {
    ticking = false;
    var r = map.getBoundingClientRect(), vh = window.innerHeight;
    // 0 when the map's top is a little inside the screen, 1 after a short further scroll.
    var p = Math.max(0, Math.min(1, (vh * 0.9 - r.top) / (vh * 0.42)));
    arcs.forEach(function (a, i) {
      var q = Math.max(0, Math.min(1, p * arcs.length - slot[i]));
      a.style.strokeDashoffset = (1 - q).toFixed(3);
      var o = Math.max(0, Math.min(1, (q - 0.7) / 0.3)).toFixed(2);
      if (dots[i]) dots[i].style.opacity = o;
      if (labels[i]) labels[i].style.opacity = o;
    });
    if (main) main.style.strokeDashoffset = (-window.pageYOffset * 0.12).toFixed(1);
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// Route map: pointing at a country (in the list or on the map) lights it up in the list
// and redraws its route on the map.
(function () {
  var map = document.querySelector('.route-map'), list = document.querySelector('#europe .markets');
  if (!map || !list) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var arcs = [].slice.call(map.querySelectorAll('.map-arcs path'));
  var dots = [].slice.call(map.querySelectorAll('.map-dots circle')).slice(0, arcs.length);
  var labels = [].slice.call(map.querySelectorAll('.map-labels text')).slice(0, arcs.length);
  var items = {}, index = {}, running = [];
  [].slice.call(list.children).forEach(function (li) { items[li.textContent.trim()] = li; });
  labels.forEach(function (l, i) { index[l.textContent.trim()] = i; });
  function set(name, on) {
    var li = items[name], i = index[name];
    if (li) li.classList.toggle('on', on);
    if (i === undefined) return;
    arcs[i].classList.toggle('hot', on); dots[i].classList.toggle('hot', on); labels[i].classList.toggle('hot', on);
    if (still || !arcs[i].animate) return;
    // While pointed at, the route keeps drawing from Hong Kong out to the country.
    if (running[i]) { running[i].cancel(); running[i] = null; }
    if (on) {
      if (!arcs[i].hasAttribute('pathLength')) { arcs[i].setAttribute('pathLength', '1'); arcs[i].style.strokeDasharray = '1'; }
      running[i] = arcs[i].animate(
        [{ strokeDashoffset: 1 }, { strokeDashoffset: 0, offset: 0.7 }, { strokeDashoffset: 0 }],
        { duration: 1100, easing: 'ease-out', iterations: Infinity });
    }
  }
  function bind(el, name) {
    el.addEventListener('mouseenter', function () { set(name, true); });
    el.addEventListener('mouseleave', function () { set(name, false); });
    el.addEventListener('focus', function () { set(name, true); });
    el.addEventListener('blur', function () { set(name, false); });
  }
  Object.keys(items).forEach(function (name) { items[name].tabIndex = 0; bind(items[name], name); });
  labels.forEach(function (l, i) { var name = l.textContent.trim(); bind(l, name); bind(dots[i], name); });
})();

// Mobile menu
(function () {
  var btn = document.querySelector('.menu-btn'), header = document.querySelector('.site-header');
  if (!btn) return;
  function set(open) { header.classList.toggle('nav-open', open); btn.setAttribute('aria-expanded', open); btn.lastChild.textContent = open ? 'Close' : 'Menu'; }
  btn.addEventListener('click', function () { set(!header.classList.contains('nav-open')); });
  document.querySelectorAll('#site-nav a').forEach(function (a) { a.addEventListener('click', function () { set(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
})();

// Enquiry form: posts to Formspree once a real form ID is set, otherwise opens a pre-filled email.
(function () {
  var form = document.getElementById('enquiry');
  if (!form) return;
  var EMAIL = 'info@uhuru.ltd';
  var product = new URLSearchParams(location.search).get('product');
  if (product) {
    document.getElementById('f-product').value = product;
    document.getElementById('f-message').value = 'We are looking for: ' + product;
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = document.getElementById('f-error'), ok = document.getElementById('f-ok');
    var required = ['f-company', 'f-email', 'f-country', 'f-role'].map(function (id) { return document.getElementById(id); });
    var bad = required.filter(function (el) { return !el.value || (el.type === 'email' && !el.checkValidity()); });
    required.forEach(function (el) { el.classList.toggle('invalid', bad.indexOf(el) !== -1); });
    err.hidden = bad.length === 0;
    if (bad.length) { bad[0].focus(); return; }
    var data = new FormData(form);
    var endpoint = form.getAttribute('data-endpoint') || '';
    if (endpoint && endpoint.indexOf('YOUR_FORM_ID') === -1) {
      var btn = form.querySelector('button[type="submit"]');
      document.getElementById('f-subject').value = 'Uhuru website enquiry from ' + data.get('company');
      data = new FormData(form);
      btn.disabled = true; btn.textContent = 'Sending…'; ok.hidden = true;
      fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error(); ok.textContent = 'Thank you. We have received your enquiry and will reply within one business day.'; ok.hidden = false; form.reset(); })
        .catch(function () { err.textContent = 'Sending failed. Please email us at ' + EMAIL + '.'; err.hidden = false; })
        .then(function () { btn.disabled = false; btn.textContent = 'Send enquiry'; });
      return;
    }
    var lines = ['Company: ' + data.get('company'), 'Email: ' + data.get('email'), 'Country: ' + data.get('country'), 'Type: ' + data.get('role')];
    lines.push('', data.get('message') || '');
    location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Enquiry from ' + data.get('company')) + '&body=' + encodeURIComponent(lines.join('\n'));
    ok.hidden = false;
  });
})();

// Fade sections in as they scroll into view. Without JS, or with reduced motion, everything is simply visible.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('js-reveal');
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
}
