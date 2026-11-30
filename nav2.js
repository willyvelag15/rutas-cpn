/* Diseño v2 (29-nov-2026): navegación por grupos + Hoy acomodado por bloques.
   No cambia datos ni cálculos: los botones nuevos solo "presionan" los del menú anterior (que queda oculto).
   Para regresar: quitar nav2.js y tema-v2.css de index.html. */
(function () {
  const side = document.getElementById('side');
  const main = document.querySelector('.main');
  if (!side || !main) return;
  document.documentElement.classList.add('v2');

  const ICON = {
    Inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    Ventas: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
    Clientes: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    Dinero: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1.2-1.7-2-3-2-1.7 0-3 1-3 2.3 0 3 6 1.7 6 4.7 0 1.3-1.3 2.3-3 2.3-1.4 0-2.6-.8-3-2M12 6v1.5M12 16.5V18"/>',
    'Operación': '<path d="M2 16V6h11v10M13 9h4.5l3.5 4v3h-8"/><circle cx="6" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    Equipo: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>'
  };
  const MAPA = { Resumen: 'Inicio', Ventas: 'Ventas', Mercado: 'Clientes', Dinero: 'Dinero', 'Operación': 'Operación', Equipo: 'Equipo' };
  const COLOR = { Inicio: '#111827', Ventas: '#2D5BFF', Clientes: '#7A4DFF', Dinero: '#0F9F5A', 'Operación': '#F2600C', Equipo: '#0E9AA7' };
  const ORDEN = ['Inicio', 'Ventas', 'Clientes', 'Dinero', 'Operación', 'Equipo'];

  const grupos = {};
  side.querySelectorAll('.side-g').forEach((g) => {
    const p = g.querySelector('p'); const n = MAPA[(p && p.textContent.trim()) || ''] || (p && p.textContent.trim());
    if (!n) return;
    const items = [...g.querySelectorAll('button[data-vista]')].map((b) => ({ v: b.getAttribute('data-vista'), t: (b.querySelector('span') || b).textContent.trim(), b }));
    grupos[n] = (grupos[n] || []).concat(items);
  });
  const lista = ORDEN.filter((n) => grupos[n] && grupos[n].length);
  side.querySelectorAll('.side-g').forEach((g) => { const p = g.querySelector('p'); const n = MAPA[(p && p.textContent.trim()) || '']; if (n) { g.style.setProperty('--c', n === 'Inicio' ? '#3B82F6' : COLOR[n]); if (p) p.textContent = n; } });
  const grupoDe = (v) => lista.find((n) => grupos[n].some((i) => i.v === v));
  const ultimo = {};

  const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const svg = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[n] + '</svg>';

  // Barra de grupos (escritorio) y barra inferior (celular)
  const barra = mk('nav', 'g2-grupos'); barra.setAttribute('aria-label', 'Grupos');
  const tab = mk('nav', 'g2-tab'); tab.setAttribute('aria-label', 'Grupos');
  const secs = mk('div', 'g2-secs'); secs.setAttribute('role', 'tablist');
  lista.forEach((n) => {
    [barra, tab].forEach((cont) => {
      const b = mk('button', 'g2-g', svg(n) + '<span>' + n + '</span>');
      b.type = 'button'; b.dataset.g = n; b.style.setProperty('--c', COLOR[n]);
      b.addEventListener('click', () => {
        const it = grupos[n].find((i) => i.v === ultimo[n]) || grupos[n][0];
        it.b.click(); window.scrollTo({ top: 0 });
      });
      cont.append(b);
    });
  });

  const top = main.querySelector('.topbar');
  if (top) {
    top.after(barra); barra.after(secs);
    const foot = side.querySelector('.side-foot'); if (foot) { foot.classList.add('g2-foot'); top.append(foot); }
  }
  (document.getElementById('app') || document.body).append(tab);

  function pintar() {
    const act = side.querySelector('button[data-vista][aria-pressed="true"]');
    const v = act ? act.getAttribute('data-vista') : 'hoy';
    const n = grupoDe(v) || 'Inicio';
    ultimo[n] = v;
    document.documentElement.style.setProperty('--gc', COLOR[n]);
    document.querySelectorAll('.g2-g').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === n)));
    secs.innerHTML = '';
    grupos[n].forEach((i) => {
      const c = mk('button', 'g2-s', i.t); c.type = 'button'; c.setAttribute('role', 'tab');
      c.setAttribute('aria-selected', String(i.v === v));
      c.addEventListener('click', () => { i.b.click(); });
      secs.append(c);
    });
    secs.hidden = grupos[n].length < 2;
    const sel = secs.querySelector('[aria-selected="true"]'); if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  new MutationObserver(() => { pintar(); setTimeout(() => { try { ajustar(); } catch (e) {} }, 50); }).observe(side, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  pintar();


  // El resumen (tarjeta oscura) siempre va primero en cada sección
  document.querySelectorAll('section[data-vista-sec]').forEach((sec) => {
    const h = sec.querySelector(':scope > .cpn-hero'); if (h && sec.firstElementChild !== h) sec.prepend(h);
    if (h) h.style.marginBottom = '16px';
  });
  // La barra de grupos se pega justo debajo de la barra de arriba, mida lo que mida
  const ajustar = () => { if (top) { const a = top.getBoundingClientRect().height; barra.style.top = a + 'px'; secs.style.setProperty('--top', a + 'px'); const b = Math.max(...[top, barra, secs].filter((e) => e && e.offsetParent && !e.hidden).map((e) => e.getBoundingClientRect().bottom)) + window.scrollY; document.documentElement.style.setProperty('--hdr', Math.round(b) + 'px'); } };
  ajustar(); addEventListener('resize', ajustar); setTimeout(ajustar, 1500);

  // Hoy acomodado por bloques: cada información en su grupo
  const hoy = document.querySelector('#v-hoy > .grid');
  if (hoy) {
    const card = (d) => { const e = hoy.querySelector('[data-draw="' + d + '"]'); return e && e.closest('.card'); };
    const bloque = (titulo, sub, color, cards, cls) => {
      const s = mk('section', 'g2-bloque ' + (cls || ''));
      s.style.setProperty('--c', color);
      s.append(mk('header', 'g2-bh', '<i></i><h2>' + titulo + '</h2><p>' + sub + '</p>'));
      const g = mk('div', 'g2-bg'); cards.filter(Boolean).forEach((c) => { c.classList.remove('wide'); g.append(c); }); s.append(g);
      return s;
    };
    const B = [
      bloque('Por resolver hoy', 'Lo que hay que atender antes de que salgan las rutas', '#E5484D', [card('hoyAcciones'), card('hoyDecisiones')], 'g2-dos'),
      bloque('Hallazgos', 'Ventas dudosas, cámaras, envase y bodega', '#F2600C', [card('hallazgosLista') || card('hallazgosResumen')], 'g2-uno'),
      bloque('Ventas', 'Cómo vamos en hectolitros', '#2D5BFF', [card('hoyDias'), card('hoyRutasPie')], 'g2-dos'),
      bloque('Planear', 'Para la junta del lunes y el resto del mes', '#0F9F5A', [card('hoySemana'), card('hoyMes')], 'g2-dos')
    ];
    const resto = [...hoy.children];
    hoy.classList.add('g2-hoy'); hoy.classList.remove('grid');
    B.forEach((b) => hoy.append(b));
    resto.forEach((c) => { if (c.isConnected && c.parentElement === hoy) B[3].querySelector('.g2-bg').append(c); });
  }
})();
