// Apoyo comercial por tipo (puro · 2026-12-15).
// Fernando: protección de precios = descuentos · marketing = lo que se va usando para marketing mes a mes ·
// rebate fondo sell out = lo que el cliente se gana por llegar a sus objetivos · promociones = promociones de algún
// descuento · otros = lo demás, que se pueda abrir y ver el detalle. Sólo lo ve la gente interna.
const N = (v) => Number(v) || 0;

export const TIPOS_APOYO = [
  { id: 'precios', label: 'Protección de precios', nota: 'descuentos', es: (c) => /^BINC/.test(c) },
  { id: 'marketing', label: 'Marketing', nota: 'lo que se va usando para marketing', es: (c) => c === 'BVND-202' },
  { id: 'rebate', label: 'Rebate', nota: 'lo que gana por llegar a sus objetivos', es: (c) => c === 'BVND-201' },
  { id: 'promos', label: 'Promociones', nota: 'promociones de algún descuento', es: (c) => /^BPRM/.test(c) },
  { id: 'otros', label: 'Otros', nota: 'lo demás, por concepto', es: () => true },
];
const titulo = (t) => { const s = String(t || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };

/**
 * filas de v_bonificaciones_concepto_mes (monto negativo = apoyo dado) → apoyo del año hasta `mesMax`, por tipo,
 * con sus 12 meses y sus conceptos. `base` = lo facturado en el mismo período (para el %).
 */
export function apoyoPorTipo(filas = [], anio, mesMax = 12, base = 0) {
  const tipos = TIPOS_APOYO.map((t) => ({ id: t.id, label: t.label, nota: t.nota, monto: 0, meses: Array(12).fill(0), conceptos: new Map() }));
  for (const r of filas) {
    if (N(r.anio) !== anio || N(r.mes) > mesMax) continue;
    const cod = String(r.concepto_codigo || '').toUpperCase();
    const t = tipos[TIPOS_APOYO.findIndex((x) => x.es(cod))];
    const v = -N(r.monto);
    t.monto += v; t.meses[N(r.mes) - 1] += v;
    const c = t.conceptos.get(cod) || { codigo: cod, concepto: titulo(r.concepto), monto: 0, meses: Array(12).fill(0) };
    c.monto += v; c.meses[N(r.mes) - 1] += v; t.conceptos.set(cod, c);
  }
  const total = tipos.reduce((s, t) => s + t.monto, 0);
  return {
    total, pctBase: base > 0 ? (total / base) * 100 : null,
    tipos: tipos.filter((t) => Math.abs(t.monto) >= 1).map((t) => ({ ...t, pct: total ? (t.monto / total) * 100 : 0, conceptos: [...t.conceptos.values()].sort((a, b) => b.monto - a.monto) })),
  };
}
