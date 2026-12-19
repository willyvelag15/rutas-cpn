/* Operación › Recorridos › "Ruta 5 · OXXO con la Estaquita" (Willy, 18-dic-2026).
   Vicente (Ruta 5) levanta pedidos en la Estaquita: locales lunes (entrega martes), foráneos jueves (entrega viernes).
   Datos: oxxo_visitas (oxxo_visitas.py): por día, OXXO visitados y minutos, los que faltaron, paradas de más, km, salida/regreso. */
(function () {
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const st = { dia: null };
  const COL = { verde: '#1E8E4E', naranja: '#E08A1E', rojo: '#C0392B', gris: '#8A8F98' };
  const fc = (s) => { const d = new Date(s + 'T12:00:00'); return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''); };
  const datos = () => { const d = dash.data('oxxo_visitas'); const x = d && d.status === 'ok' ? d.data : null; return Array.isArray(x) ? x[0] : x; };
  const gmap = (la, ln) => 'https://www.google.com/maps?q=' + la + ',' + ln;
  let mapa = null;

  dash.draw('oxxoEst', (e) => {
    e.replaceChildren(); const O = datos();
    if (!O || !O.dias) { e.append(el('p', 'note', 'Aparece después de la corrida de la noche (GPS de la Estaquita en Motum).')); return; }
    const R = O.resumen || {};
    const kv = el('div', 'kv');
    [['Días con visita programada', String(R.diasProgramados || 0)], ['Días completos', (R.cumplidos || 0) + ' de ' + (R.diasProgramados || 0)],
      ['OXXO visitados', (R.visitasHechas || 0) + ' de ' + (R.visitasEsperadas || 0)], ['Paradas de más', (R.paradasDeMas || 0) + ' · ' + (R.minDeMas || 0) + ' min'],
      ['Noches fuera del CEDIS', String(R.nochesFuera || 0)]].forEach(([k, v]) => { const d = el('div'); d.append(el('span', null, k), el('b', null, v)); kv.append(d); });
    e.append(kv);

    // tira de días
    const tira = el('div', 'oe-tira');
    O.dias.forEach((d) => {
      const b = el('button', 'oe-dia' + (st.dia === d.fecha ? ' on' : '')); b.type = 'button'; b.style.borderTopColor = COL[d.estado] || COL.gris;
      b.append(el('b', null, fc(d.fecha)), el('small', null, d.tipo ? (d.tipo === 'locales' ? 'Locales' : 'Foráneos') : 'Sin programa'),
        el('small', 'oe-c', d.esperadas.length ? (d.esperadas.length - d.faltaron.length) + '/' + d.esperadas.length + ' OXXO' : (d.visitas.length ? d.visitas.length + ' OXXO' : '—')));
      b.addEventListener('click', () => { st.dia = d.fecha; dash.draw('oxxoEst'); });
      tira.append(b);
    });
    e.append(tira);

    const d = O.dias.find((x) => x.fecha === st.dia) || O.dias[0]; st.dia = d.fecha;
    const cab = el('div', 'oe-cab'); const dot = el('i', 'oe-dot'); dot.style.background = COL[d.estado] || COL.gris;
    cab.append(dot, el('b', null, fc(d.fecha) + ' · ' + d.texto));
    cab.append(el('span', 'note', (d.salida ? 'Salió ' + d.salida + ' · regresó ' + d.regreso + ' · ' : '') + d.km + ' km'));
    e.append(cab);

    const cols = el('div', 'oe-cols');
    // OXXO
    const c1 = el('div'); c1.append(el('h4', null, 'OXXO'));
    const t = el('table', 'cpn-t'); const hr = el('tr'); ['Tienda', 'Llegó', 'Tiempo'].forEach((h, i) => hr.append(el('th', i ? 'num' : null, h))); t.append(el('thead')); t.tHead.append(hr);
    const tb = el('tbody'); const ids = [...new Set(d.esperadas.concat(d.visitas.map((v) => v.id)))];
    ids.forEach((id) => {
      const v = d.visitas.find((x) => x.id === id); const o = O.oxxos[id] || { nombre: id };
      const tr = el('tr', v ? null : 'oe-falta'); tr.append(el('td', null, (v ? '✓ ' : '✗ ') + o.nombre + (d.esperadas.includes(id) ? '' : ' (no le tocaba)')), el('td', 'num', v ? v.llega : 'no fue'), el('td', 'num', v ? v.min + ' min' : ''));
      tb.append(tr);
    });
    if (!ids.length) { const tr = el('tr'); const td = el('td', null, 'No le tocaban OXXO este día.'); td.colSpan = 3; tr.append(td); tb.append(tr); }
    t.append(tb); c1.append(t);
    // paradas
    const c2 = el('div'); c2.append(el('h4', null, 'Paradas fuera de OXXO y CEDIS'));
    const t2 = el('table', 'cpn-t'); const h2 = el('tr'); ['Hora', 'Tiempo', 'Dónde', ''].forEach((h, i) => h2.append(el('th', i === 1 ? 'num' : null, h))); t2.append(el('thead')); t2.tHead.append(h2);
    const b2 = el('tbody');
    d.extras.forEach((x) => {
      const tr = el('tr', x.deMas || x.noche ? 'oe-mas' : null); const a = el('a', null, 'mapa'); a.href = gmap(x.lat, x.lng); a.target = '_blank'; a.rel = 'noopener';
      const td = el('td'); td.append(a);
      tr.append(el('td', null, x.llega + '–' + x.sale), el('td', 'num', x.min + ' min'), el('td', null, (x.noche ? 'Durmió aquí · ' : x.deMas ? 'De más · ' : '') + x.donde), td);
      b2.append(tr);
    });
    if (!d.extras.length) { const tr = el('tr'); const td = el('td', null, 'Sin paradas fuera de OXXO y CEDIS.'); td.colSpan = 4; tr.append(td); b2.append(tr); }
    t2.append(b2); c2.append(t2);
    cols.append(c1, c2); e.append(cols);

    // mapa
    const mp = el('div', 'oe-mapa'); e.append(mp);
    if (window.L) {
      setTimeout(() => {
        try {
          if (mapa) { mapa.remove(); mapa = null; }
          mapa = L.map(mp, { scrollWheelZoom: false });
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, subdomains: 'abc', attribution: '&copy; OpenStreetMap' }).addTo(mapa);
          const pts = [];
          if (d.ruta && d.ruta.length > 1) { L.polyline(d.ruta, { color: '#2F6FD0', weight: 3, opacity: 0.7 }).addTo(mapa); pts.push(...d.ruta); }
          ids.forEach((id) => { const o = O.oxxos[id]; if (!o) return; const ok = d.visitas.some((v) => v.id === id); L.circleMarker([o.lat, o.lng], { radius: 8, color: ok ? COL.verde : COL.rojo, fillColor: ok ? COL.verde : COL.rojo, fillOpacity: 0.85 }).bindTooltip(o.nombre + (ok ? '' : ' · no fue')).addTo(mapa); pts.push([o.lat, o.lng]); });
          d.extras.forEach((x) => { L.circleMarker([x.lat, x.lng], { radius: 6, color: x.deMas || x.noche ? COL.naranja : '#888', fillOpacity: 0.7 }).bindTooltip(x.llega + ' · ' + x.min + ' min · ' + x.donde).addTo(mapa); pts.push([x.lat, x.lng]); });
          if (pts.length) mapa.fitBounds(pts, { padding: [24, 24] }); else mapa.setView([18.77, -96.17], 11);
        } catch (err) { /* sin mapa */ }
      }, 50);
    }
    e.append(el('p', 'note', 'Locales (Piedras Negras y Tlalixcoyan) se esperan lunes y martes; foráneos (zona Cotaxtla) jueves y viernes. OXXO La Mixtequilla 2 lo surte Mixtequilla. Cuenta como visita si la Estaquita se detuvo ' + O.reglas.paradaMin + '+ min a ≤' + O.reglas.radioOxxo + ' m del OXXO (punto de Motum). Parada de más: ' + O.reglas.deMasMin + '+ min detenido fuera de OXXO, CEDIS y clientes. Actualizado ' + O.actualizado + '.'));
  });
})();
