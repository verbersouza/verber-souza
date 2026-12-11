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

/* Abas da demonstração "Do pedido à entrega" */
(function () {
  var tabs = document.querySelectorAll('.dm-tabs button');
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      tabs.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      document.querySelectorAll('.dm[data-i]').forEach(function (d) { d.hidden = d.dataset.i !== b.dataset.t; });
    });
  });
})();

/* Vídeo decorativo: só carrega e toca quando entra na tela; respeita "reduzir movimento" e economia de dados */
(function () {
  var v = document.querySelector('.vband video');
  if (!v) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saver = navigator.connection && navigator.connection.saveData;
  if (reduce || saver || !('IntersectionObserver' in window)) return;   // fica só a capa
  var loaded = false;
  new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        if (!loaded) { v.src = v.dataset.src; loaded = true; }
        var p = v.play(); if (p && p.catch) p.catch(function () {});
      } else if (loaded) { v.pause(); }
    });
  }, { threshold: 0.25 }).observe(v);
})();
