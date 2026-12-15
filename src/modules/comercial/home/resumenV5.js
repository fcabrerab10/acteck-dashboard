// Resumen del cliente v5 (2026-12-15) · cálculos puros de lo nuevo: cuota del trimestre, rebate en curso con lo que
// falta para el siguiente nivel, reparto para los pays, cobranza en tres cifras y vendedores de Dicotech.
// Sin React ni red. El rebate usa el MISMO núcleo que Pagos (pagosv3/progreso.js y motor.js).
import { rebateProgreso } from '../pagosv3/progreso.js';
import { qDeMes, mesesDeQ } from '../pagosv3/motor.js';
import { normalizarMarca, marcaDeSku } from '../../../lib/marcas.js';

const N = (v) => Number(v) || 0;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Cuota del trimestre en curso: sell in de sus tres meses contra la cuota ideal (y la mínima) de los tres. */
export function cuotaTrimestre(r, mes) {
  const q = qDeMes(mes), meses = mesesDeQ(q);
  const si = meses.reduce((s, m) => s + N(r.siCur.get(m)), 0);
  const ideal = meses.reduce((s, m) => s + N(r.cuotaDe(m).ideal), 0), min = meses.reduce((s, m) => s + N(r.cuotaDe(m).min), 0);
  return { q, si, ideal, min, pct: ideal > 0 ? (si / ideal) * 100 : null, pctMin: min > 0 ? (si / min) * 100 : null };
}

/**
 * Rebate en curso con la regla del cliente (la misma de Pagos) + lo que falta para el siguiente nivel.
 *   fact: [{ sku, anio, mes, monto }] · cuotas: [{ anio, mes, cuota_min }] · catDe(sku) → categoría en minúsculas
 * Por categoría (Digitalife): 'monitores' y 'sillas' son coincidencia exacta; lo demás cae a accesorios (regla de Pagos).
 */
export function rebateResumen({ fact = [], cuotas = [], regla, anio, mes, catDe = () => '' } = {}) {
  const p = rebateProgreso({ fact, cuotas, regla, anio, mes });
  if (!p) return null;
  if (p.modo === 'por_categoria') {
    const meses = mesesDeQ(qDeMes(mes)), pcts = regla.por_categoria || {}, por = {};
    Object.keys(pcts).forEach((k) => { por[k] = 0; });
    for (const f of fact) {
      if (N(f.anio) !== anio || !meses.includes(N(f.mes))) continue;
      const c = String(catDe(f.sku) || '').trim().toLowerCase();
      const destino = c === 'monitores' ? 'monitores' : c === 'sillas' ? 'sillas' : 'accesorios';
      if (destino in por) por[destino] += N(f.monto);
    }
    const filas = Object.keys(pcts).map((k) => ({ cat: k.charAt(0).toUpperCase() + k.slice(1), base: por[k], pct: N(pcts[k]), monto: Math.round(por[k] * N(pcts[k])) }));
    return { ...p, monto: filas.reduce((s, f) => s + f.monto, 0), filas, siguiente: null };
  }
  // Por niveles (mensual o trimestral): el siguiente nivel es el primero cuyo mínimo todavía no se alcanza.
  const tiers = (regla.tiers || []).slice().sort((a, b) => N(a.min_alcance) - N(b.min_alcance));
  const piso = Math.max(N(p.minimo), N(tiers[0]?.min_alcance));
  const sigTier = p.alcance < piso ? { ...tiers[0], min_alcance: piso } : tiers.find((t) => N(t.min_alcance) > p.alcance && N(t.pct) > N(p.pct));
  let siguiente = null;
  if (sigTier && p.cuota > 0) {
    const baseSig = N(sigTier.min_alcance) * p.cuota;
    siguiente = { pct: N(sigTier.pct), alcance: N(sigTier.min_alcance), falta: Math.max(0, baseSig - p.base), montoExtra: Math.max(0, Math.round(baseSig * N(sigTier.pct)) - N(p.monto)) };
  }
  return { ...p, siguiente };
}

/** Reparto por marca para los pays: [{ label, si, so }] del año a hoy, ordenado por lo que más pesa. */
export function repartoMarca(d, anio) {
  const si = {}, so = {};
  for (const x of d.facturacion || []) { if (N(x.anio) !== anio) continue; const k = normalizarMarca(d.marcas?.[String(x.sku)]?.marca) || marcaDeSku(x.sku) || 'Otras'; si[k] = (si[k] || 0) + N(x.monto); }
  for (const x of d.so?.marcaMes || []) { if (N(x.anio) !== anio) continue; const k = normalizarMarca(x.marca) || 'Otras'; so[k] = (so[k] || 0) + N(x.monto); }
  return [...new Set([...Object.keys(si), ...Object.keys(so)])].map((k) => ({ label: k, si: Math.max(0, si[k] || 0), so: Math.max(0, so[k] || 0) }))
    .filter((f) => f.si > 0 || f.so > 0).sort((a, b) => b.si + b.so - a.si - a.so);
}

/** Reparto del sell out por sucursal (Dicotech) con tiendas físicas vs en línea. El sell in no se factura por sucursal. */
export function repartoSucursal(d, cfg, anio) {
  const meta = {}; Object.entries(cfg.sucursalMeta || {}).forEach(([k, v]) => { meta[k.toLowerCase()] = v; });   // la fuente manda «DICOAGS2», «LEON2»…
  const by = {};
  for (const x of d.so?.sucursalMes || []) { if (N(x.anio) !== anio) continue; const k = x.sucursal || '(sin sucursal)'; by[k] = (by[k] || 0) + N(x.monto); }
  const filas = Object.entries(by).map(([k, so]) => { const m = meta[String(k).toLowerCase()] || { label: k, tipo: 'fisica' }; return { label: m.label, tipo: m.tipo, so: Math.max(0, so) }; }).filter((f) => f.so > 0).sort((a, b) => b.so - a.so);
  const total = filas.reduce((s, f) => s + f.so, 0), linea = filas.filter((f) => f.tipo === 'virtual').reduce((s, f) => s + f.so, 0);
  return { filas, total, pctLinea: total > 0 ? (linea / total) * 100 : null };
}

/** Junta las rebanadas chicas en «Otras» para que el pay no pase de `max` partes. filas: [{ label, v }] */
export function rebanadas(filas, max = 5) {
  const orden = filas.filter((f) => f.v > 0).sort((a, b) => b.v - a.v);
  if (orden.length <= max) return orden;
  return [...orden.slice(0, max - 1), { label: 'Otras', v: orden.slice(max - 1).reduce((s, f) => s + f.v, 0) }];
}

/** Cobranza en tres cifras: saldo, vencido y el próximo vencimiento (fecha y cuánto vence ese día) + antigüedad en %. */
export function cobranzaSimple(d, r, hoyIso) {
  const c = r.cartera, total = N(c.total) || N(c.saldo);
  const futuras = (d.detalle || []).filter((f) => f.vencimiento && String(f.vencimiento).slice(0, 10) >= hoyIso && N(f.saldo_actual) > 0);
  const fecha = futuras.reduce((m, f) => (!m || String(f.vencimiento) < m ? String(f.vencimiento).slice(0, 10) : m), null);
  const monto = fecha ? futuras.filter((f) => String(f.vencimiento).slice(0, 10) === fecha).reduce((s, f) => s + N(f.saldo_actual), 0) : 0;
  const s = (id) => (c.buckets?.[id] || []).reduce((a, f) => a + N(f.saldo), 0);
  const d30 = s('d1_30'), mas = s('d31_60') + s('d61_90') + s('mas90');
  const pct = (v) => (total > 0 ? Math.round((v / total) * 100) : 0);
  return {
    saldo: N(c.saldo) || total, vencido: N(c.vencido), corte: c.corte || null,
    proximo: fecha ? { fecha, monto, etiqueta: `${Number(fecha.slice(8, 10))} ${MESES[Number(fecha.slice(5, 7)) - 1]}` } : null,
    aging: { alDia: pct(Math.max(0, total - d30 - mas)), d30: pct(d30), mas: pct(mas) },
  };
}

/** Vendedores de Dicotech con venta de producto nuestro: los del último mes con dato, el total del año y quién va arriba. */
export function vendedoresMes(filas = [], anio, mes) {
  const delAnio = filas.filter((f) => N(f.anio) === anio && N(f.importe) > 0 && String(f.vendedor_nombre || '').trim());
  if (!delAnio.length) return null;
  const mesUsado = delAnio.some((f) => N(f.mes) === mes) ? mes : Math.max(...delAnio.map((f) => N(f.mes)));
  const by = {};
  for (const f of delAnio) { if (N(f.mes) !== mesUsado) continue; const k = String(f.vendedor_nombre).trim(); by[k] = (by[k] || 0) + N(f.importe); }
  const orden = Object.entries(by).sort((a, b) => b[1] - a[1]);
  return { mes: mesUsado, activos: orden.length, total: new Set(delAnio.map((f) => String(f.vendedor_nombre).trim())).size, top: orden[0] ? { nombre: orden[0][0], monto: orden[0][1] } : null, monto: orden.reduce((s, x) => s + x[1], 0) };
}
