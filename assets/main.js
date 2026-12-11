/* Tema, digitação, entrada das seções e faixa deslizante. */
(function () {
  const root = document.documentElement;

  // Tema: segue o sistema até o visitante escolher; a escolha fica só neste navegador.
  const dark = () =>
    root.dataset.theme
      ? root.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
  document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
    const next = dark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  // Movimento (digitação, entrada das seções, faixa deslizante). Desligado com "reduzir movimento".
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('motion');

    const typeEl = document.querySelector('[data-type]');
    if (typeEl) {
      const full = typeEl.textContent ?? '';
      typeEl.textContent = '';
      let i = 0;
      const timer = setInterval(() => {
        typeEl.textContent = full.slice(0, ++i);
        if (i >= full.length) clearInterval(timer);
      }, 32);
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.querySelectorAll('[data-reveal]').forEach((r, i) => {
            r.style.transitionDelay = 250 + i * 120 + 'ms';
            r.classList.add('in');
          });
          io.unobserve(e.target);
        }
      },
      { threshold: 0.15 },
    );
    document.querySelectorAll('section.sec').forEach((s) => io.observe(s));

    const tracks = [...document.querySelectorAll('[data-track]')];
    tracks.forEach((t) => (t.parentElement.style.overflowX = 'hidden'));
    const tick = () => {
      for (const t of tracks) {
        const half = t.scrollWidth / 2;
        if (!half) continue;
        const x = ((((innerHeight - t.getBoundingClientRect().top) * 0.6) % half) + half) % half;
        t.style.transform = `translateX(${-x}px)`;
      }
      requestAnimationFrame(tick);
    };
    tick();
  }
})();

/* Copiar e-mail (com alternativa para navegadores sem Clipboard API) */
(function () {
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.dataset.copy, old = b.textContent;
      var done = function () { b.textContent = b.dataset.done; setTimeout(function () { b.textContent = old; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(done, function () { fallback(t); done(); });
      } else { fallback(t); done(); }
    });
  });
  function fallback(t) {
    var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta);
  }
})();

/* Áreas de atuação: no desktop a rolagem troca a frente (a seção fica presa na tela); no celular e com "reduzir movimento" valem as abas */
(function () {
  var sec = document.getElementById('atuacao'), root = sec && sec.querySelector('.fr');
  if (!root) return;
  var stage = root.querySelector('.fr-stage'), panels = [].slice.call(root.querySelectorAll('.fr-panel')), tabs = [].slice.call(root.querySelectorAll('.fr-tab'));
  var n = panels.length, cur = 0, mql = matchMedia('(min-width: 901px) and (prefers-reduced-motion: no-preference)');
  function show(i, dir) {
    if (i === cur) return;
    stage.setAttribute('data-dir', dir || (i > cur ? 'fwd' : 'back'));
    cur = i;
    panels.forEach(function (p, k) { p.classList.toggle('on', k === i); });
    tabs.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i ? 0 : -1; });
  }
  function span() { return Math.max(1, sec.offsetHeight - window.innerHeight); }
  function onScroll() {
    if (!sec.classList.contains('scrolly')) return;
    var p = Math.min(1, Math.max(0, -sec.getBoundingClientRect().top / span()));
    show(Math.min(n - 1, Math.floor(p * n)));
  }
  function mode() { sec.classList.toggle('scrolly', mql.matches); sec.style.setProperty('--n', n); onScroll(); }
  function goTab(i, focus) {
    if (sec.classList.contains('scrolly')) {
      var top = sec.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + (i + 0.5) / n * span(), behavior: 'smooth' });
    } else show(i);
    if (focus) tabs[i].focus();
  }
  tabs.forEach(function (b, k) {
    b.addEventListener('click', function () { goTab(k); });
    b.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); goTab((cur + 1) % n, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTab((cur + n - 1) % n, true); }
    });
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', mode);
  if (mql.addEventListener) mql.addEventListener('change', mode);
  mode();
})();

/* Shader de caracteres atrás do título: nuvem sutil desenhada em código (sem vídeo). Acende perto do mouse, acompanha o tema, para com "reduzir movimento" ou economia de dados e quando sai da tela */
(function () {
  var cv = document.querySelector('.hero-fx');
  if (!cv || !cv.getContext) return;
  var host = cv.parentNode.parentNode, ctx = cv.getContext('2d');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saver = navigator.connection && navigator.connection.saveData;
  var still = reduce || saver || !('IntersectionObserver' in window);
  var RAMP = ' .·:+*=#%&§¶$@'.split('');   // só símbolos: nada de letras formando palavra
  var W, H, dpr, cell, cw, ch, cols, rows, vis = true, raf = 0, last = 0, mouse = { x: -999, y: -999 };
  var ink = [242, 242, 238], GAIN = 0.42;

  function hash(x, y, z) { var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
  function sm(t) { return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function vnoise(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = sm(x - xi), v = sm(y - yi), w = sm(z - zi);
    return lerp(lerp(lerp(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), lerp(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
                lerp(lerp(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), lerp(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w);
  }
  function fbm(x, y, z) { return vnoise(x, y, z) * 0.55 + vnoise(x * 2.1, y * 2.1, z * 1.3) * 0.3 + vnoise(x * 4.3, y * 4.3, z * 1.7) * 0.15; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hex(c) { var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((c || '').trim()); if (!m) return null; var h = m[1]; if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }

  function theme() {
    var cs = getComputedStyle(document.documentElement);
    ink = hex(cs.getPropertyValue('--ink')) || ink;
  }
  function size() {
    var r = cv.getBoundingClientRect(); W = Math.round(r.width); H = Math.round(r.height);
    if (!W || !H) return false;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    cell = 11; cw = cell * 0.6; ch = cell * 1.4; cols = Math.floor(W / cw); rows = Math.floor(H / ch);
    theme(); return true;
  }
  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.font = '500 ' + cell + 'px "JetBrains Mono", ui-monospace, monospace'; ctx.textBaseline = 'top';
    var mx = mouse.x / cw, my = mouse.y / ch, tick = Math.floor(t * 1.6);
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
      var nx = i / cols, ny = j / rows;
      var f = fbm(nx * 2.2 + t * 0.04, ny * 1.9 - t * 0.028, t * 0.07);
      /* cobre a coluna toda, de ponta a ponta, esmaecendo só nas bordas */
      var edge = smooth(0.0, 0.1, nx) * smooth(1.0, 0.82, nx) * smooth(0.0, 0.1, ny) * smooth(1.0, 0.9, ny);
      var b = clamp((f - 0.22) * 2.4, 0, 1) * edge;
      var dm = Math.hypot(i - mx, (j - my) * 1.9); if (dm < 9) b += (1 - dm / 9) * 0.45 * (b > 0.04 ? 1 : 0.5);
      b = clamp(b, 0, 1);
      var x = i * cw, y = j * ch;
      if (b < 0.06) { if (i % 3 === 0 && j % 2 === 0) { ctx.fillStyle = 'rgba(' + ink + ',0.08)'; ctx.fillText('·', x, y); } continue; }
      var idx = clamp(Math.floor(b * 0.72 * (RAMP.length - 1) + (hash(i, j, tick) < 0.1 ? -1 : 0)), 1, RAMP.length - 1);
      ctx.fillStyle = 'rgba(' + ink + ',' + (0.1 + b * 0.9) * GAIN + ')';
      ctx.fillText(RAMP[idx], x, y);
    }
  }
  function loop(ts) { raf = 0; if (!vis) return; if (ts - last > 33) { last = ts; draw(ts / 1000); } raf = requestAnimationFrame(loop); }
  function init() {
    if (!size()) return; draw(2.5);
    if (still) return;
    new IntersectionObserver(function (e) { vis = e[0].isIntersecting; if (vis && !raf) raf = requestAnimationFrame(loop); }, { threshold: 0.01 }).observe(cv);
    raf = requestAnimationFrame(loop);
    host.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    host.addEventListener('pointerleave', function () { mouse.x = mouse.y = -999; });
  }
  function redraw() { if (W) { theme(); draw(still ? 2.5 : performance.now() / 1000); } }
  new ResizeObserver(function () { if (size()) draw(still ? 2.5 : performance.now() / 1000); }).observe(cv);
  new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
  (document.fonts && document.fonts.load ? document.fonts.load('500 12px "JetBrains Mono"').catch(function () {}) : Promise.resolve()).then(init);
})();
