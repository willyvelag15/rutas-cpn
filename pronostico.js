/* Pronóstico S+2 editable para Rubí (Willy, 20-nov-2026).
   - Rubí escribe los días de inventario que quiere y los Hl a pedir; la app sugiere el pedido en VIAJES completos
     (16 o 18 tarimas) como en las hojas "SEMANA DEL ..." del PRONOSTICO GENERAL.
   - Ella mueve los viajes (SKU y tarimas) y arriba se actualiza el total en Hl, como en el Excel.
   - Días de inventario con semáforo: rojo < 7, amarillo < objetivo, verde ≥ objetivo.
   - Exporta a Excel con el mismo formato (hoja de la semana + semanas anteriores + inventario + BASE de productos).
   window.CPN_PRON.render(contenedor, datos, { subir: async (nombre, base64) => {} }) */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const n0 = (v) => Math.round(v || 0).toLocaleString('es-MX');
  const n1 = (v) => (Math.round((v || 0) * 10) / 10).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const money = (v) => '$' + Math.round(v || 0).toLocaleString('es-MX');
  const XX = 139297;                 // XX Lager cuarto: el producto que siempre queremos tener (absorbe lo que sobra)
  const DIAS_S2 = 6;                 // días de venta de la semana S+2 (lunes a sábado)
  const LS = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } }, del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* */ } } };

  const DIAS0 = 15;                  // Willy, 24-nov-2026: 15 días por defecto (Rubí lo mueve)
  const AJ0 = 15;                    // Willy, 24-nov-2026: pedir ~15% más de lo que hace falta (editable en la página)
  const redondeaT = (x) => (x <= 0 ? 0 : (x - Math.floor(x) >= 0.3 ? Math.ceil(x) : Math.floor(x)));

  function prodIndex(P) { const m = new Map(); (P.productos || []).forEach((p) => m.set(p.sku, p)); return m; }
  const inicio = (p) => Math.max(0, Number(p.inicioS2) || 0);
  const diasDe = (p, cajasExtra) => (p.ventaDia > 0 ? (inicio(p) + (cajasExtra || 0) - DIAS_S2 * p.ventaDia) / p.ventaDia : null);

  // ----- Sugerido (Willy, 24-nov-2026): a 20 días y SIN sobreinventario -----
  // Cada SKU recibe solo lo que le falta para cerrar la S+2 con los días objetivo; si los Hl no alcanzan, se nivela
  // (el que tiene menos días recibe primero). Ya no se reparte "lo que sobra" de los Hl: eso era lo que nos sobreinventariaba.
  // Para completar viajes de 16/18 se agrega una tarima al que cierra con MENOS días, y se quita al que cierra con MÁS.
  // ----- Reglas de días de Willy (29-nov-2026) -----
  // XX Lager: siempre arriba de 15 días y máximo 20 · cuartos de XX Lager: 25 días · saturación: máximo 20 días;
  // ningún producto que ya esté arriba de su tope se pronostica (los de saturación se piden hasta que bajen de 20).
  const tipo = (p) => { const n = String(p.producto || p.desc || '').toUpperCase(); if (n.indexOf('XX LAGER') >= 0 || p.sku === XX) return (n.indexOf('190') >= 0 || p.sku === XX) ? 'cuarto' : 'lager'; return 'sat'; };
  // ----- Reglas nuevas de Willy (1-dic-2026), mandan sobre las de arriba -----
  // TODOS los SKU a los días objetivo (15); lo que ya está arriba no se pide. Para completar viajes / el mínimo / la meta
  // solo se agrega cuarto XX Lager (731), que sí puede pasar de 15 días ("de ese, si nos atascamos, podemos saturar").
  const tope = (p) => (tipo(p) === 'cuarto' ? Infinity : 15);
  const objDe = (p, d) => d;
  const bloqueado = (p) => p.diasFinS1 != null && Number(p.diasFinS1) > tope(p);
  const rotan = (P) => (P.productos || []).filter((p) => p.hlTarima > 0 && p.cxt > 0 && p.ventaDia > 0 && p.hlDia > 0 && !bloqueado(p));
  // aj = % de ajuste que pone Rubí/Willy sobre lo que hace falta (+15 = 15% más, -15 = 15% menos)
  const needT = (p, d, aj) => Math.max(0, ((objDe(p, d) + DIAS_S2) * p.ventaDia - inicio(p)) / p.cxt) * (1 + (aj || 0) / 100);
  function hlNecesario(P, dias, aj) { return rotan(P).reduce((a, p) => a + redondeaT(needT(p, dias, aj)) * p.hlTarima, 0); }
  function sugerir(P, dias, hl, nViajes, aj) {
    const items = rotan(P);
    const hlCon = (d) => items.reduce((a, p) => a + needT(p, d, aj) * p.hlTarima, 0);
    let lo = 0, hi = dias;
    if (!(hl > 0) || hlCon(hi) <= hl) lo = hi; else { for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (hlCon(m) <= hl) lo = m; else hi = m; } }
    const T = {};
    items.forEach((p) => { let t = redondeaT(needT(p, lo, aj)); while (t > 0 && diasDe(p, t * p.cxt) > tope(p)) t--; if (t > 0) T[p.sku] = t; });
    let tot = Object.values(T).reduce((a, b) => a + b, 0);
    const N = nViajes || Math.min(P.semanaFuerte ? 5 : 4, Math.max(1, Math.round(tot / 17)));
    const objetivo = Math.min(18 * N, Math.max(16 * N, tot)); let meta = objetivo % 2 ? objetivo + (objetivo + 1 <= 18 * N ? 1 : -1) : objetivo;
    // (Willy, 25-nov-2026) un viaje de cuarto lager va de 18 tarimas = 120 Hl (18 × 6.63), nunca de 16: cada viaje que llena el cuarto es de 18.
    const kx = Math.min(N, Math.round((T[XX] || 0) / 18 - 0.2)); if (kx > (meta - 16 * N) / 2) meta = 16 * N + 2 * kx;
    const P_ = prodIndex(P);
    const diasCon = (s) => { const p = P_.get(+s); return p ? diasDe(p, (T[s] || 0) * p.cxt) : 1e9; };
    let N2 = N;
    while (tot < meta) {
      let mejor = null, md = 1e9;
      // nadie pasa su tope de días por llenar viajes
      items.forEach((p) => { const d1 = diasDe(p, ((T[p.sku] || 0) + 1) * p.cxt); if (d1 > tope(p)) return; const d = diasCon(p.sku) - (isFinite(tope(p)) ? tope(p) : 0); if (d < md) { md = d; mejor = p.sku; } });
      if (mejor != null && mejor !== XX && T[XX] != null) mejor = XX;   // (1-dic) para completar viajes va el cuarto
      if (mejor == null) { // con los topes no se llenan los viajes: van menos viajes
        N2 = Math.max(1, Math.floor(tot / 16)); meta = Math.min(tot, 18 * N2); if (meta % 2) meta--; break;
      }
      T[mejor] = (T[mejor] || 0) + 1; tot++;
    }
    while (tot > meta) {
      let peor = null, pd = -1e9;
      Object.keys(T).forEach((k) => { if (T[k] <= 0) return; const d = diasCon(k); if (d > pd) { pd = d; peor = k; } });
      if (!peor) break; T[peor]--; tot--; if (!T[peor]) delete T[peor];
    }
    const n18 = Math.max(0, Math.min(N2, (meta - 16 * N2) / 2)); const caps = Array.from({ length: N2 }, (_, i) => (i < n18 ? 18 : 16));
    return armarViajes(T, caps);
  }

  // Patrón de las hojas: los SKU grandes llenan viajes completos; los chicos se juntan en el último viaje.
  function armarViajes(T, caps) {
    const libre = caps.slice(); const V = caps.map((c) => ({ cap: c, lineas: [] }));
    Object.entries(T).map(([s, t]) => [+s, t]).sort((a, b) => b[1] - a[1]).forEach(([s, t]) => {
      while (t > 0) {
        let i;
        if (t >= 8) { i = 0; libre.forEach((l, k) => { if ((l >= t) > (libre[i] >= t) || ((l >= t) === (libre[i] >= t) && l > libre[i])) i = k; }); }
        else { i = -1; for (let k = libre.length - 1; k >= 0; k--) if (libre[k] >= t) { i = k; break; } if (i < 0) { i = 0; libre.forEach((l, k) => { if (l > libre[i]) i = k; }); } }
        if (libre[i] <= 0) break;
        const q = Math.min(t, libre[i]); const ya = V[i].lineas.find((x) => x.sku === s);
        if (ya) ya.tarimas += q; else V[i].lineas.push({ sku: s, tarimas: q });
        libre[i] -= q; t -= q;
      }
    });
    V.forEach((v) => v.lineas.sort((a, b) => b.tarimas - a.tarimas));
    return V;
  }

  function resumen(P, st) {
    const M = prodIndex(P); const S = new Map();
    st.viajes.forEach((v) => v.lineas.forEach((l) => { if (!l.sku || !(l.tarimas > 0)) return; S.set(l.sku, (S.get(l.sku) || 0) + Number(l.tarimas)); }));
    const filas = [...S.entries()].map(([sku, t]) => { const p = M.get(sku) || { sku, desc: String(sku), hlTarima: 0, cxt: 0, costo: 0 }; const cajas = t * (p.cxt || 0); return { sku, p, tarimas: t, hl: t * (p.hlTarima || 0), cajas, costo: cajas * (p.costo || 0) }; })
      .sort((a, b) => b.hl - a.hl);
    const tot = filas.reduce((a, f) => ({ hl: a.hl + f.hl, tarimas: a.tarimas + f.tarimas, cajas: a.cajas + f.cajas, costo: a.costo + f.costo }), { hl: 0, tarimas: 0, cajas: 0, costo: 0 });
    return { filas, tot, porSku: S };
  }

  // ---------- Pedidos del Programa de Franquicias en recuadros (Willy, 24-nov-2026) ----------
  const EST = (e, g) => { const x = String(e || '').toUpperCase(); if (x === 'RECIBIDO') return ['Ya llegó', 'ok']; if (x.startsWith('NO PRELIBERADO')) return ['Detenido por crédito', 'bad']; if (x === 'PRELIBERADO') return ['Preliberado', 'ok']; if (x === 'CREADO') return ['Creado', 'warn']; if (x === 'EMBARCADO' || String(g || '').toUpperCase() === 'EMBARCADO') return ['En camino', 'ok']; return [e || '—', '']; };
  const fCorta = (s) => { if (!s) return '—'; const d = new Date(s + 'T12:00'); return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }); };
  function tarjetaPedido(x) {
    const c = el('div', 'pr-viaje pg-card'); const h = el('div', 'pr-vcab');
    const [et, tono] = EST(x.estatus, x.grupo); const tar = (x.productos || []).reduce((a, y) => a + (Number(y.tarimas) || 0), 0);
    h.append(el('b', null, fCorta(x.fechaPlan)), el('span', 'pg-est ' + tono, et), el('span', 'pr-vtot', n0(tar) + ' tar · ' + n1(x.hl) + ' Hl'));
    c.append(h, el('small', 'pg-num', 'Pedido ' + x.pedido + (x.fechaReal ? ' · llegó ' + fCorta(x.fechaReal) : '')));
    (x.productos || []).slice().sort((a, b) => (b.tarimas || 0) - (a.tarimas || 0)).forEach((y) => { const r = el('div', 'pg-lin'); r.append(el('span', null, String(y.producto || y.sku).replace(/^\d+-/, '')), el('b', null, n0(y.tarimas) + ' tar')); c.append(r); });
    return c;
  }
  function grupoPedidos(titulo, nota, lista) {
    const sec = el('section', 'pr-col'); sec.append(el('h4', 'pr-h', titulo)); if (nota) sec.append(el('p', 'pp-mia', nota));
    const g = el('div', 'pr-viajes'); if (!lista.length) g.append(el('p', 'pp-mia', 'Ninguno.')); lista.forEach((x) => g.append(tarjetaPedido(x))); sec.append(g); return sec;
  }
  // Para la sección "Programa Heineken" de Rubí
  function programaCards(cont, P) {
    cont.replaceChildren(); const G = P && P.programa;
    if (!G) { cont.append(el('p', 'pp-mia', 'Todavía no se ha leído el Programa de Franquicias.')); return; }
    const tiles = el('div', 'pr-tiles'); const t = (k, v, sub, tono) => { const d = el('div', 'ht' + (tono ? ' ' + tono : '')); d.append(el('span', null, k), el('b', null, v)); if (sub) d.append(el('small', null, sub)); tiles.append(d); };
    t('Ya llegó en el mes', n0(G.embarcado) + ' Hl', Math.round((G.cumplimiento || 0) * 100) + '% de la meta de ' + n0(G.meta) + ' Hl', (G.cumplimiento || 0) < (G.avanceTiempo || 0) ? 'warn' : '');
    const pend = (G.pedidos || []).filter((x) => String(x.estatus).toUpperCase() !== 'RECIBIDO' && !x.fechaReal);
    const pendHl = pend.reduce((a, x) => a + (x.hl || 0), 0); const pendT = pend.reduce((a, x) => a + (x.productos || []).reduce((b, y) => b + (y.tarimas || 0), 0), 0);
    t('Por llegar', n0(pendHl) + ' Hl', pend.length + ' pedidos · ' + n0(pendT) + ' tarimas');
    const det = pend.filter((x) => String(x.estatus).toUpperCase().startsWith('NO PRELIBERADO'));
    if (det.length) t('Detenidos por crédito', String(det.length), n0(det.reduce((a, x) => a + (x.hl || 0), 0)) + ' Hl esperando pago', 'bad');
    t('Falta para la meta', n0(G.faltaHl) + ' Hl', G.lugar ? 'lugar ' + G.lugar + ' de ' + (G.franquicias || '—') + ' franquicias' : '');
    cont.append(el('p', 'pp-mia', 'Programa del ' + fCorta(G.fecha) + '. Todo lo que dice "por llegar" ya está pedido: el pronóstico lo cuenta para no volverlo a pedir.'), tiles);
    cont.append(grupoPedidos('Por llegar', null, pend.sort((a, b) => (a.fechaPlan || '').localeCompare(b.fechaPlan || ''))));
    const lleg = (G.pedidos || []).filter((x) => !pend.includes(x)).sort((a, b) => (b.fechaPlan || '').localeCompare(a.fechaPlan || ''));
    const d = el('details', 'pp-det'); d.append(el('summary', null, 'Ya llegaron este mes (' + lleg.length + ')')); const g = el('div', 'pr-viajes'); lleg.forEach((x) => g.append(tarjetaPedido(x))); d.append(g); cont.append(d);
  }

  const semaf = (d, obj) => (d == null ? '' : d < 7 ? 'pr-r' : d < obj ? 'pr-a' : 'pr-v');

  // Si Rubí subió un inventario de Piedras Negras después de que se armaron los datos de la noche, se usa ese
  // (Willy, 24-nov-2026): el almacén de cada SKU cambia y el inicio de la S+2 se mueve lo mismo.
  function conInventarioNuevo(P) {
    const u = LS.get('cpn-inv-ult'); const gen = Date.parse((P.generado || '') + 'Z');
    if (!u || !u.porClave || !(u.ts > gen)) return { P, fuente: { archivo: P.inventarioArchivo, cuando: P.generado ? new Date(gen) : null, nuevo: false } };
    const productos = (P.productos || []).map((p) => {
      const a = u.porClave[String(p.clave)]; if (a == null) return p;
      const q = Object.assign({}, p); const dif = a - (p.almacen || 0); q.almacen = a; q.inicioS2 = (p.inicioS2 || 0) + dif;
      q.diasHoy = p.ventaDia > 0 ? (a + (p.camiones || 0)) / p.ventaDia : null; return q;
    });
    return { P: Object.assign({}, P, { productos, inventarioArchivo: u.nombre }), fuente: { archivo: u.nombre, cuando: new Date(u.ts), nuevo: true } };
  }
  const fechaHora = (d) => (d ? d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : '—');

  function render(cont, P0, opts) {
    opts = opts || {};
    cont.replaceChildren();
    const CI = opts.sinLS ? { P: P0, fuente: { archivo: P0 && P0.inventarioArchivo, cuando: opts.cuando || null, nuevo: false } } : conInventarioNuevo(P0 || {}); const P = P0 ? CI.P : P0;
    if (!P || !(P.productos || []).length) { cont.append(el('p', 'pp-mia', 'El pronóstico se arma con el inventario que subes. Sube el inventario y en la noche aparece aquí.')); return; }
    // Willy (1-dic-2026): si existe el pronóstico mensual, la semana viene PRECARGADA con sus viajes exactos.
    const MENS = P.mensual && String(P.sugeridoFuente || '').indexOf('Pronóstico mensual') === 0 && (P.sugerido || []).length;
    const KEY = 'cpn-pron3-' + P.S2 + (MENS ? '-m' + P.mensual.fecha : '');
    if (opts.nuevo) { LS.del(KEY); opts.nuevo = false; }   // (29-nov-2026) Calcular en el admin: siempre desde cero con el inventario elegido
    let st = LS.get(KEY);
    if (st && st.aj == null) st.aj = AJ0;
    // "Crear" (Willy, 24-nov-2026): con los días y el % que ponga Rubí, la app saca los Hl y los viajes que hacen falta
    const crear = () => {
      const tar = rotan(P).reduce((a, p) => a + redondeaT(needT(p, st.dias, st.aj)), 0);
      const N = Math.max(1, Math.round(tar / 17));
      st.viajes = sugerir(P, st.dias, hlNecesario(P, st.dias, st.aj), N, st.aj); st.nViajes = N;
      st.hl = Math.round(st.viajes.reduce((a, v) => a + v.lineas.reduce((b, l) => b + l.tarimas * ((prodIndex(P).get(l.sku) || {}).hlTarima || 0), 0), 0));
    };
    const precarga = () => {
      const MI = prodIndex(P);
      st.viajes = P.sugerido.map((v) => { const L = v.map((z) => ({ sku: Number(z.sku), tarimas: Number(z.tarimas) })); return { cap: L.reduce((a, z) => a + z.tarimas, 0), lineas: L }; });
      st.nViajes = st.viajes.length;
      st.hl = Math.round(st.viajes.reduce((a, v) => a + v.lineas.reduce((b, l) => b + l.tarimas * ((MI.get(l.sku) || {}).hlTarima || 0), 0), 0));
    };
    if (!st || !st.viajes) { st = { dias: P.diasObjetivo || DIAS0, aj: AJ0, hl: 0, nViajes: null, viajes: [] }; if (MENS) precarga(); else crear(); }
    const M = prodIndex(P);
    const guarda = () => LS.set(KEY, st);
    const opcionesSku = (P.productos || []).slice().sort((a, b) => a.rotacion - b.rotacion);

    const wrap = el('div', 'pr');
    // Barra superior: qué semana es, parámetros de Rubí y botones (pensado para computadora)
    const bar = el('div', 'pr-bar');
    const info = el('div', 'pr-info');
    info.append(el('b', null, P.hojaS2.charAt(0) + P.hojaS2.slice(1).toLowerCase()),
      el('span', 'pr-fuente', 'Inventario que se usó: ' + (CI.fuente.archivo || '—') + ' · ' + (CI.fuente.nuevo ? 'subido ' : 'datos de ') + fechaHora(CI.fuente.cuando) + (CI.fuente.nuevo ? ' (el más nuevo que subiste)' : '')),
      el('span', null, 'S+2 · se manda el martes en Hl · venta diaria del mes en Power Sales · lo que llega del Programa de Franquicias'),
      el('span', null, 'Meta del mes ' + n0(P.metaMes) + ' Hl · S+1 (' + dia(P.S1) + ') fija: ' + n0(sumProg(P)) + ' tarimas · mínimo 3 viajes por semana' + (P.semanaFuerte ? ', hasta 5 (quincena)' : ', hasta 4')));
    const prm = el('div', 'pr-prm');
    const campo = (lab, val, min, max, step, on) => { const l = el('label', 'pr-campo'); l.append(el('span', null, lab)); const i = el('input'); if (lab === 'Hl a pedir') i.className = 'pr-hlin'; if (lab === 'Viajes') i.className = 'pr-vjin'; i.type = 'number'; i.min = min; i.max = max; i.step = step; i.value = val; i.addEventListener('change', () => on(Number(i.value))); l.append(i); return l; };
    const pon = (cls, v) => { const i = prm.querySelector('.' + cls); if (i) i.value = v; };
    prm.append(
      campo('Días de inventario', st.dias, 3, 60, 1, (v) => { st.dias = v || DIAS0; guarda(); }),
      campo('% extra', st.aj, -50, 100, 1, (v) => { st.aj = v || 0; guarda(); }));
    const bCrear = el('button', 'pp-btn', 'Crear'); bCrear.type = 'button';
    bCrear.addEventListener('click', () => { if (st.viajes.some((v) => v.lineas.length) && !window.confirm('Esto reemplaza los viajes que tienes armados. ¿Seguir?')) return; crear(); guarda(); pon('pr-hlin', st.hl); pon('pr-vjin', st.nViajes); pinta(); msg.textContent = 'Sugerencia para ' + st.dias + ' días' + (st.aj ? ' con ' + (st.aj > 0 ? '+' : '') + st.aj + '%' : '') + ': ' + st.nViajes + ' viajes, ' + n0(st.hl) + ' Hl. Puedes mover lo que quieras.'; });
    prm.append(bCrear,
      campo('Hl a pedir', st.hl, 0, 5000, 1, (v) => { st.hl = v || 0; guarda(); }),
      campo('Viajes', st.nViajes || st.viajes.length, 1, 10, 1, (v) => { st.nViajes = v || null; guarda(); }));
    const bSug = el('button', 'pp-btn pr-sec', 'Armar con estos Hl y viajes'); bSug.type = 'button';
    bSug.addEventListener('click', () => { if (st.viajes.some((v) => v.lineas.length) && !window.confirm('Esto reemplaza los viajes que tienes armados. ¿Seguir?')) return; st.viajes = sugerir(P, st.dias, st.hl, st.nViajes, st.aj || 0); guarda(); pinta(); });
    prm.append(bSug);
    const acc = el('div', 'pr-acc'); const msg = el('p', 'pr-msg');
    bar.append(info, prm, acc);
    const tiles = el('div', 'pr-tiles'); const resumenBox = el('div', 'pr-scroll'); const viajesBox = el('div', 'pr-viajes'); const invBox = el('div');
    const colV = el('section', 'pr-col'); colV.append(el('h4', 'pr-h', 'Viajes · cambia el SKU o las tarimas y arriba se recalcula'), viajesBox);
    const colS = el('section', 'pr-col'); colS.append(el('h4', 'pr-h', 'Pronóstico por SKU'), resumenBox);
    const colI = el('section', 'pr-col'); colI.append(el('h4', 'pr-h', 'Días de inventario'), invBox);
    const pend = (P.pendientes || []);
    const etiq = { esta: 'Llega esta semana', S1: 'Llega en la S+1 (' + dia(P.S1) + ')', S2: 'Ya pedido para la S+2 (' + dia(P.S2) + ')' };
    const colP = el('section', 'pr-col');
    const totP = pend.reduce((a, x) => a + (x.productos || []).reduce((b, y) => b + (y.tarimas || 0), 0), 0);
    colP.append(el('h4', 'pr-h', 'Ya pedido en el Programa de Franquicias · ' + pend.length + ' pedidos, ' + n0(totP) + ' tarimas'),
      el('p', 'pp-mia', pend.length ? 'Estos pedidos ya están hechos (aunque estén detenidos por crédito). La sugerencia ya los cuenta, para no volver a pedir lo que viene en camino.' : 'No hay pedidos pendientes en el Programa.'));
    ['esta', 'S1', 'S2'].forEach((k) => { const L = pend.filter((x) => x.semana === k); if (!L.length) return; const g = el('div', 'pr-viajes'); L.forEach((x) => g.append(tarjetaPedido(x))); colP.append(el('div', 'pg-sub', etiq[k]), g); });
    // Pronóstico mensual: análisis y las semanas, con filtro por semana (Willy, 1-dic-2026)
    let colMes = null;
    if (P.mensual && (P.mensual.semanas || []).length) {
      const PM = P.mensual; colMes = el('section', 'pr-col');
      colMes.append(el('h4', 'pr-h', 'Pronóstico mensual del ' + fCorta(PM.fecha) + ' · meta ' + n0(PM.meta) + ' Hl · ' + PM.semanas.length + ' semanas'),
        el('p', 'pp-mia', (MENS ? 'Esta semana viene precargada con este pronóstico; muévele lo que quieras. ' : '') + 'Retiros proyectados en ' + String(PM.mes || '').toLowerCase() + ': ' + n0(PM.llegadasMesHl) + ' Hl (ya pedido ' + n0((PM.programaPendienteHl || 0) + (PM.semanaS1Hl || 0)) + ' Hl).'));
      if ((PM.analisis || []).length) {
        const an = el('div', 'pr-viaje pg-card'); an.append(el('b', null, 'Análisis del pronóstico'));
        PM.analisis.forEach((t) => an.append(el('p', 'pp-mia', t)));
        colMes.append(an);
      }
      const chips = el('div', 'pr-acc'); const caja = el('div', 'pr-viajes');
      const verSem = (w) => {
        caja.replaceChildren();
        (w ? [w] : PM.semanas).forEach((sm) => {
          const c = el('div', 'pr-viaje pg-card'); const h = el('div', 'pr-vcab');
          h.append(el('b', null, String(sm.hoja || '').replace('SEMANA DEL ', 'Sem. ').toLowerCase()), el('span', 'pr-vtot', (sm.viajes || []).length + ' viajes · ' + n0(sm.tarimas) + ' tar · ' + n0(sm.hl) + ' Hl'));
          c.append(h);
          (sm.viajes || []).forEach((v, i) => { const r = el('div', 'pg-lin'); r.append(el('span', null, 'Viaje ' + (i + 1) + ': ' + v.map((z) => String(z.producto || z.sku).replace(/^\d+-/, '') + ' ' + z.tarimas).join(' · ')), el('b', null, v.reduce((a, z) => a + z.tarimas, 0) + ' tar')); c.append(r); });
          if (sm.conViajeMeta) c.append(el('small', 'pg-num', 'Incluye viaje(s) para llegar a la meta'));
          caja.append(c);
        });
      };
      const bT = el('button', 'pp-btn pr-sec', 'Todas'); bT.type = 'button'; bT.addEventListener('click', () => verSem(null)); chips.append(bT);
      PM.semanas.forEach((sm) => { const b = el('button', 'pp-btn pr-sec', fCorta(sm.lunes)); b.type = 'button'; b.addEventListener('click', () => verSem(sm)); chips.append(b); });
      verSem(PM.semanas.find((sm) => sm.lunes === P.S2) || null);
      colMes.append(chips, caja);
    }
    wrap.append(bar, msg, tiles);
    if (colMes) wrap.append(colMes);
    // Calendario de días de inventario (Willy, 29-dic-2026): día por día con la venta de cada ruta y lo que llega
    const colCal = el('section', 'pr-col');
    if (P.calendario && (P.calendario.productos || []).length) wrap.append(colCal);
    if (opts.compacto) wrap.append(colV, colS); else wrap.append(colP, colV, colS, colI);
    cont.append(wrap);

    const bX = el('button', 'pp-btn pr-sec', 'Descargar Excel'); bX.type = 'button';
    bX.addEventListener('click', async () => { try { bX.disabled = true; msg.textContent = 'Armando el Excel…'; const { nombre, b64 } = await exportar(P, st); descargar(nombre, b64); msg.textContent = 'Listo: ' + nombre; } catch (e) { msg.textContent = 'No se pudo armar el Excel: ' + e.message; } finally { bX.disabled = false; } });
    acc.append(bX);
    if (opts.subir) {
      const bS = el('button', 'pp-btn', 'Confirmar y mandar'); bS.type = 'button';
      bS.addEventListener('click', async () => { if (!window.confirm('¿Confirmar este pronóstico de la ' + P.hojaS2.toLowerCase() + ' y mandarlo a Willy?')) return; try { bS.disabled = true; msg.textContent = 'Guardando…'; const { nombre, b64 } = await exportar(P, st); await opts.subir(nombre, b64); msg.textContent = 'Confirmado. Ya lo ve Willy y esta noche se integra al abasto.'; } catch (e) { msg.textContent = 'No se pudo guardar: ' + e.message; } finally { bS.disabled = false; } });
      acc.append(bS);
    }
    const bR = el('button', 'pr-link', 'Volver al sugerido'); bR.type = 'button';
    bR.addEventListener('click', () => { if (!window.confirm('¿Borrar tus cambios y volver al pedido sugerido?')) return; LS.del(KEY); render(cont, P, opts); });
    acc.append(bR);

    function pinta() {
      const R = resumen(P, st);
      // tarjetas
      tiles.replaceChildren();
      const t = (k, v, s, tono) => { const d = el('div', 'ht' + (tono ? ' ' + tono : '')); d.append(el('span', null, k), el('b', null, v)); if (s) d.append(el('small', null, s)); tiles.append(d); };
      const n18 = st.viajes.filter((v) => v.cap === 18).length, n16 = st.viajes.length - n18;
      const malos = st.viajes.filter((v) => sumT(v) !== v.cap).length;
      const hlNec = hlNecesario(P, st.dias, st.aj || 0);
      t('Pronóstico S+2', n1(R.tot.hl) + ' Hl', st.viajes.length + ' viajes · meta del mes ' + n0(P.metaMes) + ' Hl', st.viajes.length < 3 ? 'warn' : '');
      t('Para ' + st.dias + ' días' + (st.aj ? ' ' + (st.aj > 0 ? '+' : '') + st.aj + '%' : ''), n1(hlNec) + ' Hl', st.aj ? 'lo que hace falta con tu ajuste' : 'lo que de verdad hace falta', R.tot.hl > hlNec + 40 ? 'warn' : '');
      const sobran = R.filas.filter((f) => { const d = diasDe(f.p, f.cajas); return d != null && d > Math.max(st.dias, 15) + 3 && tipo(f.p) !== 'cuarto'; });   // (1-dic) todos a 15 días; el cuarto puede pasar
      if (sobran.length) t('Sobreinventario', String(sobran.length) + ' SKU', 'cerrarían arriba de ' + (Math.max(st.dias, 15) + 3) + ' días (el cuarto sí puede pasar): ' + sobran.slice(0, 3).map((f) => (f.p.desc || '').replace(/^\d+-/, '')).join(', '), 'bad');
      t('Tarimas', n0(R.tot.tarimas), st.viajes.length + ' viajes (' + n18 + ' de 18' + (n16 ? ', ' + n16 + ' de 16' : '') + ')', malos ? 'warn' : '');
      t('Cajas', n0(R.tot.cajas), R.filas.length + ' SKU');
      t('Costo', money(R.tot.costo), 'a costo de compra');
      if (st.viajes.length > 5 || (st.viajes.length === 5 && !P.semanaFuerte)) t('Ojo', st.viajes.length + ' viajes', st.viajes.length > 5 ? 'más de 5 pesa mucho en las finanzas' : 'el 5° viaje es solo para semana de quincena', 'bad');
      if (malos) t('Viajes incompletos', String(malos), 'cada viaje debe llevar 16 o 18 tarimas', 'bad');
      // resumen por SKU
      resumenBox.replaceChildren();
      const tw = el('div', 'tblwrap'); const tb = el('table', 'cpn-t pr-t');
      const hd = el('tr'); ['SKU', 'Descripción', 'Tarimas', 'Hl', 'Peso', 'C x T', 'Cajas', 'Costo caja', 'Costo total', 'Días al cierre S+2'].forEach((x, i) => hd.append(el('th', i > 1 ? 'num' : null, x)));
      tb.append(el('thead')); tb.tHead.append(hd); const bd = el('tbody');
      R.filas.forEach((f) => { const tr = el('tr'); const d = diasDe(f.p, f.cajas); const td = el('td', 'num ' + semaf(d, st.dias), d == null ? '—' : n1(d));
        tr.append(el('td', null, String(f.sku)), el('td', 'pr-desc', (f.p.desc || '').replace(/^\d+-/, '')), el('td', 'num', n0(f.tarimas)), el('td', 'num', n1(f.hl)), el('td', 'num', (f.p.hlTarima || 0).toFixed(2)), el('td', 'num', n0(f.p.cxt)), el('td', 'num', n0(f.cajas)), el('td', 'num', money(f.p.costo)), el('td', 'num', money(f.costo)), td); bd.append(tr); });
      const tt = el('tr', 'pr-tot'); tt.append(el('td'), el('td', null, 'Totales'), el('td', 'num', n0(R.tot.tarimas)), el('td', 'num', n1(R.tot.hl)), el('td'), el('td'), el('td', 'num', n0(R.tot.cajas)), el('td'), el('td', 'num', money(R.tot.costo)), el('td')); bd.append(tt);
      tb.append(bd); tw.append(tb); resumenBox.append(tw);
      pintaViajes(); pintaInv(R); if (P.calendario) calendario(colCal, P, st);
    }
    const sumT = (v) => v.lineas.reduce((a, l) => a + (Number(l.tarimas) || 0), 0);

    function pintaViajes() {
      viajesBox.replaceChildren();
      st.viajes.forEach((v, vi) => {
        const card = el('div', 'pr-viaje'); const h = el('div', 'pr-vcab');
        const sT = sumT(v); const hlV = v.lineas.reduce((a, l) => a + (Number(l.tarimas) || 0) * ((M.get(l.sku) || {}).hlTarima || 0), 0);
        h.append(el('b', null, 'Viaje ' + (vi + 1)));
        const cap = el('select', 'pr-cap'); cap.setAttribute('aria-label', 'Tarimas del viaje ' + (vi + 1)); [18, 16].forEach((c) => { const o = el('option', null, c + ' tarimas'); o.value = c; cap.append(o); }); cap.value = v.cap;
        cap.addEventListener('change', () => { v.cap = Number(cap.value); guarda(); pinta(); });
        h.append(cap, el('span', 'pr-vtot ' + (sT === v.cap ? 'ok' : 'bad'), sT + '/' + v.cap + ' tar · ' + n1(hlV) + ' Hl'));
        const del = el('button', 'pr-x', '×'); del.type = 'button'; del.setAttribute('aria-label', 'Quitar viaje ' + (vi + 1));
        del.addEventListener('click', () => { if (v.lineas.length && !window.confirm('¿Quitar el viaje ' + (vi + 1) + '?')) return; st.viajes.splice(vi, 1); guarda(); pinta(); });
        h.append(del); card.append(h);
        v.lineas.forEach((l, li) => {
          const r = el('div', 'pr-lin');
          const s = el('select'); s.setAttribute('aria-label', 'SKU'); const o0 = el('option', null, 'Elige SKU'); o0.value = ''; s.append(o0);
          opcionesSku.forEach((p) => { const o = el('option', null, (p.desc || '').replace(/^\d+-/, '') + ' · ' + p.sku); o.value = p.sku; s.append(o); });
          s.value = l.sku || ''; s.addEventListener('change', () => { l.sku = Number(s.value) || null; guarda(); pinta(); });
          const tq = el('input'); tq.type = 'number'; tq.min = 0; tq.max = 18; tq.step = 1; tq.value = l.tarimas; tq.setAttribute('aria-label', 'Tarimas');
          tq.addEventListener('change', () => { l.tarimas = Math.max(0, Math.round(Number(tq.value) || 0)); guarda(); pinta(); });
          const p = M.get(l.sku) || {};
          const x = el('button', 'pr-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Quitar renglón'); x.addEventListener('click', () => { v.lineas.splice(li, 1); guarda(); pinta(); });
          r.append(s, tq, el('span', 'pr-hl', n1((Number(l.tarimas) || 0) * (p.hlTarima || 0)) + ' Hl'), x);
          card.append(r);
        });
        const add = el('button', 'pr-add', '+ SKU'); add.type = 'button'; add.addEventListener('click', () => { v.lineas.push({ sku: null, tarimas: 0 }); guarda(); pinta(); });
        card.append(add); viajesBox.append(card);
      });
      const addV = el('button', 'pr-add pr-addv', '+ Viaje'); addV.type = 'button';
      addV.addEventListener('click', () => { st.viajes.push({ cap: 18, lineas: [] }); guarda(); pinta(); });
      viajesBox.append(addV);
    }

    function pintaInv(R) {
      invBox.replaceChildren();
      const ley = el('div', 'pr-ley'); [['#e5484d', 'menos de 7 días'], ['#E9B949', 'menos de ' + st.dias + ' días (tu objetivo)'], ['#30a46c', st.dias + ' días o más']].forEach(([c, t]) => { const x = el('span'); const i = el('i'); i.style.background = c; x.append(i, document.createTextNode(t)); ley.append(x); });
      ley.append(el('span', null, 'Días = cajas ÷ venta diaria del mes. "Al iniciar S+2" ya suma lo que llega en la S+1.'));
      invBox.append(ley);
      const tw = el('div', 'tblwrap pr-inv'); const tb = el('table', 'cpn-t pr-t');
      const hd = el('tr'); ['#', 'SKU', 'Producto', 'Almacén', 'Camiones', 'Venta/día', 'Días hoy', 'Llega S+1', 'Días inicio S+2', 'Pedido S+2', 'Días cierre S+2'].forEach((x, i) => hd.append(el('th', i > 2 ? 'num' : null, x)));
      tb.append(el('thead')); tb.tHead.append(hd); const bd = el('tbody');
      (P.productos || []).filter((p) => p.ventaDia > 0 || p.almacen > 0 || R.porSku.has(p.sku)).forEach((p) => {
        const tq = R.porSku.get(p.sku) || 0; const dh = p.ventaDia > 0 ? (p.almacen + p.camiones) / p.ventaDia : null; const di = p.ventaDia > 0 ? inicio(p) / p.ventaDia : null; const df = diasDe(p, tq * p.cxt);
        const tr = el('tr');
        tr.append(el('td', null, String(p.rotacion)), el('td', null, String(p.sku)), el('td', null, (p.desc || '').replace(/^\d+-/, '')), el('td', 'num', n0(p.almacen)), el('td', 'num', n0(p.camiones)), el('td', 'num', n1(p.ventaDia)),
          el('td', 'num ' + semaf(dh, st.dias), dh == null ? 'sin venta' : n1(dh)), el('td', 'num', n0(p.progS1)), el('td', 'num ' + semaf(di, st.dias), di == null ? '—' : n1(di)), el('td', 'num', tq ? n0(tq) : '—'), el('td', 'num ' + semaf(df, st.dias), df == null ? '—' : n1(df)));
        bd.append(tr);
      });
      tb.append(bd); tw.append(tb); invBox.append(tw);
    }
    pinta();
  }

  // ===== Calendario de días de inventario (Willy, 29-dic-2026) =====
  // Por producto y por día (lunes a sábado): cajas al inicio − venta pronosticada (promedio diario de cada ruta × temporada)
  // + lo que llega (Programa de Franquicias, hoja de la S+1 y los viajes de la S+2 que estén armados arriba) = cajas al cierre.
  // Días de inventario = cajas al cierre ÷ venta del siguiente día de venta.
  const CALST = { ver: 'dias', det: true, filtro: 'todos', q: '', abierto: null };
  function calCss() {
    if (document.getElementById('cal-css')) return;
    const s = document.createElement('style'); s.id = 'cal-css';
    s.textContent = '.cal-wrap{overflow:auto;max-height:70vh;border:1px solid rgba(127,127,127,.25);border-radius:10px}' +
      '.cal-t{border-collapse:separate;border-spacing:0;font-size:12px;min-width:100%}' +
      '.cal-t th,.cal-t td{padding:4px 6px;color:var(--color-fg,inherit);text-align:center;white-space:nowrap;border-bottom:1px solid rgba(127,127,127,.15)}' +
      '.cal-t thead th{position:sticky;top:0;background:var(--color-panel,#fff);z-index:2;font-weight:600}' +
      '.cal-t thead tr.cal-sem th{top:0;font-size:11px;opacity:.8}.cal-t thead tr.cal-dia th{top:22px}' +
      '.cal-t .cal-p{position:sticky;left:0;background:var(--color-panel,#fff);z-index:1;text-align:left;width:190px;min-width:190px;max-width:190px;overflow:hidden;text-overflow:ellipsis;cursor:pointer}@media (max-width:600px){.cal-t .cal-p{width:140px;min-width:140px;max-width:140px;white-space:normal}}' +
      '.cal-t thead .cal-p{z-index:3}.cal-t td.cal-c{min-width:46px;line-height:1.15}' +
      '.cal-r{background:rgba(229,72,77,.32)}.cal-a{background:rgba(233,185,73,.32)}.cal-v{background:rgba(48,164,108,.26)}.cal-0{background:#e5484d;color:#fff;font-weight:700}' +
      '.cal-ll{display:block;font-size:10px;font-weight:700;color:#3b8eea}.cal-0 .cal-ll{color:#fff}' +
      '.cal-hoy{outline:2px solid #c9a227;outline-offset:-2px}.cal-ini{border-left:2px solid rgba(127,127,127,.5)!important}' +
      '.cal-det td{background:rgba(127,127,127,.06);text-align:left;white-space:normal}.cal-detin{display:grid;gap:4px;padding:10px 12px;margin:6px 0;border-radius:10px;background:rgba(201,162,39,.12);font-size:13px}.cal-detin ul{margin:0;padding-left:18px}.cal-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}' +
      '.cal-bar input[type=search]{padding:4px 8px;border-radius:8px;border:1px solid rgba(127,127,127,.4);min-width:150px}' +
      '.cal-chip{border:1px solid rgba(127,127,127,.4);border-radius:14px;padding:3px 10px;background:none;cursor:pointer;font:inherit;color:inherit}.cal-chip.on{background:#1f4e78;color:#fff;border-color:#1f4e78}';
    document.head.append(s);
  }
  const fISO = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const masDias = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return fISO(d); };
  function calCalcula(P, st) {
    const C = P.calendario; const fer = new Set(C.feriados || []);
    // viajes de la S+2 armados arriba: un viaje por día, lunes a viernes
    const s2 = new Map();
    (st.viajes || []).forEach((v, i) => { const f = masDias(C.S2, i % 5); (v.lineas || []).forEach((l) => { if (!l.sku || !l.tarimas) return; const k = Number(l.sku); if (!s2.has(k)) s2.set(k, []); s2.get(k).push({ f, t: Number(l.tarimas), o: 'S+2 viaje ' + (i + 1) + ' (lo armado arriba)', est: 'Pronóstico S+2' }); }); });
    return C.productos.map((p) => {
      const ll = (p.llegadas || []).filter((z) => CALST.det || !z.det).concat(s2.get(Number(p.sku)) || []);
      const porDia = new Map(); ll.forEach((z) => { const f = z.f < C.dias[0] ? C.dias[0] : z.f; porDia.set(f, (porDia.get(f) || []).concat([z])); });
      const vb = Object.values(p.porRuta || {}).reduce((a, x) => a + x, 0);
      const ventaDe = (iso) => (fer.has(iso) ? 0 : vb * ((p.fac || {})[iso.slice(0, 7)] || 1));
      let cj = (p.pn || 0) + (p.mix || 0) + (p.cam || 0); const ini0 = cj;
      const dias = C.dias.map((iso) => {
        const L = porDia.get(iso) || []; const t = L.reduce((a, z) => a + z.t, 0); const llega = t * (p.cxt || 0);
        // (30-dic-2026) si se acaba, no se vende en negativo: lo que no hubo es venta perdida y la siguiente llegada arranca desde 0
        const ini = cj; const vend = ventaDe(iso); const bruto = ini + llega - vend; cj = Math.max(0, bruto);
        return { iso, ini, llega, t, L, vend, fin: cj, perdida: bruto < 0 ? -bruto : 0 };
      });
      dias.forEach((d, i) => { let vn = 0; for (let j = i + 1; j < dias.length && !vn; j++) vn = dias[j].vend; if (!vn) vn = vb * ((p.fac || {})[d.iso.slice(0, 7)] || 1); d.dias = vn > 0 ? d.fin / vn : null; });
      const minD = dias.reduce((a, d) => (d.dias != null && d.dias < a ? d.dias : a), 99);
      const falta = dias.find((d) => d.fin <= 0 && vb > 0);
      return { p, vb, ini0, dias, minD, falta, conLl: ll.length > 0 };
    });
  }
  function calendario(box, P, st) {
    calCss(); box.replaceChildren();
    const C = P.calendario; const filas = calCalcula(P, st);
    const dTxt = (iso) => new Date(iso + 'T12:00').toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric' }).replace('.', '');
    const se = (iso) => (iso >= masDias(C.S2, 7) ? 'S+3' : iso >= C.S2 ? 'S+2 (la que se pronostica)' : iso >= C.S1 ? 'S+1 (fija)' : 'Esta semana');
    box.append(el('h4', 'pr-h', 'Calendario de días de inventario · cómo se mueve cada producto día por día'),
      el('p', 'pp-mia', 'Inventario de hoy: ' + (C.invPN || 'sin inventario PN') + ' + ' + (C.invMIX || 'sin Mixtequilla') + ' + camiones. Cada día se resta la venta pronosticada (promedio diario de cada ruta en ' + C.mesBase + ', X Domingos y festivos no se vende. Toca el nombre de un producto para ver arriba de la tabla su venta por ruta y sus llegadas.'));
    const bar = el('div', 'cal-bar');
    const chip = (txt, on, fn) => { const b = el('button', 'cal-chip' + (on ? ' on' : ''), txt); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const re = () => calendario(box, P, st);
    bar.append(chip('Días de inventario', CALST.ver === 'dias', () => { CALST.ver = 'dias'; re(); }), chip('Cajas', CALST.ver === 'cajas', () => { CALST.ver = 'cajas'; re(); }));
    [['todos', 'Todos'], ['acaban', 'Bajan de 7 días'], ['oxxo', 'OXXO y 3B'], ['llegan', 'Con llegadas']].forEach(([k, t]) => bar.append(chip(t, CALST.filtro === k, () => { CALST.filtro = k; re(); })));
    const lb = el('label', 'pp-mia'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = CALST.det; cb.addEventListener('change', () => { CALST.det = cb.checked; re(); });
    lb.append(cb, document.createTextNode(' Contar pedidos detenidos por crédito')); bar.append(lb);
    const q = el('input'); q.type = 'search'; q.placeholder = 'Buscar producto'; q.value = CALST.q; q.addEventListener('input', () => { CALST.q = q.value; pintaT(); }); bar.append(q);
    const ley = el('div', 'pr-ley');
    [['#e5484d', 'se acaba (0 cajas)'], ['rgba(229,72,77,.45)', 'menos de 7 días'], ['rgba(233,185,73,.6)', '7 a 15 días'], ['rgba(48,164,108,.45)', '15 días o más']].forEach(([c, t]) => { const x = el('span'); const i = el('i'); i.style.background = c; x.append(i, document.createTextNode(t)); ley.append(x); });
    ley.append(el('span', null, '▲ = llegan tarimas ese día'));
    const tiles = el('div', 'pr-tiles');
    const ac = filas.filter((f) => f.falta && f.vb * (f.p.lxc || 0) / 100 >= 0.15);
    const tt = (k, v, s, tono) => { const d = el('div', 'ht' + (tono ? ' ' + tono : '')); d.append(el('span', null, k), el('b', null, v)); if (s) d.append(el('small', null, s)); tiles.append(d); };
    const cu = filas.find((f) => Number(f.p.sku) === XX);
    if (cu) { const dS2 = cu.dias.filter((d) => d.iso < C.S2).slice(-1)[0]; const ult = cu.dias[cu.dias.length - 1]; tt('Cuarto XX Lager', n1(Math.max(0, cu.dias[0].dias || 0)) + ' días al cierre de hoy', 'llega a la S+2 con ' + n1(dS2 ? dS2.dias : 0) + ' días · ' + (cu.falta ? 'se acaba el ' + dTxt(cu.falta.iso) : 'no se acaba en el calendario'), cu.falta ? 'bad' : ''); }
    tt('Se acaban', String(ac.length) + ' productos', ac.slice(0, 3).map((f) => f.p.producto + ' (' + dTxt(f.falta.iso) + ')').join(' · ') || 'ninguno en el calendario', ac.length ? 'bad' : '');
    tt('Pedidos que llegan', n0(filas.reduce((a, f) => a + f.dias.reduce((b, d) => b + d.t, 0), 0)) + ' tarimas', 'del ' + dTxt(C.dias[0]) + ' al ' + dTxt(C.dias[C.dias.length - 1]));
    const tw = el('div', 'cal-wrap'); const detBox = el('div');
    box.append(bar, ley, tiles, detBox, tw);
    function pintaT() {
      tw.replaceChildren(); detBox.replaceChildren(); detBox.style.display = 'none';
      const qq = CALST.q.trim().toLowerCase();
      const F = filas.filter((f) => (f.vb > 0 || f.ini0 > 0) && (!qq || (f.p.producto + ' ' + f.p.sku + ' ' + f.p.clave).toLowerCase().indexOf(qq) >= 0) &&
        (CALST.filtro === 'todos' || (CALST.filtro === 'acaban' && f.minD < 7 && f.vb > 0) || (CALST.filtro === 'oxxo' && f.p.oxxo) || (CALST.filtro === 'llegan' && f.conLl)));
      const tb = el('table', 'cal-t'); const th = el('thead');
      const r1 = el('tr', 'cal-sem'); const r2 = el('tr', 'cal-dia');
      r1.append(el('th', 'cal-p', '')); r2.append(el('th', 'cal-p', 'Producto · venta/día'));
      let prev = null, span = null;
      C.dias.forEach((iso) => { const s = se(iso); if (s !== prev) { span = el('th', 'cal-ini', s); span.colSpan = 1; r1.append(span); prev = s; } else span.colSpan++; const h = el('th', (s !== se(masDias(iso, -1)) || iso === C.dias[0] ? 'cal-ini' : '') + (iso === C.hoy ? ' cal-hoy' : ''), dTxt(iso)); r2.append(h); });
      th.append(r1, r2); tb.append(th);
      const bd = el('tbody');
      F.forEach((f) => {
        const tr = el('tr'); const pc = el('td', 'cal-p'); pc.title = f.p.producto;
        pc.append(el('b', null, f.p.producto), el('br'), el('small', null, (f.p.sku || 'sin SKU') + ' · ' + n0(f.vb) + ' cj/día' + (f.p.oxxo ? ' · OXXO/3B' : '')));
        tr.append(pc);
        f.dias.forEach((d) => {
          const tono = f.vb <= 0 ? '' : d.fin <= 0 ? 'cal-0' : d.dias < 7 ? 'cal-r' : d.dias < 15 ? 'cal-a' : 'cal-v';
          const td = el('td', 'cal-c ' + tono + (se(d.iso) !== se(masDias(d.iso, -1)) || d.iso === C.dias[0] ? ' cal-ini' : '') + (d.iso === C.hoy ? ' cal-hoy' : ''));
          td.append(document.createTextNode(CALST.ver === 'cajas' ? n0(Math.max(0, d.fin)) : (f.vb > 0 ? (d.fin <= 0 ? '0' : n1(d.dias)) : '—')));
          if (d.t) td.append(el('span', 'cal-ll', '▲' + n0(d.t) + 't'));
          td.title = dTxt(d.iso) + ': inicia ' + n0(d.ini) + ' cj, vende ' + n0(d.vend) + (d.t ? ', llegan ' + n0(d.t) + ' tarimas (' + n0(d.llega) + ' cj: ' + d.L.map((z) => z.o).join(', ') + ')' : '') + ', cierra ' + n0(d.fin) + ' cj' + (d.fin < 0 ? ' (faltan ' + n0(-d.fin) + ')' : '');
          tr.append(td);
        });
        pc.addEventListener('click', () => { CALST.abierto = CALST.abierto === f.p.clave ? null : f.p.clave; pintaT(); });
        bd.append(tr);
        if (CALST.abierto === f.p.clave) {
          pc.style.background = 'rgba(201,162,39,.25)';
          const rr = Object.entries(f.p.porRuta || {}).sort((a, b) => b[1] - a[1]).map(([r, v]) => 'Ruta ' + r + ': ' + n1(v));
          const din = el('div', 'cal-detin');
          din.append(el('b', null, f.p.producto + ' · ' + (f.p.sku || 'sin SKU') + ' (toca otra vez el nombre para cerrar)'));
          din.append(el('div', null, 'Inventario hoy: Piedras Negras ' + n0(f.p.pn) + ' · Mixtequilla ' + n0(f.p.mix) + ' · camiones ' + n0(f.p.cam) + ' = ' + n0(f.ini0) + ' cajas (' + n0(f.p.cxt) + ' cajas por tarima)'),
            el('div', null, 'Venta diaria por ruta (cajas, ' + C.mesBase + '): ' + (rr.join(' · ') || 'sin venta') + ' = ' + n1(f.vb) + ' · temporada: ' + Object.entries(f.p.fac || {}).map(([m, v]) => m + ' ×' + v).join(', ')));
          const L = f.dias.flatMap((d) => d.L.map((z) => dTxt(d.iso) + ': ' + n0(z.t) + ' tarimas · ' + z.o + (z.det ? ' · DETENIDO POR CRÉDITO' : '')));
          din.append(el('b', null, 'Llegadas'));
          if (L.length) { const ul = el('ul'); L.forEach((t) => ul.append(el('li', null, t))); din.append(ul); } else din.append(el('div', null, 'Ninguna en el calendario'));
          if (f.falta) din.append(el('b', null, 'Se acaba el ' + dTxt(f.falta.iso) + (f.falta.iso < C.S2 ? ': antes de la S+2, ya no se alcanza a pedir; mover la venta a un sustituto.' : ': agregarlo en la S+2.')));
          detBox.replaceChildren(din); detBox.style.display = '';
        }
      });
      if (!F.length) { const tr = el('tr'); const td = el('td', null, 'Ningún producto con ese filtro.'); td.colSpan = C.dias.length + 1; tr.append(td); bd.append(tr); }
      tb.append(bd); tw.append(tb);
    }
    pintaT();
  }

  function sumProg(P) { return (P.productos || []).reduce((a, p) => a + (p.progS1 || 0), 0); }
  function dia(s) { if (!s) return '—'; const d = new Date(s + 'T12:00'); return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }); }

  // ---------------- Exportar a Excel (mismo formato que PRONOSTICO GENERAL) ----------------
  let cargaXlsx = null;
  function libXlsx() {
    if (window.XLSX && window.XLSX.utils) return Promise.resolve(window.XLSX);
    if (!cargaXlsx) cargaXlsx = new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'xlsx-style.min.js'; s.onload = () => ok(window.XLSX); s.onerror = () => mal(new Error('no se pudo cargar el generador de Excel')); document.head.append(s); });
    return cargaXlsx;
  }
  function descargar(nombre, b64) {
    const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  const VERDE = '1F5E3B', CLARO = 'E8F1EA';
  const B = { top: { style: 'thin', color: { rgb: 'BFC7C2' } }, bottom: { style: 'thin', color: { rgb: 'BFC7C2' } }, left: { style: 'thin', color: { rgb: 'BFC7C2' } }, right: { style: 'thin', color: { rgb: 'BFC7C2' } } };
  const sHead = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: VERDE } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: B };
  const sViaje = { font: { bold: true }, fill: { fgColor: { rgb: CLARO } }, border: B };
  const sNum = (fmt) => ({ numFmt: fmt, border: B });
  const sTxt = { border: B };
  const sInput = { numFmt: '#,##0.00', fill: { fgColor: { rgb: 'FFF7D6' } }, border: B };
  const sTot = { font: { bold: true }, numFmt: '#,##0.00', border: B, fill: { fgColor: { rgb: 'F2F2F2' } } };
  const SEM = { r: { fill: { fgColor: { rgb: 'F4C7C3' } }, font: { color: { rgb: '9C0006' }, bold: true } }, a: { fill: { fgColor: { rgb: 'FFEB9C' } }, font: { color: { rgb: '7F6000' }, bold: true } }, v: { fill: { fgColor: { rgb: 'C6EFCE' } }, font: { color: { rgb: '006100' }, bold: true } } };

  function hojaSemana(X, P, titulo, fechaTxt, viajes) {
    // viajes: [{lineas:[{sku, hl}]}]
    const M = prodIndex(P); const ws = {}; const set = (ref, v, s, f) => { const c = { v: v == null ? '' : v, t: typeof v === 'number' ? 'n' : 's' }; if (f) c.f = f; if (s) c.s = s; ws[ref] = c; };
    const BASE = "BASE!$A$3:$H$600";
    const look = (cell, col) => 'IFERROR(VLOOKUP(' + cell + ',' + BASE + ',' + col + ',0),0)';
    ['SKU', 'DESCRIPCION', fechaTxt, 'PESO', 'COSTO', 'TARIMAS', 'C X T', 'TOTAL CAJAS', 'COSTO', 'C X H'].forEach((h, i) => set(String.fromCharCode(66 + i) + '2', h, sHead));
    set('N2', 'META', sHead); set('O2', P.metaSemanaHl || 0, sNum('#,##0'));
    // viajes desde la fila 27, bloques de 13 filas (encabezado + 12 renglones), 10 viajes
    const filasSku = new Map(); let fila = 27;
    for (let v = 0; v < 10; v++) {
      const ini = fila + 1, fin = fila + 12; const V = viajes[v] || { lineas: [] };
      const lin = V.lineas.filter((l) => l.sku && l.hl > 0).slice(0, 12);
      let d = 0, g = 0, ii = 0, jj = 0;
      lin.forEach((l, k) => {
        const r = ini + k; const p = M.get(l.sku) || {}; const t = p.hlTarima ? Math.floor(l.hl / p.hlTarima + 1e-9) : 0; const caj = t * (p.cxt || 0);
        set('B' + r, l.sku, sTxt); set('C' + r, (p.desc || ''), sTxt, 'IF(B' + r + '="","",IFERROR(VLOOKUP(B' + r + ',' + BASE + ',2,0),""))');
        set('D' + r, Math.ceil(l.hl * 100 - 1e-6) / 100, sInput);   // hacia arriba: que ROUNDDOWN(HL/PESO) dé las mismas tarimas
        set('E' + r, p.hlTarima || 0, sNum('0.0000'), 'IF(B' + r + '="","",' + look('B' + r, 4) + ')');
        set('F' + r, p.costo || 0, sNum('$#,##0.00'), 'IF(B' + r + '="","",' + look('B' + r, 6) + ')');
        set('G' + r, t, sNum('0'), 'IF(B' + r + '="","",ROUNDDOWN(IFERROR(D' + r + '/E' + r + ',0),0))');
        set('H' + r, p.cxt || 0, sNum('0'), 'IF(B' + r + '="","",' + look('B' + r, 5) + ')');
        set('I' + r, caj, sNum('#,##0'), 'IF(B' + r + '="","",H' + r + '*G' + r + ')');
        set('J' + r, caj * (p.costo || 0), sNum('$#,##0.00'), 'IF(B' + r + '="","",I' + r + '*F' + r + ')');
        set('K' + r, p.cxh || 0, sNum('0.00'), 'IF(B' + r + '="","",' + look('B' + r, 8) + ')');
        d += l.hl; g += t; ii += caj; jj += caj * (p.costo || 0);
        const fs = filasSku.get(l.sku) || { hl: 0, t: 0, caj: 0, costo: 0 }; fs.hl += l.hl; fs.t += t; fs.caj += caj; fs.costo += caj * (p.costo || 0); filasSku.set(l.sku, fs);
      });
      set('B' + fila, 'VIAJE ' + (v + 1), sViaje);
      set('C' + fila, lin.length ? lin.length + ' SKU' : '', sViaje, 'IF(COUNT(B' + ini + ':B' + fin + ')=0,"",COUNT(B' + ini + ':B' + fin + ')&" SKU")');
      set('D' + fila, d, Object.assign({}, sViaje, { numFmt: '#,##0.00' }), 'SUM(D' + ini + ':D' + fin + ')');
      set('G' + fila, g, sViaje, 'SUM(G' + ini + ':G' + fin + ')');
      set('I' + fila, ii, Object.assign({}, sViaje, { numFmt: '#,##0' }), 'SUM(I' + ini + ':I' + fin + ')');
      set('J' + fila, jj, Object.assign({}, sViaje, { numFmt: '$#,##0.00' }), 'SUM(J' + ini + ':J' + fin + ')');
      fila += 13;
    }
    const tot = [...filasSku.values()].reduce((a, x) => ({ hl: a.hl + x.hl, t: a.t + x.t, caj: a.caj + x.caj, costo: a.costo + x.costo }), { hl: 0, t: 0, caj: 0, costo: 0 });
    set('B157', 'TOTAL VIAJES', sTot); set('D157', tot.hl, sTot, 'SUMIF(B27:B156,">0",D27:D156)'); set('G157', tot.t, sTot, 'SUMIF(B27:B156,">0",G27:G156)');
    set('I157', tot.caj, Object.assign({}, sTot, { numFmt: '#,##0' }), 'SUMIF(B27:B156,">0",I27:I156)'); set('J157', tot.costo, Object.assign({}, sTot, { numFmt: '$#,##0.00' }), 'SUMIF(B27:B156,">0",J27:J156)');
    // resumen por SKU arriba (filas 3-20), como en el Excel
    const skus = [...filasSku.keys()].sort((a, b) => filasSku.get(b).hl - filasSku.get(a).hl).slice(0, 18);
    for (let k = 0; k < 18; k++) {
      const r = 3 + k; const s = skus[k]; const p = (s && M.get(s)) || {}; const fs = (s && filasSku.get(s)) || { hl: 0, t: 0, caj: 0, costo: 0 };
      if (s) { set('B' + r, s, sTxt); set('C' + r, p.desc || '', sTxt, 'IF(B' + r + '="","",IFERROR(VLOOKUP(B' + r + ',' + BASE + ',2,0),""))'); }
      set('D' + r, s ? fs.hl : 0, sNum('#,##0.00'), 'IF(B' + r + '="",0,SUMIF($B$27:$B$156,B' + r + ',$D$27:$D$156))');
      set('E' + r, p.hlTarima || 0, sNum('0.0000'), look('B' + r, 4)); set('F' + r, p.costo || 0, sNum('$#,##0.00'), look('B' + r, 6));
      set('G' + r, s ? Math.floor(fs.hl / (p.hlTarima || 1) + 1e-9) : 0, sNum('0'), 'ROUNDDOWN(IFERROR(D' + r + '/E' + r + ',0),0)');
      set('H' + r, p.cxt || 0, sNum('0'), look('B' + r, 5));
      const tg = s ? Math.floor(fs.hl / (p.hlTarima || 1) + 1e-9) : 0;
      set('I' + r, tg * (p.cxt || 0), sNum('#,##0'), 'H' + r + '*G' + r); set('J' + r, tg * (p.cxt || 0) * (p.costo || 0), sNum('$#,##0.00'), 'I' + r + '*F' + r); set('K' + r, p.cxh || 0, sNum('0.00'), look('B' + r, 8));
    }
    set('C21', 'TOTALES', sTot); set('D21', tot.hl, sTot, 'SUM(D3:D20)'); set('G21', tot.t, sTot, 'ROUNDDOWN(SUM(G3:G20),0)'); set('J22', tot.costo, Object.assign({}, sTot, { numFmt: '$#,##0.00' }), 'SUM(J3:J20)');
    set('C24', 'TOTAL VIAJES', sTot); set('D24', tot.hl, sTot, 'D157'); set('G24', tot.t, sTot, 'G157'); set('I24', tot.caj, Object.assign({}, sTot, { numFmt: '#,##0' }), 'I157'); set('J24', tot.costo, Object.assign({}, sTot, { numFmt: '$#,##0.00' }), 'J157');
    set('L24', '✔ HL coinciden', null, 'IF(ROUND(D24,2)=ROUND(D21,2),"✔ HL coinciden","✘ HL no coinciden ("&TEXT(D24-D21,"#,##0.00")&")")');
    set('B25', 'VIAJES', sViaje);
    ['SKU', 'DESCRIPCION', 'HL', 'PESO', 'COSTO', 'TARIMAS', 'C X T', 'TOTAL CAJAS', 'COSTO', 'C X H'].forEach((h, i) => set(String.fromCharCode(66 + i) + '26', h, sHead));
    set('B1', titulo, { font: { bold: true, sz: 14, color: { rgb: VERDE } } });
    ws['!ref'] = 'A1:O157';
    ws['!cols'] = [{ wch: 3 }, { wch: 10 }, { wch: 42 }, { wch: 10 }, { wch: 9 }, { wch: 11 }, { wch: 9 }, { wch: 8 }, { wch: 12 }, { wch: 15 }, { wch: 8 }, { wch: 18 }, { wch: 2 }, { wch: 8 }, { wch: 9 }];
    ws['!freeze'] = { xSplit: 0, ySplit: 2 };
    return ws;
  }

  function hojaInventario(X, P, st, porSku) {
    const rows = [['INVENTARIO Y DÍAS DE INVENTARIO · ' + (P.inventarioArchivo || '') + ' · objetivo ' + st.dias + ' días'], [],
      ['#', 'SKU', 'CLAVE', 'PRODUCTO', 'ALMACÉN (CJ)', 'CAMIONES (CJ)', 'VENTA POR DÍA (CJ)', 'DÍAS HOY', 'LLEGA S+1 (TAR)', 'DÍAS AL INICIAR S+2', 'PEDIDO S+2 (TAR)', 'PEDIDO S+2 (HL)', 'DÍAS AL CIERRE S+2']];
    const marks = [];
    (P.productos || []).filter((p) => p.ventaDia > 0 || p.almacen > 0 || porSku.has(p.sku)).forEach((p) => {
      const tq = porSku.get(p.sku) || 0; const dh = p.ventaDia > 0 ? (p.almacen + p.camiones) / p.ventaDia : null; const di = p.ventaDia > 0 ? inicio(p) / p.ventaDia : null; const df = diasDe(p, tq * p.cxt);
      const r = [p.rotacion, p.sku, p.clave, (p.desc || '').replace(/^\d+-/, ''), p.almacen, p.camiones, Math.round(p.ventaDia * 10) / 10, dh == null ? 'sin venta' : Math.round(dh * 10) / 10, p.progS1, di == null ? '' : Math.round(di * 10) / 10, tq, Math.round(tq * (p.hlTarima || 0) * 100) / 100, df == null ? '' : Math.round(df * 10) / 10];
      rows.push(r); marks.push([rows.length, dh, di, df]);
    });
    const ws = X.utils.aoa_to_sheet(rows);
    for (let c = 0; c < 13; c++) { const ref = X.utils.encode_cell({ r: 2, c }); if (ws[ref]) ws[ref].s = sHead; }
    ws.A1.s = { font: { bold: true, sz: 13, color: { rgb: VERDE } } };
    const col = (d) => (d == null || d === '' ? null : d < 7 ? SEM.r : d < st.dias ? SEM.a : SEM.v);
    marks.forEach(([r, dh, di, df]) => { [[7, dh], [9, di], [12, df]].forEach(([c, d]) => { const ref = X.utils.encode_cell({ r: r - 1, c }); const s = col(d); if (ws[ref]) ws[ref].s = Object.assign({ border: B, numFmt: '0.0' }, s || {}); }); });
    ws['!cols'] = [{ wch: 4 }, { wch: 9 }, { wch: 7 }, { wch: 38 }, { wch: 11 }, { wch: 11 }, { wch: 12 }, { wch: 10 }, { wch: 11 }, { wch: 12 }, { wch: 11 }, { wch: 11 }, { wch: 12 }];
    return ws;
  }

  function hojaBase(X, P) {
    const M = prodIndex(P); const vistos = new Set();
    const rows = [['CATÁLOGO DE PRODUCTOS (BASE)'], ['SKU', 'DESCRIPCION', 'CLAVE POWER SALES', 'PESO (HL POR TARIMA)', 'C X T (CAJAS POR TARIMA)', 'COSTO POR CAJA', 'LITROS POR CAJA', 'C X H (CAJAS POR HL)']];
    (P.productos || []).forEach((p) => { vistos.add(p.sku); rows.push([p.sku, p.desc, p.clave || '', p.hlTarima, p.cxt, p.costo, p.lxc, p.cxh]); });
    (P.base || []).forEach((b) => { if (vistos.has(b.sku)) return; vistos.add(b.sku); const p = M.get(b.sku) || {}; rows.push([b.sku, b.desc, '', b.hlTarima, b.cxt, p.costo || 0, b.cxt ? Math.round(b.hlTarima * 10000 / b.cxt) / 100 : '', b.cxh || '']); });
    const ws = X.utils.aoa_to_sheet(rows);
    for (let c = 0; c < 8; c++) { const ref = X.utils.encode_cell({ r: 1, c }); if (ws[ref]) ws[ref].s = sHead; }
    ws.A1.s = { font: { bold: true, sz: 13, color: { rgb: VERDE } } };
    ws['!cols'] = [{ wch: 10 }, { wch: 44 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 12 }];
    return ws;
  }

  async function exportar(P, st) {
    const X = await libXlsx();
    const wb = X.utils.book_new();
    const M = prodIndex(P);
    const fechaTxt = (() => { const d = new Date(P.S2 + 'T12:00'); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getFullYear()).slice(2); })();
    // semanas anteriores (las hojas de abajo), de la más vieja a la más nueva, y al final la de esta semana
    (P.hist || []).filter((h) => h.lunes < P.S2).forEach((h) => {
      const ws = hojaSemana(X, P, h.hoja, '', h.viajes.map((v) => ({ lineas: v.map((x) => ({ sku: x.sku, hl: x.hl })) })));
      X.utils.book_append_sheet(wb, ws, h.hoja.slice(0, 31));
    });
    const viajes = st.viajes.map((v) => ({ lineas: v.lineas.filter((l) => l.sku && l.tarimas > 0).map((l) => ({ sku: l.sku, hl: Math.round(l.tarimas * ((M.get(l.sku) || {}).hlTarima || 0) * 10000) / 10000 })) }));
    X.utils.book_append_sheet(wb, hojaSemana(X, P, P.hojaS2 + ' · PRONÓSTICO S+2', fechaTxt, viajes), P.hojaS2.slice(0, 31));
    const porSku = new Map(); st.viajes.forEach((v) => v.lineas.forEach((l) => { if (l.sku && l.tarimas > 0) porSku.set(l.sku, (porSku.get(l.sku) || 0) + Number(l.tarimas)); }));
    X.utils.book_append_sheet(wb, hojaInventario(X, P, st, porSku), 'INVENTARIO Y DIAS');
    X.utils.book_append_sheet(wb, hojaBase(X, P), 'BASE');
    wb.Workbook = { Views: [{ activeTab: Math.max(0, wb.SheetNames.indexOf(P.hojaS2.slice(0, 31))) }] };
    const b64 = X.write(wb, { bookType: 'xlsx', type: 'base64', cellStyles: true });
    return { nombre: 'PRONOSTICO S+2 ' + P.hojaS2 + '.xlsx', b64 };
  }

  // (30-dic-2026, Willy) el calendario solo, para la página de Rubí: con las llegadas del Programa, la hoja S+1 y, si hay pronóstico mensual, sus viajes de la S+2.
  function calendarioSolo(box, P) {
    if (!P || !P.calendario) { box.replaceChildren(el('p', 'pp-mia', 'El calendario aparece con la actualización de la noche.')); return; }
    const MI = prodIndex(P); const viajes = (P.sugerido || []).map((v) => ({ lineas: v.map((z) => ({ sku: Number(z.sku), tarimas: Number(z.tarimas) })) }));
    calendario(box, P, { viajes, _MI: MI, _solo: true });
  }
  window.CPN_PRON = { render, sugerir, exportar, hlNecesario, programaCards, calendarioSolo };
})();
