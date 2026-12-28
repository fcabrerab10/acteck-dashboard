// Pagos · qué propuestas del motor YA están pagadas según la hoja de control (5.0.92 · 2026-12-28) — PURO.
// Los eventos de la hoja entraron a `pagos` con `clave_calculo = 'hoja:<cliente>:<año>:<n>'` y su `periodo` es el mes
// en que se PAGÓ, no el que cubren; lo que cubren se lee del concepto («Rebate Enero», «Rebate Q1 Ene - Mar 26»,
// «Stand Sucursal Chapalita Mayo - Junio 2026», «Plan Mkt Mayo 2026»). Sin esto el motor y el cierre del cron volvían
// a proponer como «calculado» un rebate o un fijo que la hoja ya traía pagado.
// Lo usan el motor del panel (datos.js), el cierre (api/_pagos.js) y el panel de Cálculo. Pruebas: scripts/test-hoja-claves.mjs
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pm = (anio, mes) => `${anio}-${String(mes).padStart(2, '0')}`;
export const esDeHoja = (p) => String(p?.clave_calculo || '').startsWith('hoja:');

/** Meses (con año) que nombra un concepto. «A - B» es un rango; un año de 2 o 4 cifras tras el mes manda sobre `anioBase`. */
export function mesesDelConcepto(concepto, anioBase, mesPago = null) {
  const t = norm(concepto);
  const re = /\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic)\b\.?(?:\s+(?:de\s+)?(20\d{2}|\d{2})\b)?/g;
  const hallados = [];
  let m;
  while ((m = re.exec(t))) {
    const mes = MESES.indexOf(m[1].slice(0, 3)) + 1;
    const anio = m[2] ? (m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2])) : null;
    hallados.push({ mes, anio, ini: m.index, fin: re.lastIndex });
  }
  if (!hallados.length) return [];
  // El año escrito al final vale para los meses anteriores que no lo traen («Mayo - Junio 2026», «Ene - Mar 26»).
  let ultimo = null;
  for (let i = hallados.length - 1; i >= 0; i--) { if (hallados[i].anio) ultimo = hallados[i].anio; else if (ultimo) hallados[i].anio = ultimo; }
  const explicito = hallados.some((h) => h.anio);
  for (const h of hallados) if (!h.anio) h.anio = anioBase;
  // Sin año escrito, un mes posterior al del pago es del año anterior («Rebate Diciembre» pagado en enero).
  if (!explicito && mesPago) for (const h of hallados) if (h.mes > mesPago) h.anio = anioBase - 1;
  const out = [];
  for (let i = 0; i < hallados.length; i++) {
    const a = hallados[i], b = hallados[i + 1];
    const entre = b ? t.slice(a.fin, b.ini) : '';
    if (b && /^\s*(-|–|a|al)\s*$/.test(entre)) {
      // «Nov 25 - Mar 26»: el inicio de un rango que cruza de año es del año anterior al del final.
      if (a.mes > b.mes && a.anio === b.anio) a.anio = b.anio - 1;
      let y = a.anio, mm = a.mes;
      for (let k = 0; k < 24; k++) { out.push({ anio: y, mes: mm }); if (y === b.anio && mm === b.mes) break; mm++; if (mm > 12) { mm = 1; y++; } }
      i++;
    } else out.push({ anio: a.anio, mes: a.mes });
  }
  return out;
}

/** Lo que cubre un pago de la hoja: { cliente, tipo, slug, meses: ['2026-05'], trimestres: ['2026-Q1'] }. */
export function coberturaDeHoja(p) {
  if (!esDeHoja(p) || p.estado === 'cancelado') return null;
  const anioBase = Number(p?.detalle?.anio) || Number(String(p.periodo || '').slice(0, 4)) || null;
  const mesPago = Number(String(p.periodo || '').slice(5, 7)) || null;
  const t = norm(p.concepto);
  const meses = mesesDelConcepto(p.concepto, anioBase, mesPago).map((x) => pm(x.anio, x.mes));
  const trimestres = [];
  const q = /\bq([1-4])\b/.exec(t);
  if (q) {
    const conAnio = mesesDelConcepto(p.concepto, anioBase, mesPago);
    trimestres.push(`${conAnio.length ? conAnio[conAnio.length - 1].anio : anioBase}-Q${q[1]}`);
  }
  return { cliente: p.cliente, tipo: p.tipo, slug: slug(p.concepto), esRebate: /\brebate\b/.test(t), esPlanMkt: /\bplan\s+m(kt|arketing)\b/.test(t), meses, trimestres };
}

/** ¿La propuesta del motor ya está pagada según la hoja? Regla por tipo: rebate (mes o trimestre), fijo (mismo concepto y mes), marketing (plan del mes). */
export function cubiertaPorHoja(prop, coberturas) {
  const partes = String(prop?.clave || '').split(':');
  const [tipo, cliente, periodo, extra] = partes;
  return (coberturas || []).some((c) => {
    if (!c || c.cliente !== cliente) return false;
    if (tipo === 'rebate') return c.esRebate && (/Q/.test(periodo) ? c.trimestres.includes(periodo) : (c.meses.includes(periodo) && !c.trimestres.length));
    if (tipo === 'fijo') return !!extra && c.slug.includes(extra) && c.meses.includes(periodo);
    if (tipo === 'marketing') return c.esPlanMkt && c.meses.includes(periodo);
    return false;
  });
}

/** Claves de las propuestas ya cubiertas por la hoja. `pagos` = filas de `pagos` (se toman sólo las de la hoja). */
export function clavesCubiertas(propuestas, pagos) {
  const cob = (pagos || []).map(coberturaDeHoja).filter(Boolean);
  return new Set((propuestas || []).filter((p) => cubiertaPorHoja(p, cob)).map((p) => p.clave));
}
