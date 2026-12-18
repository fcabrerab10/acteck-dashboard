// Cálculos puros de Inicio · sin React, sin red. Entrada: data de useInicioData + alertas + modo ('mes' | 'anio').
// Los % (MC, MUC, lost profit) se calculan SIEMPRE al agregar, nunca se suman ni se promedian.
import { compacto } from '../../../lib/format.js';
import { MESES, MESES_LARGO, CLIENTES, DIAS_AGENDA } from './config';
import { isoLocal } from '../../../lib/format.js';
import { dsoPonderado } from '../../../lib/cartera.js';
import { agruparTransitoPorPO } from '../../../lib/transito.js';
import { inventarioDesdeVista } from '../../../lib/medidas';
import { SEV_ORDEN } from '../../../lib/alertas';

const N = (v) => Number(v) || 0;
const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + N(f(x)), 0);
const pctDe = (a, b) => (b > 0 ? (a / b) * 100 : null);
const delta = (a, b) => (b ? ((a - b) / Math.abs(b)) * 100 : null);
const iso = (d) => isoLocal(d);

// ── Agregado de medidas del director sobre un conjunto de filas (cualquier grano)
export function agg(rows) {
  const t = { fact_bruta: 0, devoluciones: 0, rmas: 0, bonificaciones: 0, fact_neta: 0, venta_neta: 0, costo_venta_neta: 0, contribucion: 0, utilidad_comercial: 0, piezas: 0, n: 0 };
  rows.forEach((r) => {
    t.fact_bruta += N(r.fact_bruta); t.devoluciones += N(r.devoluciones); t.rmas += N(r.rmas); t.bonificaciones += N(r.bonificaciones);
    t.fact_neta += N(r.fact_neta); t.venta_neta += N(r.venta_neta); t.costo_venta_neta += N(r.costo_venta_neta);
    t.contribucion += N(r.contribucion); t.utilidad_comercial += N(r.utilidad_comercial); t.piezas += N(r.piezas_venta_neta); t.n++;
  });
  t.mc = t.fact_neta ? (t.contribucion / t.fact_neta) * 100 : null;
  t.muc = t.venta_neta ? (t.utilidad_comercial / t.venta_neta) * 100 : null;
  t.lost = t.devoluciones + t.rmas + t.bonificaciones; // negativo
  t.lostPct = t.fact_bruta ? (Math.abs(t.lost) / t.fact_bruta) * 100 : null;
  t.ticket = t.piezas > 0 ? t.venta_neta / t.piezas : null;
  return t;
}

// Filtro de periodo: modo 'mes' → sólo mesActual · modo 'anio' → YTD (1..mesActual)
const enPeriodo = (modo, mesActual) => (r) => (modo === 'mes' ? N(r.mes) === mesActual : N(r.mes) <= mesActual);
const mesesDe = (modo, mesActual) => (modo === 'mes' ? [mesActual] : Array.from({ length: mesActual }, (_, i) => i + 1));

// ── Cuotas: cuotas_canales (TOTAL / canal, anual) con fallback a Σ cuotas_mensuales (todos los clientes)
function cuotas(d, anio, mesActual) {
  const total = d.cuotasCanales.find((c) => String(c.dimension_tipo).toUpperCase() === 'TOTAL');
  const anual = total ? N(total.meta_facturacion) : sum(d.cuotasMensuales, (c) => c.cuota_ideal);
  const fuente = total ? 'cuotas_canales' : d.cuotasMensuales.length ? 'cuotas_mensuales' : null;
  const mes = (m) => (total ? anual / 12 : sum(d.cuotasMensuales.filter((c) => N(c.mes) === m), (c) => c.cuota_ideal));
  const ytd = sum(mesesDe('anio', mesActual), mes);
  const porCanal = {};
  d.cuotasCanales.forEach((c) => { if (String(c.dimension_tipo).toLowerCase() === 'canal') porCanal[String(c.dimension_valor).toUpperCase()] = { anual: N(c.meta_facturacion), margen: c.meta_margen_pct != null ? N(c.meta_margen_pct) : null }; });
  return { anual, mes, ytd, fuente, porCanal, margenObjetivo: total?.meta_margen_pct != null ? N(total.meta_margen_pct) : null };
}

// ── Cartera: último corte por cliente
function cartera(estados) {
  const ult = {};
  estados.forEach((e) => { if (!ult[e.cliente] || e.fecha_corte > ult[e.cliente].fecha_corte) ult[e.cliente] = e; });
  const filas = Object.values(ult).map((e) => ({ cliente: e.cliente, corte: e.fecha_corte, saldo: N(e.saldo_actual), vencido: N(e.saldo_vencido), mas90: N(e.aging_mas90), dso: e.dso != null ? N(e.dso) : null }));
  const saldo = sum(filas, (f) => f.saldo), vencido = sum(filas, (f) => f.vencido), mas90 = sum(filas, (f) => f.mas90);
  const dso = dsoPonderado(filas, { soloConSaldo: true });
  const corte = filas.reduce((m, f) => (f.corte > m ? f.corte : m), '') || null;
  return { filas: filas.sort((a, b) => b.vencido - a.vencido), saldo, vencido, mas90, dso, corte, pctVencido: pctDe(vencido, saldo) };
}

// Tránsito por PO para Inicio (arribos de 7 días y «En camino»). Agrupado y ETA: src/lib/transito.js (única
// implementación). Particularidades de Inicio que se conservan: cuenta también renglones sin PO (bajo «sin PO») y sin
// piezas, estatus/CEDIS del primer renglón, y con la misma ETA respeta el orden de llegada. `skus` = SKUs distintos.
function posDeTransito(transito, costo) {
  return agruparTransitoPorPO(transito, {
    exigirPo: false, exigirCantidad: false, cabecera: 'primera', desempate: null,
    alCrear: () => ({ valor: 0, descripcion: null }),
    porRenglon: (o, { sku, piezas }) => { o.valor += piezas * N(costo[sku]); },
  }).map((o) => ({ ...o, skus: o.skusDistintos }));
}

// ── Inventario comercial + tránsito (agrupado por PO) + arribos ≤ 7 días
//
// 2026-09-12: el valor, las piezas y la cobertura ya NO se calculan aquí.
// Salen de `v_medidas_inventario` con las medidas del director:
//   Inv Actual  = Σ CostoInventario · almacén no exclusivo de Inventario · Rama PRODUCTO
//   Dias de Inv = Inv Actual / CV Últimos 3 Meses × 90  (3 meses CERRADOS)
// Antes Inicio hacía Σ inventario × AVG(costopromedio) sobre v_inventario_comercial
// y dividía entre cv3/90 — daba un número distinto al de Inventario global y al
// de Visión General. v_inventario_comercial se sigue leyendo SÓLO para tener el
// costo por SKU con el que se valúa el tránsito.
function inventario(d, hoyISO, limiteISO) {
  const m = inventarioDesdeVista(d.medInv) || {};
  const costo = {};
  d.inv.forEach((r) => { costo[r.sku] = N(r.costo_promedio); });
  const valor = m.inv_actual;
  const piezas = m.inv_actual_piezas;
  const skus = m.skus_con_stock;
  const cobertura = m.dias_inv != null ? Math.round(m.dias_inv) : null;

  let transitoPzs = 0, transitoValor = 0, transitoSinCosto = 0;
  d.transito.forEach((r) => {
    const c = costo[r.sku];
    if (c == null) transitoSinCosto += N(r.cantidad);
    transitoPzs += N(r.cantidad); transitoValor += N(r.cantidad) * N(c);
  });
  const porPo = posDeTransito(d.transito, costo);
  const arribos = porPo.filter((o) => o.eta && o.eta >= hoyISO && o.eta <= limiteISO);
  return {
    valor, piezas, skus, cobertura, transitoPzs, transitoValor, transitoSinCosto,
    pos: porPo.length, arribos,
    invTotal: m.inv_total, diasInvTotal: m.dias_inv_total != null ? Math.round(m.dias_inv_total) : null,
    cv3: m.cv_ultimos_3_meses, costoPromedio: m.costo_promedio, actualizado: m.actualizado,
  };
}

// ── Sell-out del cliente: último mes cerrado con datos (< mesActual) + YoY
function selloutCerrado(rows, anio, mesActual) {
  const de = (a, m) => sum(rows.filter((r) => N(r.anio) === a && N(r.mes) === m), (r) => r.monto);
  let mes = null;
  for (let m = mesActual - 1; m >= 1; m--) if (de(anio, m) > 0) { mes = m; break; }
  if (!mes) return null;
  const monto = de(anio, mes), prev = de(anio - 1, mes);
  return { mes, monto, yoy: delta(monto, prev) };
}

// ── Agenda de los próximos 7 días (pagos, arribos, marketing, eventos) ordenada por fecha
function agenda(d, inv, sensible) {
  const items = [];
  d.pagos.forEach((p) => items.push({ id: `p${p.id}`, fecha: p.fecha_compromiso, tipo: 'Pago', tone: 'orange', titulo: p.concepto || p.categoria || 'Pago', sub: p.cliente, monto: N(p.monto), clienteKey: p.cliente, pagina: 'pagos' }));
  inv.arribos.forEach((a) => items.push({ id: `a${a.po}`, fecha: a.eta, tipo: 'Arribo', tone: 'blue', titulo: `PO ${a.po}`, sub: `${Math.round(a.piezas).toLocaleString('es-MX')} pzs · ${a.skus} SKUs${a.cedis ? ` · ${a.cedis}` : ''}`, monto: sensible ? a.valor : null, pagina: 'inventarioGlobal' }));  // valuado a costo promedio
  d.marketing.forEach((m) => items.push({ id: `m${m.id}`, fecha: m.fecha, tipo: 'Marketing', tone: 'purple', titulo: m.nombre, sub: [m.cliente, m.tipo].filter(Boolean).join(' · '), monto: N(m.inversion) || null, clienteKey: m.cliente, pagina: 'marketing' }));
  d.eventosEquipo.forEach((e) => items.push({ id: `e${e.id}`, fecha: e.fecha_ini, tipo: 'Evento', tone: 'gray', titulo: e.titulo, sub: e.tipo, monto: null }));
  d.eventosCliente.forEach((e) => items.push({ id: `c${e.id}`, fecha: e.fecha, tipo: 'Evento', tone: 'gray', titulo: e.descripcion || 'Evento con cliente', sub: [e.cliente, e.lugar].filter(Boolean).join(' · '), monto: null, clienteKey: e.cliente, pagina: 'home' }));
  return items.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
}

const fmtM = (n) => `$${compacto(Math.abs(n))}`;

// ── Resumen principal
// enCurso: el periodo elegido es el mes/año en curso (2026-10-01: el director elige cualquier mes de cualquier año;
// sólo el mes en curso se prorratea al mismo día contra el año anterior).
export function calcular(d, alertas, { anio, mesActual, hoy, modo, sensible = true, clientesVisibles = null, enCurso = true }) {
  const hoyISO = iso(hoy), limiteISO = iso(new Date(hoy.getTime() + DIAS_AGENDA * 86400000));
  const filtro = enPeriodo(modo, mesActual), otroModo = modo === 'mes' ? 'anio' : 'mes', filtroOtro = enPeriodo(otroModo, mesActual);
  const cur = agg(d.medidas.filter((r) => N(r.anio) === anio && filtro(r)));
  const prev = agg(d.medidas.filter((r) => N(r.anio) === anio - 1 && filtro(r)));
  const otro = agg(d.medidas.filter((r) => N(r.anio) === anio && filtroOtro(r)));
  const otroPrev = agg(d.medidas.filter((r) => N(r.anio) === anio - 1 && filtroOtro(r)));
  const q = cuotas(d, anio, mesActual);
  const cuotaPeriodo = modo === 'mes' ? q.mes(mesActual) : q.ytd;
  const cuotaOtro = modo === 'mes' ? q.ytd : q.mes(mesActual);
  // Alcance de cuota sobre VENTA NETA (2026-12-07, Fernando): bruta − devoluciones − notas de crédito − bonificaciones.
  // Las cifras de sell in de la pantalla siguen siendo Fact Neta; sólo lo que se compara contra la cuota va en venta neta.
  // Regla del CRM (2026-12-18): % de cuota = Fact Neta ÷ Cuota Venta.
  const pctCuota = pctDe(cur.fact_neta, cuotaPeriodo), pctOtro = pctDe(otro.fact_neta, cuotaOtro), pctAnual = pctDe(agg(d.medidas.filter((r) => N(r.anio) === anio)).fact_neta, q.anual);

  // Mes en curso: el año anterior se prorratea al mismo día del mes (MTD vs MTD), si no el YoY
  // compararía 9 días contra 30. En YTD no hace falta (meses completos hasta el actual).
  const diasMes = new Date(anio, mesActual, 0).getDate(), diaHoy = enCurso ? Math.max(1, hoy.getDate()) : diasMes;
  const factorMes = enCurso ? Math.min(1, diaHoy / diasMes) : 1;
  const proMes = (v) => v * factorMes;
  const pro = modo === 'mes' ? proMes : (v) => v, proOtro = otroModo === 'mes' ? proMes : (v) => v;
  const yoy = delta(cur.fact_neta, pro(prev.fact_neta)), yoyOtro = delta(otro.fact_neta, proOtro(otroPrev.fact_neta));
  const yoyUtilidad = delta(cur.utilidad_comercial, pro(prev.utilidad_comercial));
  const dMc = cur.mc != null && prev.mc != null ? cur.mc - prev.mc : null;
  const yoyLabel = modo === 'mes' && enCurso ? 'YoY a mismo día' : modo === 'mes' ? `vs ${MESES[mesActual - 1]} ${anio - 1}` : `vs ${anio - 1}`;

  // Run-rate del mes en curso vs mismo mes del año anterior (siempre del mes actual)
  const mesRow = agg(d.medidas.filter((r) => N(r.anio) === anio && N(r.mes) === mesActual));
  const mesPrev = agg(d.medidas.filter((r) => N(r.anio) === anio - 1 && N(r.mes) === mesActual));
  const runRate = enCurso && mesRow.fact_neta > 0 ? (mesRow.fact_neta / diaHoy) * diasMes : 0;
  const runRateYoy = delta(runRate, mesPrev.fact_neta);

  const cart = cartera(d.estados);
  const inv = inventario(d, hoyISO, limiteISO);
  const activas = alertas || [];
  const decision = activas.filter((a) => a.severidad === 'critica' || a.severidad === 'alta');
  inv.skusRiesgo = activas.filter((a) => a.tipo === 'stock_vs_transito').length;

  // Clientes con pestaña
  const meses = mesesDe(modo, mesActual);
  const clientes = CLIENTES.filter((c) => !clientesVisibles || clientesVisibles.includes(c.key)).map((c) => {
    const fact = sum(d.factCli.filter((r) => r.cliente_key === c.key && N(r.anio) === anio && meses.includes(N(r.mes))), (r) => r.monto);
    const factPrev = sum(d.factCli.filter((r) => r.cliente_key === c.key && N(r.anio) === anio - 1 && meses.includes(N(r.mes))), (r) => r.monto);
    const cuota = sum(d.cuotasMensuales.filter((x) => x.cliente === c.key && meses.includes(N(x.mes))), (x) => x.cuota_ideal);
    const med = agg(d.medidasCli.filter((r) => r.cliente_key === c.key && N(r.anio) === anio && filtro(r)));
    const medPrev = agg(d.medidasCli.filter((r) => r.cliente_key === c.key && N(r.anio) === anio - 1 && filtro(r)));
    const alerta = activas.filter((a) => a.cliente_key === c.key).sort((a, b) => (SEV_ORDEN[a.severidad] ?? 9) - (SEV_ORDEN[b.severidad] ?? 9))[0] || null;
    return { ...c, fact, factPrev, yoy: delta(fact, pro(factPrev)), cuota, pct: pctDe(fact, cuota), mc: med.mc, dMc: med.mc != null && medPrev.mc != null ? med.mc - medPrev.mc : null, sellout: selloutCerrado(d.sellout[c.key] || [], anio, mesActual), alerta, nAlertas: activas.filter((a) => a.cliente_key === c.key).length };
  });

  // Canales
  const factorCuota = modo === 'mes' ? 1 / 12 : mesActual / 12; // cuotas_canales es anual
  const porCanal = {};
  d.medidasCanal.forEach((r) => { if (!filtro(r)) return; const k = r.canal || 'otros'; (porCanal[k] || (porCanal[k] = { cur: [], prev: [] }))[N(r.anio) === anio ? 'cur' : 'prev'].push(r); });
  const canales = Object.entries(porCanal).map(([canal, g]) => {
    const a = agg(g.cur), p = agg(g.prev), qc = q.porCanal[canal.toUpperCase()];
    const cuota = qc ? qc.anual * factorCuota : null;
    return { canal, fact: a.fact_neta, vn: a.venta_neta, prev: p.fact_neta, yoy: delta(a.fact_neta, pro(p.fact_neta)), cuota, pct: cuota ? pctDe(a.fact_neta, cuota) : null, mc: a.mc, dMc: a.mc != null && p.mc != null ? a.mc - p.mc : null, margenObjetivo: qc?.margen ?? null, piezas: a.piezas };
  }).filter((c) => c.fact !== 0 || c.prev !== 0).sort((a, b) => b.fact - a.fact);
  const totalCanales = sum(canales, (c) => c.fact);

  // Serie últimos 12 meses (termina en el mes actual)
  const by = new Map(d.medidas.map((r) => [`${r.anio}-${r.mes}`, r]));
  const serie = Array.from({ length: 12 }, (_, i) => {
    let m = mesActual - 11 + i, a = anio; if (m <= 0) { m += 12; a -= 1; }
    const r = by.get(`${a}-${m}`) || {}; const fn = N(r.fact_neta), c = N(r.contribucion);
    return { key: `${a}-${m}`, label: `${MESES[m - 1]}${m === 1 || i === 0 ? ` ${String(a).slice(2)}` : ''}`, fn, c, mc: fn ? (c / fn) * 100 : null, actual: a === anio && m === mesActual };
  });

  // Comparativo mes a mes del año elegido contra el anterior (el director se mueve entre meses desde aquí)
  const mesesAnio = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const a = agg(d.medidas.filter((r) => N(r.anio) === anio && N(r.mes) === m));
    const p = agg(d.medidas.filter((r) => N(r.anio) === anio - 1 && N(r.mes) === m));
    const cuotaM = q.mes(m);
    const esCurso = enCurso && m === mesActual && modo === 'mes';
    return { mes: m, label: MESES[i], fn: a.fact_neta, vn: a.venta_neta, prev: p.fact_neta, cuota: cuotaM || null,
      yoy: a.fact_neta > 0 ? delta(a.fact_neta, esCurso ? proMes(p.fact_neta) : p.fact_neta) : null,
      pct: a.fact_neta > 0 ? pctDe(a.fact_neta, cuotaM) : null, mc: a.mc, mcPrev: p.mc, dMc: a.mc != null && p.mc != null ? a.mc - p.mc : null,
      contribucion: a.contribucion, piezas: a.piezas, conDatos: a.fact_neta !== 0 || a.n > 0, enCurso: esCurso };
  });
  const ultimoMesConDatos = mesesAnio.reduce((u, x) => (x.conDatos ? x.mes : u), 0);
  // El año anterior se compara a los mismos meses que lleva el año elegido (ene–sep vs ene–sep), no contra sus 12 meses.
  const hastaMes = ultimoMesConDatos || 12;
  // Si el último mes del año elegido es el mes en curso, ese mes del año anterior entra prorrateado a mismo día.
  const mesEnCursoDelAnio = anio === hoy.getFullYear() && hastaMes === hoy.getMonth() + 1;
  const fPrev = mesEnCursoDelAnio ? Math.min(1, Math.max(1, hoy.getDate()) / new Date(anio, hastaMes, 0).getDate()) : 1;
  const escalar = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' || (typeof v === 'string' && v !== '' && !Number.isNaN(Number(v))) ? N(v) * fPrev : v]));
  const anual = agg(d.medidas.filter((r) => N(r.anio) === anio));
  const anualPrev = agg(d.medidas.filter((r) => N(r.anio) === anio - 1 && N(r.mes) <= hastaMes).map((r) => (N(r.mes) === hastaMes ? { ...escalar(r), anio: r.anio, mes: r.mes } : r)));
  const comparativo = { meses: mesesAnio, ultimoMesConDatos, hastaMes, anual, anualPrev, yoyAnual: delta(anual.fact_neta, anualPrev.fact_neta), cuotaAnual: q.anual,
    mesesArriba: mesesAnio.filter((x) => x.yoy != null && x.yoy >= 0).length, mesesConDatos: mesesAnio.filter((x) => x.yoy != null).length,
    mejor: mesesAnio.filter((x) => x.yoy != null).sort((a, b) => b.yoy - a.yoy)[0] || null, peor: mesesAnio.filter((x) => x.yoy != null).sort((a, b) => a.yoy - b.yoy)[0] || null };

  // ── Negocio (2026-10-02): mix del período por dimensión, sell out consolidado, en camino y camino del producto
  const dimRows = d.dimMes || [];
  const vnCanal = new Map(canales.map((c) => [String(c.canal).toUpperCase(), c.vn]));   // venta neta del período por canal
  const mix = (dim) => {
    const m = new Map();
    dimRows.filter((r) => r.dimension === dim && filtro(r)).forEach((r) => {
      const k = r.valor || 'Otros';
      const o = m.get(k) || (m.set(k, { key: k, cur: 0, prev: 0, piezas: 0, contribucion: 0 }), m.get(k));
      if (N(r.anio) === anio) { o.cur += N(r.venta); o.piezas += N(r.piezas); o.contribucion += N(r.contribucion); } else if (N(r.anio) === anio - 1) o.prev += N(r.venta);
    });
    const total = sum([...m.values()], (x) => x.cur);
    return [...m.values()].map((x) => {
      const qc = dim === 'canal' ? q.porCanal[String(x.key).toUpperCase()] : null;
      const cuota = qc ? qc.anual * factorCuota : null;
      const vn = qc ? x.cur : null;   // lo facturado del canal (Fact Neta)
      return { ...x, share: pctDe(x.cur, total), yoy: delta(x.cur, pro(x.prev)), mc: x.cur ? (x.contribucion / x.cur) * 100 : null, cuota, pct: cuota && vn != null ? pctDe(vn, cuota) : null };
    }).filter((x) => x.cur !== 0 || x.prev !== 0).sort((a, b) => b.cur - a.cur);
  };
  const mixes = { canal: mix('canal'), marca: mix('marca'), categoria: mix('categoria') };

  const so = d.soCuentas || [];
  const enP = (r, a) => N(r.anio) === a && filtro(r);
  const cuentasMap = new Map();
  so.forEach((r) => {
    const o = cuentasMap.get(r.cuenta) || (cuentasMap.set(r.cuenta, { cuenta: r.cuenta, nombre: r.nombre, canal: r.canal_sellout, propio: !!r.propio, cur: 0, prev: 0, sellIn: 0, piezas: 0, inv: null, invPiezas: null, invSemana: null, ultimoMes: 0 }), cuentasMap.get(r.cuenta));
    if (enP(r, anio)) { o.cur += N(r.importe); o.sellIn += N(r.sell_in); o.piezas += N(r.cantidad); if (N(r.importe) > 0 && N(r.mes) > o.ultimoMes) o.ultimoMes = N(r.mes); }
    if (enP(r, anio - 1)) o.prev += N(r.importe);
    if (N(r.anio) === anio && r.inv_valor != null && (o.invSemana == null || N(r.mes) * 100 + N(r.inv_semana) > o.invSemana)) { o.inv = N(r.inv_valor); o.invPiezas = N(r.inv_piezas); o.invSemana = N(r.mes) * 100 + N(r.inv_semana); }
  });
  const cuentas = [...cuentasMap.values()].filter((x) => x.cur > 0 || x.prev > 0).map((x) => ({ ...x, yoy: delta(x.cur, x.prev), soSi: x.sellIn > 0 ? x.cur / x.sellIn : null })).sort((a, b) => b.cur - a.cur);
  const soTotal = sum(cuentas, (x) => x.cur), soPrev = sum(cuentas, (x) => x.prev), soSellIn = sum(cuentas, (x) => x.sellIn);
  const soSerie = Array.from({ length: 12 }, (_, i) => {
    let m = mesActual - 11 + i, a = anio; if (m <= 0) { m += 12; a -= 1; }
    const rows = so.filter((r) => N(r.anio) === a && N(r.mes) === m);
    return { key: `${a}-${m}`, label: `${MESES[m - 1]}${m === 1 || i === 0 ? ` ${String(a).slice(2)}` : ''}`, so: sum(rows, (r) => r.importe), si: sum(rows, (r) => r.sell_in), actual: a === anio && m === mesActual };
  });
  const invCuentas = cuentas.filter((x) => x.inv != null);
  const sellOut = { cuentas, total: soTotal, prev: soPrev, yoy: delta(soTotal, soPrev), sellIn: soSellIn, soSi: soSellIn > 0 ? soTotal / soSellIn : null, serie: soSerie,
    invValor: sum(invCuentas, (x) => x.inv), invCuentas: invCuentas.length, nCuentas: cuentas.filter((x) => x.cur > 0).length };

  // En camino: tránsito agrupado por mes de llegada (ETA) + próximo arribo + atrasados (ETA < hoy)
  const porMesEta = new Map();
  let atrasados = { pos: 0, piezas: 0, valor: 0 };
  const posAll = posDeTransito(d.transito, Object.fromEntries(d.inv.map((r) => [r.sku, N(r.costo_promedio)])));
  posAll.forEach((o) => {
    if (!o.eta) { const k = 'sin ETA'; const g = porMesEta.get(k) || (porMesEta.set(k, { key: k, label: 'Sin fecha', orden: '9999-99', pos: 0, piezas: 0, valor: 0 }), porMesEta.get(k)); g.pos++; g.piezas += o.piezas; g.valor += o.valor; return; }
    if (o.eta < hoyISO) { atrasados.pos++; atrasados.piezas += o.piezas; atrasados.valor += o.valor; }
    const k = o.eta.slice(0, 7); const [ya, ym] = k.split('-').map(Number);
    const g = porMesEta.get(k) || (porMesEta.set(k, { key: k, label: `${MESES[ym - 1]} ${String(ya).slice(2)}`, orden: k, pos: 0, piezas: 0, valor: 0 }), porMesEta.get(k));
    g.pos++; g.piezas += o.piezas; g.valor += o.valor;
  });
  const proximos = posAll.filter((o) => o.eta && o.eta >= hoyISO).sort((a, b) => a.eta.localeCompare(b.eta)).slice(0, 5);
  const enCamino = { porMes: [...porMesEta.values()].sort((a, b) => a.orden.localeCompare(b.orden)), proximos, atrasados, pos: posAll.length, piezas: inv.transitoPzs, valor: inv.transitoValor };

  const CAMINO_LABEL = { produccion: 'En producción', pendiente_modular: 'Pendiente de modular', por_consolidar: 'Por consolidar', por_zarpar: 'Por zarpar', transito: 'Navegando', concluido: 'Concluido', rechazado: 'Rechazado', sin_embarque: 'Sin embarque' };
  const CAMINO_ORDEN = ['produccion', 'pendiente_modular', 'por_consolidar', 'por_zarpar', 'transito'];
  const camino = (d.camino || []).filter((r) => CAMINO_ORDEN.includes(r.bucket_estatus)).map((r) => ({ key: r.bucket_estatus, label: CAMINO_LABEL[r.bucket_estatus] || r.bucket_estatus, pos: N(r.pos), piezas: N(r.piezas), valor: N(r.valor_mxn) })).sort((a, b) => CAMINO_ORDEN.indexOf(a.key) - CAMINO_ORDEN.indexOf(b.key));
  inv.skusAgotados = d.invGlobal?.skus_agotados != null ? N(d.invGlobal.skus_agotados) : null;

  // Hero: título y sub por reglas
  const nDec = decision.length;
  const mesL = MESES_LARGO[mesActual - 1];
  const fraseDec = nDec === 0 ? 'Sin asuntos críticos pendientes.' : nDec === 1 ? 'Un asunto requiere decisión hoy.' : `${['Dos', 'Tres', 'Cuatro', 'Cinco'][nDec - 2] || nDec} asuntos requieren decisión hoy.`;
  let titulo;
  if (modo === 'mes') {
    const margenTxt = sensible ? ` con margen del ${cur.mc != null ? cur.mc.toFixed(1) : '—'} %` : '';
    const yoyTxtM = yoy == null ? '' : `, ${Math.abs(yoy).toFixed(0)} % ${yoy >= 0 ? 'arriba' : 'abajo'} de ${MESES[mesActual - 1].toLowerCase()} ${anio - 1}`;
    const verbo = enCurso ? 'va al' : 'cerró al';
    titulo = !cur.fact_neta ? `${mesL} ${anio} sin ventas registradas en el ERP.${enCurso ? ` ${fraseDec}` : ''}`
      : pctCuota == null ? `${mesL} ${anio} ${enCurso ? 'lleva' : 'cerró en'} ${fmtM(cur.fact_neta)}${margenTxt}${yoyTxtM}.${enCurso ? ` ${fraseDec}` : ''}`
      : `${mesL} ${anio} ${verbo} ${Math.round(pctCuota)} % de cuota${margenTxt}${yoyTxtM}.${enCurso ? ` ${fraseDec}` : ''}`;
  } else {
    const yoyTxt = yoy == null ? '' : `, ${Math.abs(yoy).toFixed(0)} % ${yoy >= 0 ? 'arriba' : 'abajo'} de ${anio - 1}`;
    const cerrado = anio < hoy.getFullYear();
    titulo = pctCuota == null ? `${anio} ${cerrado ? 'cerró en' : 'lleva'} ${fmtM(cur.fact_neta)}${yoyTxt}.` : `${anio} ${cerrado ? 'cerró al' : 'va al'} ${Math.round(pctCuota)} % de la cuota anual${yoyTxt}.`;
  }
  const sub = [
    cuotaPeriodo > 0 ? `Fact Neta ${fmtM(cur.fact_neta)} de ${fmtM(cuotaPeriodo)} de cuota` : `Fact Neta ${fmtM(cur.fact_neta)} · sin cuota cargada`,
    runRate > 0 ? `run-rate ${mesL.slice(0, 3)} ${fmtM(runRate)}${runRateYoy != null ? ` (${runRateYoy >= 0 ? '+' : ''}${runRateYoy.toFixed(0)} % vs ${mesL.slice(0, 3)} ${anio - 1})` : ''}` : null,
    sensible ? `utilidad comercial ${fmtM(cur.utilidad_comercial)}` : `${Math.round(cur.piezas).toLocaleString("es-MX")} pzs netas`,
    cart.vencido > 0 ? `cartera vencida ${fmtM(cart.vencido)}` : 'cartera sin vencidos',
  ].filter(Boolean).join(' · ');

  return {
    modo, otroModo, anio, mesActual, mesL, cur, prev, otro, otroPrev, cuota: q, cuotaPeriodo, cuotaOtro, pctCuota, pctOtro, pctAnual, yoy, yoyOtro, yoyUtilidad, yoyLabel, dMc,
    runRate, runRateYoy, mesRow, mesPrev, comparativo, enCurso, mixes, sellOut, enCamino, camino, cartera: cart, inv, alertas: activas, decision, clientes, canales, totalCanales, serie, titulo, sub,
    agenda: agenda(d, inv, sensible), auditoria: d.auditoria, hayDatos: d.medidas.length > 0, sensible,
  };
}
