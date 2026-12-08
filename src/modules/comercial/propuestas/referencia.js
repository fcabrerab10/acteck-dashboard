// referencia.js — lo que el armador enseña para DECIDIR las piezas (2026-11-30). No sugiere ni marca nada solo
// (Fernando: «no me gustan los sugeridos automáticos»): sólo da la cuenta y el porqué en una línea.
//   Objetivo de inventario en el cliente: 60 días; Digitalife 90.
//   Ritmo: pesa más lo reciente — mes en curso llevado a mes completo ×3 (si ya va ≥ un tercio del mes),
//   último cerrado ×3, anterior ×2, el de antes ×1.
//   Faltan = ritmo × objetivo − su inventario, hacia arriba en múltiplos de 5.
const N = (v) => Number(v) || 0;

export const DIAS_OBJETIVO = { digitalife: 90 };
export const diasObjetivo = (clienteKey) => DIAS_OBJETIVO[clienteKey] || 60;

/** pz/mes ponderado. mesesKeys = [último cerrado, anterior, el de antes]; fraccionMes = parte del mes en curso ya cargada (0–1). */
export function ritmoDe(r, { mesesKeys = [], mesActualKey = '', fraccionMes = 0 } = {}) {
  const sm = r?.selloutMes || {};
  let num = 0, den = 0;
  [3, 2, 1].forEach((w, i) => { if (mesesKeys[i]) { num += N(sm[mesesKeys[i]]) * w; den += w; } });
  if (mesActualKey && fraccionMes >= 1 / 3) { num += (N(sm[mesActualKey]) / Math.min(1, fraccionMes)) * 3; den += 3; }
  return den > 0 ? num / den : 0;
}

/** Promedio mensual simple (2026-12-08, Fernando): los 3 meses cerrados + el mes corriente, entre los meses que
 *  de verdad han corrido (3 + la parte del mes en curso ya cargada), para que un mes a medias no lo baje. */
export function promedioDe(r, { mesesKeys = [], mesActualKey = '', fraccionMes = 0 } = {}) {
  const sm = r?.selloutMes || {};
  const frac = mesActualKey ? Math.max(0, Math.min(1, fraccionMes)) : 0;
  let suma = 0, n = 0;
  mesesKeys.slice(0, 3).forEach((k) => { if (k) { suma += N(sm[k]); n += 1; } });
  if (frac > 0) { suma += N(sm[mesActualKey]); n += frac; }
  return n > 0 ? suma / n : 0;
}

/** { ritmo, dias, objetivo, faltan, porQue } — dias = null si no vende. */
export function referenciaDe(r, opts = {}) {
  const objetivo = opts.objetivo || 60;
  const ritmo = ritmoDe(r, opts);
  const prom = promedioDe(r, opts);
  const stock = N(r?.invCliente);
  if (!(ritmo > 0)) return { ritmo: 0, prom, dias: null, objetivo, faltan: 0, porQue: stock > 0 ? `Tiene ${stock} pz y no ha vendido en estos meses` : 'Sin venta en estos meses' };
  const dias = Math.floor((stock / ritmo) * 30);
  const faltan = Math.max(0, Math.ceil(((ritmo * objetivo) / 30 - stock) / 5) * 5);
  const base = `Vende ${Math.round(ritmo)}/mes · tiene ${stock} (${dias} d)`;
  // `corto` va en la fila (el inventario y sus días ya tienen su columna); `porQue` completo en el tooltip.
  const corto = faltan > 0 ? `Vende ${Math.round(ritmo)}/mes · faltan ${faltan} para ${objetivo} d` : `Vende ${Math.round(ritmo)}/mes · ya cubre ${objetivo} d`;
  const mini = `${Math.round(ritmo)}/mes · ${faltan > 0 ? `faltan ${faltan}` : 'ya cubre'}`;   // una línea, para el renglón compacto
  return { ritmo, prom, dias, objetivo, faltan, corto, mini, porQue: faltan > 0 ? `${base} · le faltan ${faltan} para ${objetivo} d` : `${base} · ya cubre ${objetivo} d` };
}

/** Días en que queda el cliente si se le surten `piezas` (null si no vende). */
export const diasCon = (r, piezas, opts = {}) => { const ritmo = ritmoDe(r, opts); return ritmo > 0 ? Math.floor(((N(r?.invCliente) + N(piezas)) / ritmo) * 30) : null; };

/** Tono de los días contra el objetivo: rojo < la mitad · naranja < objetivo · normal. */
export const tonoDias = (dias, objetivo) => (dias == null ? 'gray' : dias < objetivo / 2 ? 'red' : dias < objetivo ? 'orange' : 'gray');

/**
 * Celda de mes: venta junto al inventario con el que ARRANCÓ el cliente (`inv` = { ini, max } o undefined).
 *   sin = arrancó con menos de la mitad de lo que vende al mes · res = se resurtió en el mes (subió ≥ 25 % y ≥ 5 pz)
 *   pct = qué tan surtido arrancó contra un mes de venta (5–100) para la barrita.
 */
export function celdaMes(venta, inv, ritmo) {
  if (!inv) return { venta: N(venta), hay: false };
  const ini = N(inv.ini), max = N(inv.max), base = Math.max(1, N(ritmo));
  const res = max >= ini * 1.25 && max - ini >= 5;
  const sin = !res && N(ritmo) > 0 && ini < N(ritmo) / 2;
  return { venta: N(venta), hay: true, ini, max, res, sin, pct: Math.max(5, Math.min(100, Math.round((Math.max(ini, res ? max : 0) / base) * 100))) };
}
