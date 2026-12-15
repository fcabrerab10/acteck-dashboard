// Cabina · motor puro de la franja de negocio (5.0.0 · 2026-12-08).
// Fernando: «me importa la facturación, lo pendiente por facturar, la mercancía en camino y el inventario actual»,
// más sell out, margen, devoluciones y bonificaciones. Ocho cifras; las de un período se voltean entre el mes y el año a hoy.
//   armarCabina({ medidas, cuotaAnual, cuotasMes, sellout, inventario, surtido, transito, precios, hoy })
//     → { facturacion, porFacturar, enCamino, inventario, sellOut, devoluciones, bonificaciones, margen }
// Reglas que ya existían y aquí se respetan:
//   · el % de cuota se mide con VENTA NETA (4.22.0); la cifra grande es lo facturado (Fact Neta);
//   · los % nunca se promedian: se recalculan con los totales;
//   · si falta un dato la cifra queda en null (se pinta «—»), nunca en 0.
const N = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const div = (a, b) => (b > 0 ? a / b : null);
export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Cuota del mes y acumulada a ese mes. `cuotaAnual` (cuotas_canales TOTAL) manda; si no, la suma mensual. */
export function cuotasDe({ cuotaAnual = null, cuotasMes = [], anio, mes }) {
  if (N(cuotaAnual) > 0) return { mes: N(cuotaAnual) / 12, ytd: (N(cuotaAnual) * mes) / 12 };
  const delAnio = (cuotasMes || []).filter((c) => Number(c.anio) === anio);
  if (!delAnio.length) return { mes: null, ytd: null };
  // Cuota de venta (la ideal), la misma de Sell in, Inicio y Análisis; antes tomaba la mínima y el % salía más alto.
  const de = (m) => { const c = delAnio.find((x) => Number(x.mes) === m); return N(c?.cuota_ideal) || N(c?.cuota_min); };
  let ytd = 0; for (let m = 1; m <= mes; m += 1) ytd += de(m);
  return { mes: de(mes) || null, ytd: ytd || null };
}

/** Monto en camino: Σ piezas × precio de compra (USD) × TC, por embarque; `esteMes` = ETA dentro del mes en curso
 *  (lo ya vencido también cuenta como «llega este mes»: sigue sin entrar). */
export function enCaminoDe({ transito = [], precios = [], tc = 17, anio, mes }) {
  const precio = new Map();
  for (const p of precios || []) {
    const k = `${p.po}|${p.codigo}`; const v = N(p.unit_price);
    if (v > 0 && v > (precio.get(k) || 0)) precio.set(k, v);
  }
  const finMes = `${anio}-${String(mes).padStart(2, '0')}-31`;
  let total = 0, esteMes = 0, sinPrecio = 0, proximo = null;
  for (const t of transito || []) {
    const det = Array.isArray(t.embarques_detalle) ? t.embarques_detalle : [];
    for (const e of det) {
      const pz = N(e.cantidad); if (!(pz > 0)) continue;
      const up = precio.get(`${e.po}|${t.sku}`);
      if (!up) { sinPrecio += 1; continue; }
      const monto = pz * up * tc;
      total += monto;
      const eta = e.eta ? String(e.eta).slice(0, 10) : null;
      if (eta && eta <= finMes) esteMes += monto;
      if (eta && (!proximo || eta < proximo)) proximo = eta;
    }
  }
  return { total: total || null, esteMes, sinPrecio, proximo };
}

export function armarCabina({ medidas = [], cuotaAnual = null, cuotasMes = [], sellout = [], inventario = null, surtido = null, transito = [], precios = [], tc: tcHoy = null, hoy = new Date() } = {}) {
  const anio = hoy.getFullYear(), mes = hoy.getMonth() + 1;
  const delAnio = (medidas || []).filter((m) => Number(m.anio) === anio);
  const m = delAnio.find((x) => Number(x.mes) === mes) || null;
  const prev = mes > 1 ? delAnio.find((x) => Number(x.mes) === mes - 1) || null : null;
  const suma = (k) => delAnio.reduce((s, x) => s + N(x[k]), 0);
  const q = cuotasDe({ cuotaAnual, cuotasMes, anio, mes });

  const facturacion = {
    mes: { monto: m ? N(m.fact_neta) : null, cuota: q.mes, pct: m && q.mes ? div(N(m.venta_neta), q.mes) : null, etiqueta: MESES_CORTOS[mes - 1] },
    anio: { monto: delAnio.length ? suma('fact_neta') : null, cuota: q.ytd, pct: delAnio.length && q.ytd ? div(suma('venta_neta'), q.ytd) : null, etiqueta: `${anio} a hoy` },
  };

  // Sell out: el mes que se enseña es el último CERRADO con dato (el mes en curso llega por semanas y a medias).
  const so = new Map();
  for (const r of sellout || []) {
    if (Number(r.anio) !== anio || r.importe == null) continue;
    so.set(Number(r.mes), (so.get(Number(r.mes)) || 0) + N(r.importe));
  }
  let mesSo = null;
  for (let k = mes - 1; k >= 1; k -= 1) if (so.get(k) > 0) { mesSo = k; break; }
  if (mesSo == null && so.get(mes) > 0) mesSo = mes;
  const soAnio = [...so.values()].reduce((s, v) => s + v, 0);
  const sellOut = {
    mes: { monto: mesSo ? so.get(mesSo) : null, etiqueta: mesSo ? MESES_CORTOS[mesSo - 1] : null, enCurso: mesSo && mesSo !== mes && so.get(mes) > 0 ? { monto: so.get(mes), etiqueta: MESES_CORTOS[mes - 1] } : null },
    anio: { monto: so.size ? soAnio : null, etiqueta: `${anio} a hoy` },
  };

  const margen = {
    pct: m ? div(N(m.contribucion), N(m.fact_neta)) : null,
    real: m ? div(N(m.utilidad_comercial), N(m.venta_neta)) : null,
    etiqueta: MESES_CORTOS[mes - 1],
    previo: prev ? { pct: div(N(prev.contribucion), N(prev.fact_neta)), etiqueta: MESES_CORTOS[mes - 2] } : null,
  };

  // Por facturar = SÓLO lo que ya está en orden de surtido (OS). El ERP todavía no nos manda las OS; el inventario
  // apartado (existencia − disponible) NO sirve: mezcla reservados y sale muy arriba (Fernando, 2026-12-08). Mientras
  // no llegue `surtido` (monto de las OS abiertas) la cifra queda en null: no se inventa.
  const porFacturar = surtido && surtido.monto != null ? { monto: N(surtido.monto), ordenes: N(surtido.ordenes) } : { monto: null, ordenes: 0 };

  // Devoluciones y bonificaciones: en positivo, con su peso sobre lo facturado bruto (mes y año a hoy).
  const resta = (k) => ({
    mes: { monto: m ? Math.abs(N(m[k])) : null, pct: m ? div(Math.abs(N(m[k])), N(m.fact_bruta)) : null, etiqueta: MESES_CORTOS[mes - 1] },
    anio: { monto: delAnio.length ? Math.abs(suma(k)) : null, pct: delAnio.length ? div(Math.abs(suma(k)), suma('fact_bruta')) : null, etiqueta: `${anio} a hoy` },
  });
  const devoluciones = resta('devoluciones'), bonificaciones = resta('bonificaciones');

  const usd = N(inventario?.compra_usd_pendiente), mx17 = N(inventario?.costo_compra_tc17);
  const tc = N(tcHoy) > 0 ? N(tcHoy) : (usd > 0 && mx17 > 0 ? mx17 / usd : 17);
  const enCamino = { ...enCaminoDe({ transito, precios, tc, anio, mes }), etiquetaMes: MESES_CORTOS[mes - 1] };

  const inv = inventario ? { monto: N(inventario.inv_actual) || null, piezas: N(inventario.inv_actual_piezas), dias: inventario.dias_inv != null ? Math.round(N(inventario.dias_inv)) : null } : { monto: null, piezas: 0, dias: null };

  return { anio, mes, facturacion, porFacturar, enCamino, inventario: inv, sellOut, devoluciones, bonificaciones, margen };
}

/** Tono de la barra de cuota (mismo criterio que Inicio): rojo < 60 · naranja < 85 · azul < 100 · verde. */
export const tonoCuota = (p) => (p == null ? 'gris' : p >= 1 ? 'verde' : p >= 0.85 ? 'azul' : p >= 0.6 ? 'naranja' : 'rojo');
