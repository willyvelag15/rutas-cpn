/* Insignias de marca, emojis por tema y números animados (29-nov-2026).
   Las insignias son propias (círculo con el color de la marca e iniciales), no los logotipos registrados.
   Para quitarlo: borrar la línea de marcas.js en index.html. */
(function () {
  const M = [
    ['AMSTEL ULTRA', 'AU', '#0B2D5B', '#fff'], ['ULTRA', 'AU', '#0B2D5B', '#fff'],
    ['TECATE LIGHT', 'TL', '#9AA3AE', '#7A0C1E'], ['TECATE', 'T', '#C8102E', '#fff'],
    ['DOS EQUIS', 'XX', '#1E5631', '#F2C94C'], ['XX', 'XX', '#1E5631', '#F2C94C'],
    ['AMSTEL', 'A', '#B5121B', '#fff'], ['MILLER', 'M', '#0A3161', '#F2C94C'],
    ['INDIO', 'I', '#8B4513', '#F5DEB3'], ['SOL', 'S', '#F4C20D', '#7A4B00'],
    ['SUPERIOR', 'SP', '#D62828', '#FFE08A'], ['STRONGBOW', 'SB', '#4E9A2B', '#fff'],
    ['HEINEKEN', 'H', '#0B7A3E', '#fff'], ['CARTA BLANCA', 'CB', '#F3F4F6', '#B91C1C'],
    ['NOCHE BUENA', 'NB', '#7F1D1D', '#FDE68A'], ['BOHEMIA', 'B', '#1F2937', '#E5C07B']
  ];
  const variantes = (n) => { const t = n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()); return t === n ? [n] : [n, t]; };
  const TODAS = [];
  M.forEach((m) => variantes(m[0]).forEach((v) => TODAS.push([v, m])));
  TODAS.sort((a, b) => b[0].length - a[0].length);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const RX = new RegExp('(^|[^A-Za-zÁÉÍÓÚÑáéíóúñ])(' + TODAS.map((x) => esc(x[0])).join('|') + ')(?![A-Za-zÁÉÍÓÚÑáéíóúñ])');
  const DE = new Map(TODAS);
  const SALTAR = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'SELECT', 'TITLE', 'CODE']);

  function insignia(m) {
    const s = document.createElement('span');
    s.className = 'mk'; s.setAttribute('aria-hidden', 'true'); s.textContent = m[1];
    s.style.background = m[2]; s.style.color = m[3];
    if (m[1].length > 1) s.classList.add('mk2');
    return s;
  }
  function marcar(raiz) {
    if (!raiz) return;
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || SALTAR.has(p.tagName) || p.closest('svg,.mk,.leaflet-container,[contenteditable]')) return NodeFilter.FILTER_REJECT;
        return RX.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodos = []; let n; while ((n = w.nextNode())) nodos.push(n);
    nodos.forEach((t) => {
      let nodo = t, guard = 0;
      while (nodo && guard++ < 20) {
        const m = RX.exec(nodo.nodeValue); if (!m) break;
        const ini = m.index + m[1].length, txt = m[2];
        const marca = ini > 0 ? nodo.splitText(ini) : nodo;
        const resto = marca.splitText(txt.length);
        let prev = marca.previousSibling; while (prev && prev.nodeType === 3 && !prev.nodeValue.trim()) prev = prev.previousSibling;
        if (!(prev && prev.classList && prev.classList.contains('mk'))) marca.parentNode.insertBefore(insignia(DE.get(txt)), marca);
        nodo = resto;
      }
    });
  }

  // Emojis por tema en títulos, secciones y bloques
  const EMO = [
    [/por resolver/i, '🔥'], [/hallazgo/i, '🔎'], [/qué hacer/i, '✅'], [/decisiones/i, '🎯'], [/hectolitros|venta(s)?\b/i, '🍺'],
    [/quién vendió/i, '🏆'], [/esta semana|^semana/i, '🗓️'], [/este mes|planear/i, '📅'], [/envase/i, '📦'], [/fondeo|liquidaci/i, '💵'],
    [/margen|utilidad|dinero/i, '💰'], [/^bono\b|bono de/i, '🏅'], [/bonificaci/i, '🎁'], [/recorrido/i, '🚚'], [/flotilla|camion/i, '🚛'],
    [/mapa/i, '🗺️'], [/inventario|almacén|bodega|abasto/i, '🏬'], [/motum|cámara/i, '📹'], [/pronóstico/i, '📈'], [/ticket/i, '🧾'],
    [/meta|cumplimiento/i, '🎯'], [/producto/i, '🍻'], [/canal/i, '🛒'], [/oportunidad/i, '💡'], [/cliente/i, '🏪'], [/tarea/i, '📋'],
    [/verificaci/i, '📞'], [/temporada/i, '🌡️'], [/vendedor/i, '🧑‍💼'], [/cierre/i, '🏁'], [/empresa/i, '🏢'], [/presentaci/i, '📊'],
    [/^hoy$|hoja del día/i, '☀️'], [/rutas?\b|ruta por ruta/i, '🛣️'], [/año/i, '📆']
  ];
  const emojiDe = (t) => { const e = EMO.find((x) => x[0].test(t)); return e ? e[1] : ''; };
  function emojis() {
    document.querySelectorAll('.card > h3, .card > h4, .g2-bh h2, .g2-s, #persona .pp-t h3, #persona .pp-l h3, #persona .pp-menu button span').forEach((h) => {
      if (h.dataset.emo) return;
      const e = emojiDe(h.textContent.trim()); h.dataset.emo = '1'; if (!e) return;
      const s = document.createElement('span'); s.className = 'emo'; s.setAttribute('aria-hidden', 'true'); s.textContent = e;
      h.prepend(s);
    });
    const tt = document.getElementById('top-tit');
    if (tt) { const e = emojiDe(tt.textContent.replace(/^\S+\s/, '')); tt.dataset.e = e; }
  }

  // Números grandes que "cuentan" al aparecer
  function contar(el) {
    if (el.dataset.anim) return; const txt = el.textContent.trim(); if (el.dataset.contado === txt) return;
    const m = txt.match(/^([^\d-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/); if (!m) return;
    const fin = parseFloat(m[2].replace(/,/g, '')); if (!isFinite(fin) || Math.abs(fin) < 2) { el.dataset.contado = txt; return; }
    const dec = (m[2].split('.')[1] || '').length, coma = m[2].includes(',');
    const fmt = (v) => m[1] + (coma ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec)) + m[3];
    el.dataset.contado = txt; el.dataset.anim = '1'; const t0 = performance.now(), dur = 700;
    const paso = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(fin * e); if (k < 1) requestAnimationFrame(paso); else { el.textContent = txt; delete el.dataset.anim; } };
    requestAnimationFrame(paso);
  }
  function numeros() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('section:not([hidden]) .ht b, #persona .pp-kpi b').forEach((b) => { if (b.offsetParent) contar(b); });
  }

  let pend = false;
  function todo() {
    pend = false; obs.disconnect();
    try { marcar(document.getElementById('dash-root')); marcar(document.getElementById('persona')); emojis(); numeros(); }
    finally { obs.observe(document.body, { subtree: true, childList: true, characterData: true }); }
  }
  const obs = new MutationObserver((ms) => { if (ms.every((x) => { const e = x.target.nodeType === 1 ? x.target : x.target.parentElement; return e && e.closest && e.closest('[data-anim]'); })) return; if (!pend) { pend = true; setTimeout(todo, 250); } });
  obs.observe(document.body, { subtree: true, childList: true, characterData: true });
  setTimeout(todo, 300);
})();
