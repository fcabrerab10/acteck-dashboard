// Inventario al cierre de mes · año vs año anterior (Inventario v5, 2026-12-09). Motor puro.
// Fuentes, en este orden por mes:
//   1. libro de los consultores (`libro_financiero`, hoja `inventario`: claves `inventario` y `rotacion` = días), sólo
//      los meses que el libro ya cerró (mes ≤ libro_mes de ese año);
//   2. la foto diaria del dashboard (`v_inventario_cv_mes`: inv_cierre_mes y días = inv ÷ CV 3 meses × 90);
//   3. el mes en curso = la medida oficial de hoy ([Inv Actual] y [Días de Inv]).
// Un mes sin dato queda en null (la línea se corta, nunca se pinta $0).
export const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const N = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };

/**
 * @param {object[]} libro  filas { anio, mes, clave, valor, libro_anio, libro_mes }
 * @param {object[]} foto   filas de v_inventario_cv_mes { anio, mes, inv_cierre_mes, cv_ultimos_3_meses }
 * @param {{ anio:number, mes:number, valor:number|null, dias:number|null }} hoy  mes en curso y medida oficial
 * @returns {{ actual:{v:(number|null)[], d:(number|null)[], fuente:string[]}, anterior:{v:[], d:[]}, ultimo:number }}
 */
export function serieInventarioAnual({ libro = [], foto = [], hoy }) {
  const anio = hoy.anio;
  const vacio = () => ({ v: Array(12).fill(null), d: Array(12).fill(null), fuente: Array(12).fill(null) });
  const out = { [anio]: vacio(), [anio - 1]: vacio() };
  for (const r of libro) {
    const y = Number(r.anio), m = Number(r.mes), s = out[y];
    if (!s || !(m >= 1 && m <= 12)) continue;
    // El libro de un año sólo vale hasta su último mes cerrado; un libro de un año posterior ya trae el año completo.
    if (Number(r.libro_anio) === y && m > Number(r.libro_mes)) continue;
    if (r.clave === 'inventario') { s.v[m - 1] = N(r.valor); s.fuente[m - 1] = 'libro'; }
    else if (r.clave === 'rotacion') { const d = N(r.valor); s.d[m - 1] = d == null ? null : Math.round(d); }
  }
  for (const r of foto) {
    const y = Number(r.anio), m = Number(r.mes), s = out[y];
    if (!s || !(m >= 1 && m <= 12) || s.v[m - 1] != null) continue;
    const inv = N(r.inv_cierre_mes), cv = N(r.cv_ultimos_3_meses);
    if (inv == null) continue;
    s.v[m - 1] = inv; s.fuente[m - 1] = 'foto';
    s.d[m - 1] = cv && cv > 0 ? Math.round((inv / cv) * 90) : null;
  }
  const a = out[anio];
  if (hoy.mes >= 1 && hoy.mes <= 12 && hoy.valor != null) {
    a.v[hoy.mes - 1] = N(hoy.valor); a.d[hoy.mes - 1] = hoy.dias != null ? Math.round(hoy.dias) : a.d[hoy.mes - 1]; a.fuente[hoy.mes - 1] = 'hoy';
  }
  for (let i = hoy.mes; i < 12; i++) { a.v[i] = null; a.d[i] = null; a.fuente[i] = null; } // meses que aún no llegan
  let ultimo = -1;
  a.v.forEach((v, i) => { if (v != null) ultimo = i; });
  return { actual: a, anterior: out[anio - 1], ultimo };
}

/** Lectura de un mes: valores de los dos años, diferencia % y cambio contra el mes anterior. */
export function lecturaMes(serie, i) {
  const a = serie.actual.v[i], b = serie.anterior.v[i];
  const prev = i > 0 ? serie.actual.v[i - 1] : serie.anterior.v[11];
  return {
    mes: MESES_CORTOS[i], actual: a, anterior: b,
    vsAnterior: a != null && b ? ((a - b) / b) * 100 : null,
    vsMesPrevio: a != null && prev != null ? a - prev : null,
    dias: serie.actual.d[i], diasAnterior: serie.anterior.d[i], fuente: serie.actual.fuente[i],
  };
}
