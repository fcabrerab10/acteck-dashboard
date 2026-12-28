// Sell in · «Día a día» (5.0.90 · 2026-12-28) — motor PURO.
// Un mes contra el anterior alineados por DÍA HÁBIL (día hábil 1 con día hábil 1). Días hábiles = lunes a
// viernes, sin quitar festivos (así cuenta el CRM: diciembre de 2026 = 23). Lo facturado en sábado o domingo
// se suma al día hábil anterior (si el mes empieza en fin de semana, al primero).
// (No se llama diaADia.js: en macOS chocaría con DiaADia.jsx.) Pruebas: node --test scripts/test-dia-a-dia.mjs
const N = (v) => Number(v) || 0;

/** Días del mes que caen de lunes a viernes. */
export function diasHabiles(anio, mes) {
  const fin = new Date(anio, mes, 0).getDate(), out = [];
  for (let d = 1; d <= fin; d++) { const w = new Date(anio, mes - 1, d).getDay(); if (w !== 0 && w !== 6) out.push(d); }
  return out;
}

/** Qué día hábil es `hoy` dentro de su mes (los ya empezados, hoy incluido) y cuántos tiene el mes. */
export function diaHabilDe(hoy = new Date()) {
  const hab = diasHabiles(hoy.getFullYear(), hoy.getMonth() + 1);
  return { n: hab.filter((d) => d <= hoy.getDate()).length, de: hab.length };
}

export function mesAnterior(anio, mes) { return mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 }; }

/** Lo facturado en cada día hábil del mes. `hasta` = cuántos días hábiles ya cuentan (todos en un mes cerrado). */
export function serieMes(filas, anio, mes, hoy = new Date()) {
  const hab = diasHabiles(anio, mes), v = hab.map(() => 0);
  for (const r of filas || []) {
    if (N(r.anio) !== anio || N(r.mes) !== mes) continue;
    const d = N(r.dia);
    let i = -1;
    for (let k = 0; k < hab.length; k++) { if (hab[k] <= d) i = k; else break; }
    v[i < 0 ? 0 : i] += N(r.fact_neta);
  }
  const enCurso = anio === hoy.getFullYear() && mes === hoy.getMonth() + 1;
  const futuro = anio > hoy.getFullYear() || (anio === hoy.getFullYear() && mes > hoy.getMonth() + 1);
  const hasta = futuro ? 0 : enCurso ? hab.filter((d) => d <= hoy.getDate()).length : hab.length;
  return { anio, mes, dias: hab, valores: v, hasta, enCurso };
}

export function estadisticas(s, n = s.hasta) {
  const v = s.valores.slice(0, Math.min(n, s.dias.length));
  if (!v.length) return null;
  const total = v.reduce((a, b) => a + b, 0);
  const iMax = v.indexOf(Math.max(...v)), iMin = v.indexOf(Math.min(...v));
  return { n: v.length, total, promedio: total / v.length, max: { v: v[iMax], dia: s.dias[iMax] }, min: { v: v[iMin], dia: s.dias[iMin] } };
}

/**
 * armarDiaADia(filas, { anio, mes, hoy }) → { actual, anterior, datos, a, b, bMes }
 *   datos: una fila por día hábil (el mes más largo de los dos) con el día y el acumulado de cada mes;
 *   a = cifras del mes · b = las del anterior AL MISMO día hábil · bMes = el anterior completo.
 */
export function armarDiaADia(filas, { anio, mes, hoy = new Date() }) {
  const p = mesAnterior(anio, mes);
  const actual = serieMes(filas, anio, mes, hoy), anterior = serieMes(filas, p.anio, p.mes, hoy);
  const largo = Math.max(actual.dias.length, anterior.dias.length);
  let ca = 0, cb = 0;
  const datos = Array.from({ length: largo }, (_, i) => {
    const hayA = i < actual.hasta, hayB = i < anterior.dias.length;
    if (hayA) ca += actual.valores[i];
    if (hayB) cb += anterior.valores[i];
    return { x: String(i + 1), habil: i + 1, diaA: actual.dias[i] ?? null, diaB: anterior.dias[i] ?? null,
      dia: hayA ? actual.valores[i] : null, diaAnt: hayB ? anterior.valores[i] : null, acum: hayA ? ca : null, acumAnt: hayB ? cb : null };
  });
  return { actual, anterior, datos, a: estadisticas(actual), b: estadisticas(anterior, actual.hasta), bMes: estadisticas(anterior, anterior.dias.length) };
}
