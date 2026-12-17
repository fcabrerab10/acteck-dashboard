// Motor puro del Sell out de Digitalife v5 (2026-12-17). Sin React ni red: lo prueba scripts/test-sellout-digitalife.mjs.
// Digitalife manda ventas por día (sin folio), inventario semanal (stock, costo convenio, precio de venta, días sin
// venta) y ensambles (folio, modelo, componente): de ahí salen las PCs armadas, los componentes que se van en PCs,
// los días de inventario por SKU y la venta por semana.

const N = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const DIAS_MES = (anio, mes) => new Date(anio, mes, 0).getDate();

/** Los tres meses cerrados anteriores a `hoy` (pueden cruzar de año): [{ anio, mes, dias }]. */
export function mesesCerrados(hoy = new Date(), n = 3) {
  const out = [];
  let y = hoy.getFullYear(), m = hoy.getMonth(); // m = mes anterior en base 1
  for (let i = 0; i < n; i++) {
    if (m < 1) { m = 12; y -= 1; }
    out.unshift({ anio: y, mes: m, dias: DIAS_MES(y, m) });
    m -= 1;
  }
  return out;
}

/** Piezas por SKU en los meses dados (filas de v_sellout_digitalife_sku_mes). → Map sku → { pz, ens, monto, pzSuelto, montoSuelto } */
export function ventaEnMeses(skuMes = [], meses = []) {
  const llaves = new Set(meses.map((x) => `${x.anio}-${x.mes}`));
  const m = new Map();
  for (const r of skuMes) {
    if (!llaves.has(`${Number(r.anio)}-${Number(r.mes)}`)) continue;
    const c = m.get(r.sku) || { pz: 0, ens: 0, monto: 0, pzSuelto: 0, montoSuelto: 0 };
    c.pz += N(r.piezas); c.ens += N(r.piezas_ensamble); c.monto += N(r.monto);
    c.pzSuelto += N(r.piezas_suelto); c.montoSuelto += N(r.monto_suelto);
    m.set(r.sku, c);
  }
  return m;
}

/** Días que alcanza un inventario al ritmo de `pz` vendidas en `dias`. null si no hay venta. */
export function diasDe(stock, pz, dias) {
  if (!(pz > 0) || !(dias > 0)) return null;
  return Math.round(N(stock) / (pz / dias));
}

/** Tono de los días de inventario contra el objetivo del cliente (Digitalife 90). */
export function tonoDias(dias, objetivo = 90) {
  if (dias == null) return 'neutral';
  if (dias < objetivo / 3) return 'red';
  if (dias > objetivo * 1.35) return 'orange';
  return 'green';
}

/** PCs armadas por mes del año: [{ mes, pcs, c1, c2, c3 }] (filas de v_sellout_ensambles_pc). */
export function pcsPorMes(filas = [], anio) {
  const out = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, pcs: 0, c1: 0, c2: 0, c3: 0 }));
  for (const r of filas) {
    if (Number(r.anio) !== anio) continue;
    const o = out[Number(r.mes) - 1]; if (!o) continue;
    const pcs = N(r.pcs), c = N(r.componentes);
    o.pcs += pcs;
    if (c >= 3) o.c3 += pcs; else if (c === 2) o.c2 += pcs; else o.c1 += pcs;
  }
  return out;
}

/** Del mes: cuántas PCs llevaron gabinete, fuente y monitor nuestros (por la combinación de familias). */
export function mezclaDelMes(filas = [], anio, mes) {
  const o = { pcs: 0, gabinete: 0, fuente: 0, monitor: 0, enfriamiento: 0 };
  for (const r of filas) {
    if (Number(r.anio) !== anio || Number(r.mes) !== mes) continue;
    const pcs = N(r.pcs), combo = String(r.combo || '').toLowerCase();
    o.pcs += pcs;
    if (combo.includes('gabinete')) o.gabinete += pcs;
    if (combo.includes('fuente')) o.fuente += pcs;
    if (combo.includes('monitor')) o.monitor += pcs;
    if (combo.includes('enfriamiento')) o.enfriamiento += pcs;
  }
  return o;
}

/**
 * Componentes que más se van en PCs en los meses dados, con lo que le queda al cliente.
 * inv = Map sku → { stock }. → [{ sku, enPcs, vendidas, stock, dias }]
 */
export function componentesEnPcs(skuMes = [], meses = [], inv = new Map(), tope = 7) {
  const dias = meses.reduce((s, x) => s + x.dias, 0);
  const out = [];
  for (const [sku, v] of ventaEnMeses(skuMes, meses)) {
    if (!(v.ens > 0)) continue;
    const stock = N(inv.get(sku)?.stock);
    out.push({ sku, enPcs: v.ens, vendidas: v.pz, stock, dias: stock > 0 ? diasDe(stock, v.pz, dias) : 0 });
  }
  return out.sort((a, b) => b.enPcs - a.enPcs).slice(0, tope);
}

/** Semana ISO 8601 de una fecha 'AAAA-MM-DD' → { anio, semana }. */
export function semanaIso(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const f = new Date(Date.UTC(y, m - 1, d));
  f.setUTCDate(f.getUTCDate() + 4 - (f.getUTCDay() || 7));
  const anio = f.getUTCFullYear();
  const semana = Math.ceil(((f - Date.UTC(anio, 0, 1)) / 86400000 + 1) / 7);
  return { anio, semana };
}

/**
 * Venta por semana de un SKU con el inventario de cada semana.
 * ventas = [{ fecha, cantidad }] sueltas · ensambles = [{ fecha, cantidad }] · fotos = [{ anio, semana, stock }].
 * Devuelve las últimas `n` semanas que terminan en la más reciente con dato: [{ anio, semana, pz, ens, stock }].
 */
export function ventaPorSemana(ventas = [], ensambles = [], fotos = [], n = 12) {
  const m = new Map();
  const llave = (a, s) => a * 100 + s;
  const celda = (a, s) => { const k = llave(a, s); if (!m.has(k)) m.set(k, { anio: a, semana: s, pz: 0, ens: 0, stock: null }); return m.get(k); };
  for (const r of ventas) { if (!r.fecha) continue; const w = semanaIso(r.fecha); celda(w.anio, w.semana).pz += N(r.cantidad); }
  for (const r of ensambles) { if (!r.fecha) continue; const w = semanaIso(r.fecha); celda(w.anio, w.semana).ens += N(r.cantidad); }
  for (const f of fotos) { if (!f.anio || !f.semana) continue; const c = celda(N(f.anio), N(f.semana)); c.stock = (c.stock || 0) + N(f.stock); }
  const llaves = [...m.keys()].sort((a, b) => a - b);
  if (!llaves.length) return [];
  // Semanas corridas hasta la última con dato (una semana sin venta sale en cero, no desaparece).
  const out = [];
  let { anio, semana } = m.get(llaves[llaves.length - 1]);
  for (let i = 0; i < n; i++) {
    out.unshift(m.get(llave(anio, semana)) || { anio, semana, pz: 0, ens: 0, stock: null });
    semana -= 1;
    if (semana < 1) { anio -= 1; semana = semanaIso(`${anio}-12-28`).semana; }
  }
  return out;
}

/** Margen del cliente en el SKU: precio de venta contra su costo. → { pct, porPieza } o null. */
export function margenCliente(precio, costo) {
  if (!(precio > 0) || !(costo > 0)) return null;
  return { pct: (precio - costo) / precio * 100, porPieza: precio - costo };
}

/**
 * PCEL: semanas de su venta-marca (una fila por clave de PCEL y semana) → las últimas `n` semanas reportadas con
 * venta e inventario sumados, y su costo promedio de hoy y de la primera de esas semanas.
 * filas = [{ anio, semana, vta_semana, inventario, costo_promedio }]
 */
export function semanasPcel(filas = [], n = 12) {
  const m = new Map();
  for (const r of filas) {
    const a = N(r.anio), w = N(r.semana); if (!a || !w) continue;
    const k = a * 100 + w;
    const c = m.get(k) || { anio: a, semana: w, pz: 0, ens: 0, stock: 0, costo: 0 };
    c.pz += N(r.vta_semana); c.stock += N(r.inventario); c.costo = Math.max(c.costo, N(r.costo_promedio));
    m.set(k, c);
  }
  const semanas = [...m.keys()].sort((x, y) => x - y).slice(-n).map((k) => m.get(k));
  const conCosto = semanas.filter((s) => s.costo > 0);
  return { semanas, costoHoy: conCosto.length ? conCosto[conCosto.length - 1].costo : 0, costoAntes: conCosto.length ? conCosto[0].costo : 0 };
}
