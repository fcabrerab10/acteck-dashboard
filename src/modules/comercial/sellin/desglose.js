// De lo facturado a la venta neta (2026-12-22 · Fernando: «la tarjeta donde muestra la venta neta hazla reversible y ahí
// atrás pueda ver el desglose»). Medidas del director, tal cual:
//   Fact Neta  = Fact Bruta + Devoluciones
//   Venta Neta = Fact Neta + RMA's (notas de crédito) + Bonificaciones
// Devoluciones, notas de crédito y bonificaciones vienen en NEGATIVO del ERP: aquí no se les cambia el signo.
const N = (x) => Number(x) || 0;

export const CAMPOS_DESGLOSE = ['fact_bruta', 'devoluciones', 'fact_neta', 'rmas', 'bonificaciones', 'venta_neta'];
export const COLS_DESGLOSE = `anio,mes,${CAMPOS_DESGLOSE.join(',')}`;

/** Sólo las seis medidas de una fila o de un agregado (null si no hay nada). */
export function medidasDesglose(a) {
  if (!a) return null;
  const o = {};
  for (const k of CAMPOS_DESGLOSE) o[k] = N(a[k]);
  return o;
}

/** Suma mes a mes las filas de un año entre dos meses (incluidos). */
export function sumarDesglose(rows, anio, desde, hasta) {
  const o = medidasDesglose({});
  for (const r of rows || []) {
    const m = N(r.mes);
    if (N(r.anio) !== N(anio) || m < desde || m > hasta) continue;
    for (const k of CAMPOS_DESGLOSE) o[k] += N(r[k]);
  }
  return o;
}

const ETIQUETA = { fact_bruta: 'Fact. bruta', devoluciones: 'Devoluciones', fact_neta: 'Facturación', rmas: 'Notas de crédito', bonificaciones: 'Bonificaciones', venta_neta: 'Venta neta' };
const CORTA = { fact_bruta: 'Bruta', devoluciones: 'Devol.', fact_neta: 'Fact. neta', rmas: 'NC', bonificaciones: 'Bonif.', venta_neta: 'Venta neta' };
const SUBTOTAL = new Set(['fact_neta', 'venta_neta']);

/**
 * Renglones en orden de lectura: bruta · devoluciones · FACTURACIÓN · notas de crédito · bonificaciones · VENTA NETA.
 * `fuerte` = subtotal. Devuelve [] si no hubo movimiento (ni facturas ni ajustes).
 */
export function renglonesDesglose(a, { corto = false } = {}) {
  const m = medidasDesglose(a);
  if (!m || CAMPOS_DESGLOSE.every((k) => m[k] === 0)) return [];
  return CAMPOS_DESGLOSE.map((k) => ({ clave: k, k: (corto ? CORTA : ETIQUETA)[k], nombre: ETIQUETA[k], v: m[k], fuerte: SUBTOTAL.has(k) }));
}

/** Qué parte de lo facturado queda como venta neta (0–100; null sin facturación). Se recalcula, nunca se promedia. */
export function pctVentaNeta(a) {
  const m = medidasDesglose(a);
  return m && m.fact_neta > 0 ? (m.venta_neta / m.fact_neta) * 100 : null;
}
