// Página del cliente v5 (2026-12-08) · motor puro. Fernando: «la venta del mes pasado, la actual, el año, la cuota del
// mes, el sell out, el inventario y el margen»; «una gráfica lineal con sell in y sell out cruzado junto con inventario»;
// «una tabla con los productos, qué piezas se le han vendido en qué mes, cuánto inventario tiene, y el sell out… todo en
// una misma tarjeta, con renglones muy apretados».
import { medidasDesglose } from '../sellin/desglose.js';
import { MESES, N, idxMes, cuotaPeriodo, alcanceCuota, margenDe } from './calc.js';
import { esSkuProducto } from '../../../lib/sku.js';

/** Nombre de categoría en una sola forma: roadmap y ERP difieren en mayúsculas («Espacio de trabajo» / «Espacio de Trabajo»). */
export const categoriaDe = (txt) => { const t = String(txt || '').trim().toLowerCase(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };

/** Las siete cifras del mini drill y de la cabecera de la página. Lo que falta queda en null (se pinta «—»). */
export function cifrasCliente({ cliente, anio, mesMax, cuotas = null, mensualSO = [], cuenta = null, pendiente }) {
  const k = idxMes(anio, mesMax);
  const mes = cliente.mensual?.get?.(k) || null, prev = cliente.mensual?.get?.(k - 1) || null;
  const mesPrev = ((mesMax + 10) % 12) + 1;
  const cuotaMes = cuotaPeriodo(cuotas, cliente.cliente, anio, mesMax, 'mes');
  const ventaMes = mes ? N(mes.fact_neta) : 0;   // lo facturado: la misma cifra de la página del cliente propio y de la cuota
  // Sell out: último mes con venta de la cuenta (≤ mes elegido); el día 1 el mes en curso sale en $0.
  const filas = cuenta ? mensualSO.filter((r) => r.cuenta === cuenta) : [];
  const so = filas.filter((r) => N(r.anio) === anio && N(r.mes) <= mesMax && N(r.importe) > 0).sort((a, b) => N(b.mes) - N(a.mes))[0] || null;
  let inv = null;
  if (so && so.inv_piezas != null) {
    const kSo = idxMes(N(so.anio), N(so.mes));
    const pz3 = filas.reduce((s, r) => { const i = idxMes(N(r.anio), N(r.mes)); return i >= kSo - 3 && i < kSo ? s + N(r.cantidad) : s; }, 0);
    inv = { piezas: N(so.inv_piezas), valor: so.inv_valor == null ? null : N(so.inv_valor), semanas: pz3 > 0 && N(so.inv_piezas) > 0 ? N(so.inv_piezas) / (pz3 / 13) : null };
  }
  return {
    mesPrev: { etiqueta: MESES[mesPrev - 1], monto: prev ? N(prev.fact_neta) : 0 },
    mes: { etiqueta: MESES[mesMax - 1], monto: ventaMes },
    anio: { monto: N(cliente.ytd?.fact_neta), prev: N(cliente.ytdPrev?.fact_neta) },
    desglose: { mes: medidasDesglose(mes), anio: medidasDesglose(cliente.ytd) },
    porFacturar: pendiente,   // órdenes de surtido abiertas: undefined = no se pidió · null = sin conectar · { monto, ordenes }   // de lo facturado a la venta neta (cara de atrás)
    cuota: { monto: cuotaMes, pct: cuotaMes == null ? null : alcanceCuota(mes ? N(mes.fact_neta) : 0, cuotaMes) },
    sellOut: so ? { etiqueta: MESES[N(so.mes) - 1], monto: N(so.importe), soSi: N(so.sell_in) > 0 ? N(so.importe) / N(so.sell_in) : null } : null,
    reporta: !!cuenta,
    inventario: inv,
    margen: margenDe(cliente.ytd),
  };
}

/** Serie del año: sell in, sell out e inventario al cierre (en pesos). Meses futuros en null. */
export function serieMesAMes({ cliente, anio, hastaMes = 12, mensualSO = [], cuenta = null, invMes = [] }) {
  const so = new Map(), inv = new Map();
  if (cuenta) {
    for (const r of mensualSO) if (r.cuenta === cuenta && N(r.anio) === anio) so.set(N(r.mes), N(so.get(N(r.mes))) + N(r.importe));
    // Una foto por mes: la de la semana más reciente.
    const sem = new Map();
    for (const r of invMes) {
      if (N(r.anio) !== anio || r.valor == null) continue;
      const m = N(r.mes);
      if (!sem.has(m) || N(r.semana) >= sem.get(m)) { sem.set(m, N(r.semana)); inv.set(m, N(r.valor)); }
    }
  }
  return Array.from({ length: 12 }, (_, i) => {
    const mes = i + 1, futuro = mes > hastaMes;
    return {
      x: MESES[i], mes,
      sellIn: futuro ? null : N(cliente.mensual?.get?.(idxMes(anio, mes))?.fact_neta),
      sellOut: !cuenta || futuro ? null : N(so.get(mes)),
      inventario: futuro || !inv.has(mes) ? null : inv.get(mes),
    };
  });
}

/**
 * Tabla de productos: por SKU, lo que le vendimos y lo que vendió en cada mes de la ventana, sus totales y su inventario.
 * `unidad`: 'piezas' | 'pesos'. `nMeses`: 6 | 12 (termina en el mes elegido; puede cruzar de año).
 */
export function filasProductos({ detalle = [], skuSO = [], inventario = [], rd = new Map(), anio, mesMax, nMeses = 6, unidad = 'piezas' }) {
  const fin = idxMes(anio, mesMax), ini = fin - nMeses + 1;
  const meses = Array.from({ length: nMeses }, (_, i) => { const k = ini + i; return { k, etiqueta: MESES[k % 12] }; });
  const by = new Map();
  const fila = (sku, r) => {
    let f = by.get(sku);
    if (!f) {
      const m = rd.get(sku);
      f = { sku, descripcion: m?.descripcion || '', categoria: categoriaDe(m?.categoria || r?.categoria), si: new Array(nMeses).fill(0), so: new Array(nMeses).fill(0), totSi: 0, totSo: 0, pz3: 0, inv: null, invValor: null, semanas: null };
      by.set(sku, f);
    }
    return f;
  };
  for (const r of detalle) {
    const i = idxMes(r.anio, r.mes) - ini; if (i < 0 || i >= nMeses || !r.articulo) continue;
    const v = unidad === 'pesos' ? N(r.fact_neta) : N(r.piezas_venta_neta);
    const f = fila(r.articulo, r); f.si[i] += v; f.totSi += v;
  }
  for (const r of skuSO) {
    const k = idxMes(r.anio, r.mes), i = k - ini; if (!r.sku) continue;
    if (i >= 0 && i < nMeses) { const v = unidad === 'pesos' ? N(r.importe) : N(r.cantidad); const f = fila(r.sku, r); f.so[i] += v; f.totSo += v; }
    if (k > fin - 3 && k <= fin && by.has(r.sku)) by.get(r.sku).pz3 += N(r.cantidad);
  }
  // Inventario: la última foto de cada SKU.
  const ult = new Map();
  for (const r of inventario) {
    if (!r.sku) continue;
    const orden = N(r.anio) * 100 + N(r.semana), a = ult.get(r.sku);
    if (!a || orden > a.orden) ult.set(r.sku, { orden, stock: N(r.stock), valor: r.valor == null ? null : N(r.valor) });
  }
  for (const [sku, u] of ult) {
    if (!by.has(sku) && u.stock <= 0) continue;
    const f = fila(sku, null); f.inv = u.stock; f.invValor = u.valor;
  }
  // El ritmo de sell out de los SKUs que sólo entraron por inventario.
  for (const r of skuSO) { const k = idxMes(r.anio, r.mes); const f = by.get(r.sku); if (f && f.totSi === 0 && f.totSo === 0 && k > fin - 3 && k <= fin) f.pz3 += N(r.cantidad); }
  const filas = Array.from(by.values()).filter((f) => (f.totSi !== 0 || f.totSo !== 0 || N(f.inv) > 0) && (esSkuProducto(f.sku) || rd.has(f.sku)));   // sólo SKUs de producto
  for (const f of filas) if (f.inv != null && f.inv > 0 && f.pz3 > 0) f.semanas = f.inv / (f.pz3 / 13);
  const total = { si: new Array(nMeses).fill(0), so: new Array(nMeses).fill(0), totSi: 0, totSo: 0, inv: 0, invValor: 0, hayInv: false };
  for (const f of filas) {
    for (let i = 0; i < nMeses; i++) { total.si[i] += f.si[i]; total.so[i] += f.so[i]; }
    total.totSi += f.totSi; total.totSo += f.totSo;
    if (f.inv != null) { total.hayInv = true; total.inv += f.inv; total.invValor += N(f.invValor); }
  }
  const categorias = Array.from(new Set(filas.map((f) => f.categoria).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
  return { meses, filas, total, categorias };
}

/**
 * Estado del inventario de un SKU en el cliente, para los filtros de un toque (5.0.92):
 *   quiebre = agotado y sí lo vende · oportunidad = le quedan menos de 2 semanas y lo vende ·
 *   exceso = más de 12 semanas en piso, o tiene y no ha vendido en 3 meses. Misma regla que los colores de la tabla.
 */
export function estadoInventario(f) {
  if (f.inv == null) return null;
  if (f.inv <= 0) return f.pz3 > 0 ? 'quiebre' : null;
  if (!(f.pz3 > 0)) return 'exceso';
  if (f.semanas == null) return null;
  return f.semanas < 2 ? 'oportunidad' : f.semanas > 12 ? 'exceso' : null;
}

/** Sell out del año (hasta el mes elegido) por estatus del roadmap (RMI · RML · OUT · 2026…). En % del importe. */
export function shareEstatus({ skuSO = [], rd = new Map(), anio, mesMax }) {
  const m = new Map();
  let total = 0;
  for (const r of skuSO) {
    if (N(r.anio) !== anio || N(r.mes) > mesMax || !r.sku) continue;
    const v = N(r.importe); if (v <= 0) continue;
    const x = rd.get(r.sku);
    const e = x && x.en_roadmap !== false && x.rdmp ? String(x.rdmp).toUpperCase() : 'Fuera';
    m.set(e, N(m.get(e)) + v); total += v;
  }
  if (total <= 0) return [];
  return Array.from(m, ([estatus, monto]) => ({ estatus, monto, pct: (monto / total) * 100 })).sort((a, b) => b.monto - a.monto);
}

/** Tono del inventario de un SKU: agotado que sí vende, o más de 12 semanas en piso → rojo; menos de 2 → naranja. */
export function tonoInventario(f) {
  if (f.inv == null) return null;
  if (f.inv <= 0) return f.pz3 > 0 ? 'rojo' : null;
  if (f.semanas == null) return null;
  return f.semanas > 12 ? 'rojo' : f.semanas < 2 ? 'naranja' : null;
}

/** Participación de cada categoría en lo que le vendimos en el año (hasta el mes elegido). Top 6 + «Otras». */
export function shareCategorias({ detalle = [], rd = new Map(), anio, mesMax, top = 6 }) {
  const cat = new Map();
  let total = 0;
  for (const r of detalle) {
    if (N(r.anio) !== anio || N(r.mes) > mesMax) continue;
    const v = N(r.fact_neta); if (v <= 0) continue;
    const nombre = categoriaDe(rd.get(r.articulo)?.categoria || r.categoria) || 'Sin categoría';
    cat.set(nombre, N(cat.get(nombre)) + v); total += v;
  }
  if (total <= 0) return [];
  const orden = Array.from(cat, ([nombre, monto]) => ({ nombre, monto, pct: (monto / total) * 100 })).sort((a, b) => b.monto - a.monto);
  if (orden.length <= top + 1) return orden;
  const resto = orden.slice(top), m = resto.reduce((s, c) => s + c.monto, 0);
  return [...orden.slice(0, top), { nombre: 'Otras', monto: m, pct: (m / total) * 100, otros: true }];
}

/**
 * Tono del sell out de un mes contra su sell in (regla de 60 días de Fernando: vender al menos la mitad de lo que compra).
 * Sin sell in ese mes no hay contra qué medir → null. verde ≥ 50 % · naranja ≥ 25 % · rojo menos.
 */
export function tonoSellOut(si, so) {
  if (!(N(si) > 0)) return null;
  const r = N(so) / N(si);
  return r >= 0.5 ? 'verde' : r >= 0.25 ? 'naranja' : 'rojo';
}
