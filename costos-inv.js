/* Inventario con costos (Willy, 1-dic-2026: costo de cada SKU del inventario).
   Al descargar el inventario que suben Rubí o Joselin, el Excel sale con dos columnas más en la hoja original
   (Costo caja y Costo total = cajas en almacén × costo) y una hoja "COSTO INVENTARIO" ordenada de más a menos.
   El costo es PR.FACT.C/IMP. de la nota de precios de Heineken del mes (con IEPS e IVA), que arma cada noche
   precios_inventario.py en el dataset "precios". Solo lo ve el admin (los datos van cifrados con su contraseña).
   window.CPN_COSTEAR(Uint8Array, nombre) -> Promise<{ u, nombre, total } | null> */
(function () {
  let libX = null;
  const xlsx = () => { if (window.XLSX && window.XLSX.read && window.XLSX.write) return Promise.resolve(window.XLSX); if (!libX) libX = new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'xlsx-style.min.js'; s.onload = () => ok(window.XLSX); s.onerror = () => mal(new Error('no se pudo cargar el Excel')); document.head.append(s); }); return libX; };
  const N = (x) => String(x == null ? '' : x).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const KC = ['idproducto', 'clave', 'clave ps', 'codigo', 'cve', 'id', 'producto id', 'productnumber'];
  const KA = ['enalmacen', 'stocktotal', 'existencia', 'existencias', 'en almacen', 'inventario', 'cantidad', 'cajas', 'fisico', 'conteo'];
  const MON = '"$"#,##0.00', MON0 = '"$"#,##0';
  const B = { font: { bold: true, name: 'Arial', sz: 10 } };
  const HDR = { font: { bold: true, name: 'Arial', sz: 10, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '1F2937' } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } };

  function precios() {
    const d = window.dash && window.dash.data('precios');
    const P = d && d.status === 'ok' && d.data && d.data.length ? d.data[0] : null;
    return P && P.sku && Object.keys(P.sku).length ? P : null;
  }

  async function costear(u, nombre) {
    const P = precios(); if (!P) return null;
    if (!/\.xls[xm]?$/i.test(nombre || '')) return null;
    const X = await xlsx();
    const wb = X.read(u, { type: 'array', cellStyles: true });
    const hoja = wb.SheetNames[0]; const ws = wb.Sheets[hoja];
    const rows = X.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true });
    const h = rows.findIndex((r) => r && r.some((x) => KC.includes(N(x))) && r.some((x) => KA.includes(N(x))));
    if (h < 0) return null;
    const H = rows[h].map(N);
    const ci = KC.map((k) => H.indexOf(k)).find((i) => i >= 0);
    const ca = KA.map((k) => H.indexOf(k)).find((i) => i >= 0);
    const cp = ['producto', 'descripcion', 'nombre', 'productname'].map((k) => H.indexOf(k)).find((i) => i >= 0) ?? -1;
    const ancho = Math.max(...rows.map((r) => (r ? r.length : 0)));
    const cC = ancho, cV = ancho + 1;
    const A = (r, c) => X.utils.encode_cell({ r, c });
    const colQ = X.utils.encode_col(ca), colC = X.utils.encode_col(cC);
    ws[A(h, cC)] = { t: 's', v: 'Costo caja (nota ' + P.vigencia + ')', s: HDR };
    ws[A(h, cV)] = { t: 's', v: 'Costo total', s: HDR };
    const det = []; let ultima = h; let total = 0;
    for (let r = h + 1; r < rows.length; r++) {
      const fila = rows[r]; if (!fila || fila[ci] == null || !/^\d+$/.test(String(fila[ci]).trim())) continue;
      ultima = r;
      const k = String(fila[ci]).trim(); const q = Number(fila[ca]) || 0; const p = P.sku[k];
      const prod = (cp >= 0 && fila[cp] ? String(fila[cp]).trim() : '') || (p && p.nombre) || k;
      if (p) {
        ws[A(r, cC)] = { t: 'n', v: p.costo, z: MON };
        ws[A(r, cV)] = { t: 'n', v: Math.round(q * p.costo * 100) / 100, f: colQ + (r + 1) + '*' + colC + (r + 1), z: MON };
        total += q * p.costo;
      } else {
        ws[A(r, cC)] = { t: 's', v: q ? 'sin precio' : '' };
      }
      det.push({ k, prod, q, p });
    }
    const rt = ultima + 1;
    const colV = X.utils.encode_col(cV);
    ws[A(rt, cC)] = { t: 's', v: 'TOTAL', s: B };
    ws[A(rt, cV)] = { t: 'n', v: Math.round(total * 100) / 100, f: 'SUM(' + colV + (h + 2) + ':' + colV + (ultima + 1) + ')', z: MON, s: B };
    const ref = X.utils.decode_range(ws['!ref'] || 'A1');
    ref.e.c = Math.max(ref.e.c, cV); ref.e.r = Math.max(ref.e.r, rt); ws['!ref'] = X.utils.encode_range(ref);
    const cols = ws['!cols'] || []; cols[cC] = { wch: 14 }; cols[cV] = { wch: 16 }; ws['!cols'] = cols;

    // Hoja resumen: de más a menos dinero
    const con = det.filter((x) => x.q && x.p).sort((a, b) => b.q * b.p.costo - a.q * a.p.costo);
    const sinP = det.filter((x) => x.q && !x.p);
    const cajas = con.reduce((s, x) => s + x.q, 0);
    const aoa = [
      ['COSTO DEL INVENTARIO EN ALMACÉN · ' + nombre.replace(/\.xls[xm]?$/i, '')],
      ['Costo por caja = ' + (P.costoEs || 'nota de precios de Heineken') + ' · ' + P.fuente + ' (vigencia ' + P.vigencia + ')'],
      [],
      ['Total', null, cajas, null, total],
      [],
      ['Clave', 'Producto', 'Cajas en almacén', 'Costo caja', 'Costo total', '% del total', 'Nota'],
    ];
    const r0 = aoa.length;
    con.forEach((x) => aoa.push([Number(x.k), x.prod, x.q, x.p.costo, x.q * x.p.costo, total ? x.q * x.p.costo / total : 0, x.p.estimado ? x.p.nota : (x.p.nota || '')]));
    if (sinP.length) { aoa.push([]); aoa.push(['Sin precio en la nota (no suman al total):']); sinP.forEach((x) => aoa.push([Number(x.k), x.prod, x.q])); }
    const w2 = X.utils.aoa_to_sheet(aoa);
    w2.A1.s = { font: { bold: true, name: 'Arial', sz: 13 } };
    w2.A4.s = B; w2.C4.s = B; w2.C4.z = '#,##0'; w2.E4.s = { font: { bold: true, name: 'Arial', sz: 12 } }; w2.E4.z = MON0;
    for (let c = 0; c < 7; c++) { const a = A(r0 - 1, c); if (w2[a]) w2[a].s = HDR; }
    con.forEach((x, i) => { const r = r0 + i; w2[A(r, 2)].z = '#,##0'; w2[A(r, 3)].z = MON; w2[A(r, 4)].z = MON; w2[A(r, 4)].f = 'C' + (r + 1) + '*D' + (r + 1); w2[A(r, 5)].z = '0.0%'; });
    if (con.length) { w2.C4.f = 'SUM(C' + (r0 + 1) + ':C' + (r0 + con.length) + ')'; w2.E4.f = 'SUM(E' + (r0 + 1) + ':E' + (r0 + con.length) + ')'; }
    w2['!cols'] = [{ wch: 8 }, { wch: 38 }, { wch: 12 }, { wch: 12 }, { wch: 15 }, { wch: 10 }, { wch: 48 }];
    X.utils.book_append_sheet(wb, w2, 'COSTO INVENTARIO');
    wb.SheetNames = ['COSTO INVENTARIO', ...wb.SheetNames.filter((s) => s !== 'COSTO INVENTARIO')];

    const out = X.write(wb, { bookType: 'xlsx', type: 'array', cellStyles: true });
    return { u: new Uint8Array(out), nombre: nombre.replace(/\.xls[xm]?$/i, '') + ' CON COSTOS.xlsx', total };
  }
  window.CPN_COSTEAR = costear;
})();
