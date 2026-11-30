/* Subtemas (29-nov-2026): cada sección cabe en una pantalla; si no cabe, se parte en pestañas ("subtemas").
   Excepciones que sí se deslizan: listas largas (tickets, clientes, rendimiento de clientes) y Ruta por ruta (tiene su propio acomodo).
   Para quitarlo: borrar la línea de paginas.js en index.html. */
(function () {
  const root = document.getElementById('dash-root'); const side = document.getElementById('side');
  if (!root || !side) return;
  const LIBRES = new Set(['tickets', 'clientes', 'rendcli', 'ruta']);
  const elegido = {}; // pestaña elegida por sección
  const esCelular = () => innerWidth < 900;

  const etiqueta = (u) => {
    if (u.classList.contains('cpn-hero')) return 'Resumen';
    const h = u.querySelector('.g2-bh h2, h3, h4, .eyebrow');
    let t = h ? h.textContent.replace(/[\u{1F000}-\u{1FFFF}☀-➿️‍]/gu, '').trim() : 'Más';
    return t.length > 28 ? t.slice(0, 26) + '…' : t;
  };
  const esFijo = (e) => !(e.classList.contains('card') || e.classList.contains('cpn-hero') || e.classList.contains('g2-bloque') || e.classList.contains('grid') || e.classList.contains('g2-hoy')) && e.getBoundingClientRect().height < 90;

  function unidades(sec) {
    const fijos = [], us = [];
    [...sec.children].forEach((c) => {
      if (/^(STYLE|SCRIPT)$/.test(c.tagName) || c.classList.contains('pg-bar')) return;
      if (c.classList.contains('grid') || c.classList.contains('g2-hoy')) { [...c.children].forEach((k) => { if (!/^(STYLE|SCRIPT)$/.test(k.tagName)) us.push(k); }); return; }
      if (c.hidden) return;
      if (esFijo(c)) fijos.push(c); else us.push(c);
    });
    return { fijos, us };
  }
  function alto() {
    const hdr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 170;
    return innerHeight - hdr - (esCelular() ? 84 : 26);
  }

  // En computadora: si lo visible no cabe, el cuadro más alto se desliza por dentro
  function caber(us) {
    if (esCelular()) return;
    us.forEach((u) => { u.style.maxHeight = ''; u.classList.remove('pg-scroll'); });
    for (let i = 0; i < 3; i++) {
      const sobra = document.documentElement.scrollHeight - innerHeight; if (sobra <= 0) return;
      const vis = us.filter((u) => !u.classList.contains('pg-off') && u.offsetParent);
      if (!vis.length) return;
      const g = vis.reduce((a, b) => (b.getBoundingClientRect().height > a.getBoundingClientRect().height ? b : a));
      const h = g.getBoundingClientRect().height - sobra - 6; if (h < 160) return;
      g.style.maxHeight = h + 'px'; g.classList.add('pg-scroll');
    }
  }
  function empaquetar(lista) {
    const sec = lista[0], v = sec.getAttribute('data-vista-sec');
    let bar = sec.querySelector(':scope > .pg-bar');
    const us = [].concat(...lista.map((x) => unidades(x).us));
    us.forEach((u) => { u.classList.remove('pg-off'); u.style.maxHeight = ''; u.classList.remove('pg-scroll'); });
    if (LIBRES.has(v) || !us.length) { if (bar) bar.hidden = true; return; }
    if (!bar) { bar = document.createElement('nav'); bar.className = 'pg-bar'; bar.setAttribute('aria-label', 'Subtemas'); sec.prepend(bar); }
    // los controles chicos (filtros, selector de vista) van arriba, justo debajo de las pestañas
    unidades(sec).fijos.slice().reverse().forEach((f) => { if (f.tagName !== 'DETAILS' && bar.nextElementSibling !== f) bar.after(f); });
    bar.hidden = true;
    const H = alto(), top0 = () => lista.reduce((a, x) => a + x.getBoundingClientRect().height, 0) + (lista.length - 1) * 16;
    // Empaca en orden: agrega unidades a la página mientras la sección quepa en la pantalla
    const paginas = [];
    const mostrar = (vis) => us.forEach((u) => u.classList.toggle('pg-off', !vis.includes(u)));
    // cada pestaña se llena con lo que quepa, buscando también más adelante para no dejar huecos
    let resto = us.slice();
    while (resto.length) {
      let act = [resto.shift()];
      for (let i = 0; i < resto.length;) {
        const prueba = act.concat(resto[i]); const orden = us.filter((u) => prueba.includes(u)); mostrar(orden);
        if (top0() + 46 <= H) { act = orden; resto.splice(i, 1); } else i++;
      }
      paginas.push(act);
    }
    if (paginas.length < 2) { mostrar(us); window.scrollTo({ top: 0 }); caber(us); return; }
    // Pestañas
    bar.replaceChildren(); bar.hidden = false;
    const nombres = paginas.map((p, i) => { const n = etiqueta(p[0]); return n === 'Más' && i === 0 ? 'Resumen' : n; });
    let k = Math.min(elegido[v] || 0, paginas.length - 1);
    const ir = (i) => {
      k = i; elegido[v] = i; mostrar(paginas[i]);
      bar.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-selected', String(j === i)));
      const b = bar.children[i]; if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' });
      window.scrollTo({ top: 0 }); caber(us);
      document.dispatchEvent(new Event('cpn:subtema'));
    };
    nombres.forEach((n, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab');
      b.innerHTML = '<span class="pg-n">' + (i + 1) + '</span>'; b.append(document.createTextNode(n));
      b.addEventListener('click', () => ir(i)); bar.append(b);
    });
    ir(k);
    window.dispatchEvent(new Event('resize')); // que las gráficas y mapas se acomoden
  }

  let tmr = null;
  function actual() {
    const lista = [...root.querySelectorAll('section[data-vista-sec]:not([hidden])')];
    if (lista.length) { try { empaquetar(lista); } catch (e) { console.warn('subtemas', e); } }
  }
  const luego = (ms) => { clearTimeout(tmr); tmr = setTimeout(actual, ms); };
  let vistaAnt = null;
  new MutationObserver(() => {
    const b = side.querySelector('button[data-vista][aria-pressed="true"]'); const v = b && b.getAttribute('data-vista');
    if (v !== vistaAnt) { vistaAnt = v; luego(120); setTimeout(() => { if (vistaAnt === v) actual(); }, 1000); setTimeout(() => { if (vistaAnt === v) actual(); }, 2600); }
  }).observe(side, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  let w0 = innerWidth, h0 = innerHeight;
  addEventListener('resize', () => { if (Math.abs(innerWidth - w0) > 40 || Math.abs(innerHeight - h0) > 80) { w0 = innerWidth; h0 = innerHeight; luego(300); } });
  // cuando llegan los datos, los cuadros cambian de tamaño: volver a empacar la sección abierta
  [1500, 4000, 9000].forEach((ms) => setTimeout(actual, ms));
})();
