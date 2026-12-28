// Submayoreo · motor puro (sin red ni React). La compra de cada distribuidor sale de `v_submayoreo_sku_mes`
// (distribuidor × mayorista × año × mes × SKU), ya cuadrada con la regla del CRM.
import { normalizarMarca, marcaDeSku } from '../../../lib/marcas.js';
import { esDeProducto } from '../../../lib/sku.js';

export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const n = (v) => Number(v) || 0;
const div = (a, b) => (b > 0 ? a / b : null);
export const pctDe = (a, b) => { const r = div(a, b); return r == null ? null : r * 100; };
// Contra el año anterior; si el año anterior fue casi nada (menos del 10 % de este), no se compara: es cuenta nueva.
export const yoyDe = (act, ant) => (ant > 0 && ant >= Math.abs(act) * 0.1 ? (act - ant) / ant * 100 : null);
export const tonoCuota = (p) => (p == null ? 'gris' : p >= 100 ? 'verde' : p >= 80 ? 'naranja' : 'rojo');

/** Diccionario del roadmap: sku → { descripcion, categoria, familia, marca }. */
export function diccionario(roadmap = []) {
  const m = new Map();
  for (const r of roadmap || []) if (r?.sku) m.set(String(r.sku).toUpperCase(), r);
  return m;
}
const metaDe = (dic, sku) => {
  const r = dic?.get(sku);
  return {
    descripcion: r?.descripcion || '',
    categoria: r?.categoria || 'Sin categoría',
    familia: r?.familia || '',
    marca: normalizarMarca(r?.marca) || marcaDeSku(sku) || 'Otras',
  };
};

/** Memorias USB: cuentan para la cuota, pero se muestran aparte del negocio normal (son operaciones de volumen). */
export const esMemoria = (dic, sku) => {
  const k = String(sku || '').toUpperCase();
  return dic?.get(k)?.familia === 'Memorias USB' || k.startsWith('USMETACT');
};
/** Reparto de una compra entre negocio normal y memorias. */
export const repartoMemorias = ({ ytd = 0, memYtd = 0, mesV = 0, memMes = 0, cuotaYtd = 0 }) => ({
  normalYtd: ytd - memYtd, memYtd, normalMes: mesV - memMes, memMes,
  pctMem: pctDe(memYtd, ytd), pctCuotaNormal: cuotaYtd > 0 ? pctDe(ytd - memYtd, cuotaYtd) : null,
});

/** Cuotas: Map distribuidor → año → [12]. */
export function indiceCuotas(cuotas = []) {
  const m = new Map();
  for (const c of cuotas || []) {
    if (!m.has(c.distribuidor_id)) m.set(c.distribuidor_id, new Map());
    const a = m.get(c.distribuidor_id);
    if (!a.has(c.anio)) a.set(c.anio, Array(12).fill(0));
    a.get(c.anio)[c.mes - 1] = n(c.cuota);
  }
  return m;
}
const cuotaDe = (idx, id, anio) => idx.get(id)?.get(anio) || Array(12).fill(0);
const suma = (arr, hasta) => arr.slice(0, hasta).reduce((s, v) => s + v, 0);

/** Trimestre del mes y el rebate que le toca según los tramos del convenio (100–119 · 120–139 · 140+). */
export function rebateTrimestre({ ventas, cuotas, mes, tramos }) {
  const q = Math.floor((mes - 1) / 3);
  const ms = [q * 3, q * 3 + 1, q * 3 + 2];
  const venta = ms.reduce((s, i) => s + n(ventas[i]), 0);
  const cuota = ms.reduce((s, i) => s + n(cuotas[i]), 0);
  const pct = pctDe(venta, cuota);
  let tasa = 0;
  if (pct != null && Array.isArray(tramos) && tramos.length >= 3) tasa = pct >= 140 ? n(tramos[2]) : pct >= 120 ? n(tramos[1]) : pct >= 100 ? n(tramos[0]) : 0;
  return { q: q + 1, venta, cuota, pct, tasa, monto: venta * tasa / 100, falta: cuota > venta ? cuota - venta : 0 };
}

/**
 * Lista de distribuidores con sus cifras al mes elegido.
 * filas = v_submayoreo_sku_mes de `anio` y `anio - 1`.
 */
/**
 * Ritmo de compra: los últimos 3 meses contra los 3 anteriores (con el mes en curso sin terminar se usan meses
 * cerrados). `doce` = 12 meses que terminan en el mes elegido. Devuelve { t, pct, dias } o null si nunca compró.
 * t: 'sin' (más de 45 días sin compra o 3 meses en cero) · 'nuevo' · 'sube' (≥ +10 %) · 'baja' (≤ −10 %) · 'igual'.
 */
export function ritmoDe(doce = [], dias = null, enCurso = false) {
  if (!doce.some((v) => v > 0)) return null;
  const fin = enCurso ? 11 : 12;
  const s3 = (a) => doce.slice(a, a + 3).reduce((x, y) => x + (y > 0 ? y : 0), 0);
  const ult = s3(fin - 3), prev = s3(fin - 6);
  if ((dias != null && dias > 45) || (ult <= 0 && !(enCurso && doce[11] > 0))) return { t: 'sin', pct: -100, dias };
  if (prev <= 0) return { t: 'nuevo', pct: null, dias };
  const pct = (ult - prev) / prev * 100;
  return { t: pct >= 10 ? 'sube' : pct <= -10 ? 'baja' : 'igual', pct, dias };
}

/**
 * Potenciales: números de cliente de mayoristas sin ligar a un distribuidor. `filas` = v_submayoreo_potenciales de un año.
 * El mismo RFC en varios mayoristas es UN cliente. Devuelve [{ key, nombre, sinNombre, rfc, estado, importe, piezas, meses,
 * skus, ultima, m[12], numeros:[{ idcliente, cliente_codigo, importe }], mayIds }] de mayor a menor.
 */
export function armarPotenciales(filas = []) {
  const g = new Map();
  for (const f of filas) {
    const key = f.rfc ? `rfc:${String(f.rfc).toUpperCase()}` : `${f.idcliente}|${f.cliente_codigo}`;
    let x = g.get(key);
    if (!x) { x = { key, nombre: null, rfc: f.rfc || null, estado: null, importe: 0, piezas: 0, skus: 0, ultima: null, m: Array(12).fill(0), numeros: [] }; g.set(key, x); }
    const imp = n(f.importe);
    if (f.nombre && (!x.nombre || imp > x.mayorNum)) { x.nombre = f.nombre; x.mayorNum = imp; }
    x.estado = x.estado || f.estado || null;
    x.importe += imp; x.piezas += n(f.piezas); x.skus = Math.max(x.skus, n(f.skus));
    if (f.ultima && (!x.ultima || f.ultima > x.ultima)) x.ultima = f.ultima;
    (f.m || []).forEach((v, i) => { x.m[i] += n(v); });
    x.numeros.push({ idcliente: f.idcliente, cliente_codigo: f.cliente_codigo, importe: imp });
  }
  return [...g.values()].map((x) => {
    x.numeros.sort((a, b) => b.importe - a.importe);
    const sinNombre = !x.nombre;
    return { ...x, sinNombre, nombre: x.nombre || `sin nombre · ${x.numeros[0].cliente_codigo}`, meses: x.m.filter((v) => v > 0).length, mayIds: [...new Set(x.numeros.map((q) => q.idcliente))] };
  }).sort((a, b) => b.importe - a.importe);
}

export function armarLista({ distribuidores = [], filas = [], cuotas = [], roadmap = [], anio, mes, hoy = new Date() }) {
  const dic = diccionario(roadmap);
  const idx = indiceCuotas(cuotas);
  const por = new Map();
  for (const d of distribuidores) por.set(d.id, { d, act: Array(12).fill(0), ant: Array(12).fill(0), mem: Array(12).fill(0), mays: new Set(), skus: new Set(), cats: new Set(), porMay: new Map(), porCat: new Map(), ultima: null });
  for (const f of filas) {
    const x = por.get(f.distribuidor_id);
    if (!x) continue;
    const imp = n(f.importe);
    if (f.anio === anio) {
      x.act[f.mes - 1] += imp;
      if (esMemoria(dic, f.sku)) x.mem[f.mes - 1] += imp;
      if (f.mes <= mes && imp > 0) {
        x.mays.add(f.idcliente);
        x.porMay.set(f.idcliente, (x.porMay.get(f.idcliente) || 0) + imp);
        if (esDeProducto(f.sku)) { const cat = metaDe(dic, f.sku).categoria; x.skus.add(f.sku); x.cats.add(cat); x.porCat.set(cat || 'Sin categoría', (x.porCat.get(cat || 'Sin categoría') || 0) + imp); }
      }
      if (f.ultima && (!x.ultima || f.ultima > x.ultima)) x.ultima = f.ultima;
    } else if (f.anio === anio - 1) x.ant[f.mes - 1] += imp;
  }
  const enCurso = anio === hoy.getFullYear() && mes === hoy.getMonth() + 1;
  const top = (mapa, total) => [...mapa.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => ({ k, pct: total > 0 ? v / total * 100 : 0 }));
  const lista = [...por.values()].map((x) => {
    const cu = cuotaDe(idx, x.d.id, anio);
    const ytd = suma(x.act, mes), ytdAnt = suma(x.ant, mes), cuotaYtd = suma(cu, mes);
    const doce = [];
    for (let k = 11; k >= 0; k--) { const i = mes - 1 - k; doce.push(i >= 0 ? x.act[i] : x.ant[12 + i]); }
    const dias = x.ultima ? Math.round((hoy - new Date(`${x.ultima}T12:00:00`)) / 86400000) : null;
    return {
      id: x.d.id, d: x.d, nombre: x.d.nombre, alias: x.d.alias, ejecutivo: x.d.ejecutivo || 'Sin ejecutivo', coordinador: x.d.coordinador || 'Sin coordinador', convenio: x.d.convenio || 'sin dato', fase: x.d.fase || '',
      estado: x.d.estado || '', meses: x.act, mesV: x.act[mes - 1], cuotaMes: cu[mes - 1], ytd, ytdAnt, memYtd: suma(x.mem, mes), memMes: x.mem[mes - 1],
      yoy: yoyDe(ytd, ytdAnt), cuotaYtd, cuotaAnual: suma(cu, 12), pctCuota: pctDe(ytd, cuotaYtd),
      mayoristas: x.mays.size, mayIds: [...x.mays], skus: x.skus.size, categorias: x.cats.size, ultima: x.ultima, dias, doce,
      radar: !!x.d.radar, ritmo: ritmoDe(doce, dias, enCurso), mayTop: top(x.porMay, ytd), catTop: top(x.porCat, [...x.porCat.values()].reduce((a, b) => a + b, 0)),
    };
  });
  return lista;
}

/** Totales de un conjunto de filas de la lista (los % se recalculan, nunca se promedian). */
export function totales(lista = [], mes) {
  const t = { n: lista.length, memYtd: 0, memMes: 0, ytd: 0, ytdAnt: 0, mesV: 0, cuotaYtd: 0, cuotaMes: 0, cuotaAnual: 0, activos: 0, conCuota: 0, enCuota: 0, bajo80: 0, skus: 0, cats: 0, conCompra: 0 };
  for (const r of lista) {
    t.ytd += r.ytd; t.memYtd += r.memYtd || 0; t.memMes += r.memMes || 0; t.ytdAnt += r.ytdAnt; t.mesV += r.mesV; t.cuotaYtd += r.cuotaYtd; t.cuotaMes += r.cuotaMes; t.cuotaAnual += r.cuotaAnual;
    if (r.mesV > 0) t.activos += 1;
    if (r.cuotaYtd > 0) { t.conCuota += 1; if (r.pctCuota >= 100) t.enCuota += 1; if (r.pctCuota < 80) t.bajo80 += 1; }
    if (r.skus > 0) { t.conCompra += 1; t.skus += r.skus; t.cats += r.categorias; }
  }
  t.pctCuota = pctDe(t.ytd, t.cuotaYtd);
  t.pctMes = pctDe(t.mesV, t.cuotaMes);
  t.yoy = t.ytdAnt > 0 ? (t.ytd - t.ytdAnt) / t.ytdAnt * 100 : null;
  t.skusProm = t.conCompra ? t.skus / t.conCompra : 0;
  t.catsProm = t.conCompra ? t.cats / t.conCompra : 0;
  t.mes = mes;
  return t;
}

/** Un cuadro por ejecutivo. */
export function porEjecutivo(lista = [], mes) {
  const m = new Map();
  for (const r of lista) { if (!m.has(r.ejecutivo)) m.set(r.ejecutivo, []); m.get(r.ejecutivo).push(r); }
  return [...m.entries()].map(([nombre, rs]) => ({ nombre, ...totales(rs, mes) })).sort((a, b) => b.ytd - a.ytd);
}

/**
 * Meses (1–12) que abarca el período de la página: el año al corte (`trimestre` nulo) o un trimestre (1–4), nunca más
 * allá del mes elegido. Un trimestre que todavía no empieza queda vacío (`hasta` < `desde`).
 */
export function rangoPeriodo(mes, trimestre = null) {
  const q = Number(trimestre) >= 1 && Number(trimestre) <= 4 ? Number(trimestre) : null;
  if (!q) return { q: null, desde: 1, hasta: mes, vacio: false };
  const desde = (q - 1) * 3 + 1;
  const hasta = Math.min(q * 3, mes);
  return { q, desde, hasta, vacio: hasta < desde };
}

/**
 * Página de un distribuidor. `filas` = todas (todos los distribuidores, dos años): hacen falta las de los demás
 * para las oportunidades. `mayorista` (idcliente) filtra la tabla por SKU. `trimestre` (1–4) deja las cifras, los
 * mayoristas, las categorías, las marcas y el detalle por SKU en ese Q; sin él, es el año al mes elegido.
 * Cada SKU trae `cal`/`calPz` (enero a diciembre del año) además de la ventana corrida de 12 meses (`m`/`pz`), que
 * sólo sirve para «dejó de comprar».
 */
export function armarPagina({ id, filas = [], cuotas = [], roadmap = [], mayoristas = [], distribuidores = [], anio, mes, mayorista = null, trimestre = null }) {
  const per = rangoPeriodo(mes, trimestre);
  const enPer = (m) => m >= per.desde && m <= per.hasta;
  const dic = diccionario(roadmap);
  const orden = new Map((roadmap || []).map((r, i) => [String(r.sku).toUpperCase(), i]));
  const nomMay = new Map((mayoristas || []).map((m) => [m.idcliente, m.nombre]));
  const d = distribuidores.find((x) => x.id === id) || {};
  const cu = cuotaDe(indiceCuotas(cuotas), id, anio);
  const act = Array(12).fill(0), ant = Array(12).fill(0), mem = Array(12).fill(0);
  const may = new Map(), cat = new Map(), mar = new Map(), sku = new Map();
  const otros = new Map(); // sku → Map(distribuidor → importe del año) de los demás
  let total = 0;
  for (const f of filas) {
    const imp = n(f.importe), pz = n(f.piezas);
    if (f.distribuidor_id !== id) {
      if (f.anio === anio && f.mes <= mes && esDeProducto(f.sku)) {
        if (!otros.has(f.sku)) otros.set(f.sku, new Map());
        const o = otros.get(f.sku); o.set(f.distribuidor_id, (o.get(f.distribuidor_id) || 0) + imp);
      }
      continue;
    }
    if (f.anio === anio - 1) { ant[f.mes - 1] += imp; }
    if (f.anio !== anio && !(f.anio === anio - 1)) continue;
    // SKU: 12 meses corridos que terminan en el mes elegido (para «dejó de comprar» hace falta el año anterior).
    const pos = f.anio === anio ? f.mes - 1 - (mes - 12) : f.mes - 1 - mes; // 0..11 dentro de la ventana
    const enVentana = pos >= 0 && pos < 12 && (f.anio === anio ? f.mes <= mes : f.mes > mes);
    if (f.anio === anio) { act[f.mes - 1] += imp; if (esMemoria(dic, f.sku)) mem[f.mes - 1] += imp; }
    if (esDeProducto(f.sku) && enVentana) {
      if (!sku.has(f.sku)) sku.set(f.sku, { sku: f.sku, ...metaDe(dic, f.sku), m: Array(12).fill(0), pz: Array(12).fill(0), cal: Array(12).fill(0), calPz: Array(12).fill(0), anioImp: 0, anioPz: 0, mays: new Map(), ultima: null });
      const s = sku.get(f.sku);
      if (!mayorista || f.idcliente === mayorista) {
        s.m[pos] += imp; s.pz[pos] += pz;
        if (f.anio === anio) { s.cal[f.mes - 1] += imp; s.calPz[f.mes - 1] += pz; }
      }
      // `anioImp`/`anioPz`/`mays` = lo del período (el año al corte o el Q elegido).
      if (f.anio === anio && enPer(f.mes)) {
        if (!mayorista || f.idcliente === mayorista) { s.anioImp += imp; s.anioPz += pz; }
        const mm = s.mays.get(f.idcliente) || { imp: 0, pz: 0 }; mm.imp += imp; mm.pz += pz; s.mays.set(f.idcliente, mm);
      }
      if (f.ultima && (!s.ultima || f.ultima > s.ultima)) s.ultima = f.ultima;
    }
    if (f.anio !== anio || !enPer(f.mes)) continue;
    total += imp;
    const a = may.get(f.idcliente) || { idcliente: f.idcliente, nombre: nomMay.get(f.idcliente) || `Mayorista ${f.idcliente}`, importe: 0, piezas: 0, skus: new Set() };
    a.importe += imp; a.piezas += pz; if (esDeProducto(f.sku)) a.skus.add(f.sku); may.set(f.idcliente, a);
    const me = metaDe(dic, f.sku);
    const c = cat.get(me.categoria) || { nombre: me.categoria, importe: 0, skus: new Set() }; c.importe += imp; c.skus.add(f.sku); cat.set(me.categoria, c);
    const b = mar.get(me.marca) || { nombre: me.marca, importe: 0, skus: new Set() }; b.importe += imp; b.skus.add(f.sku); mar.set(me.marca, b);
  }
  const conPct = (arr) => arr.map((x) => ({ ...x, skus: x.skus.size, pct: pctDe(x.importe, total) })).sort((a, b) => b.importe - a.importe);
  const etiquetas = [];
  for (let k = 11; k >= 0; k--) { const i = ((mes - 1 - k) % 12 + 12) % 12; etiquetas.push(MESES[i]); }

  const totalFiltro = [...sku.values()].reduce((s, r) => s + r.anioImp, 0);
  const filasSku = [...sku.values()].map((s) => {
    const ult3 = s.m[9] + s.m[10] + s.m[11];
    const antes = s.m.slice(0, 9).reduce((a, v) => a + v, 0);
    const mesesCon = s.m.slice(0, 9).filter((v) => v > 0).length;
    const lista = [...s.mays.entries()].map(([k, v]) => ({ idcliente: k, nombre: nomMay.get(k) || String(k), ...v, precio: div(v.imp, v.pz) })).sort((a, b) => b.imp - a.imp);
    return {
      ...s, tipo: 'compra', mayLista: lista, total12: s.m.reduce((a, v) => a + v, 0), pct: pctDe(s.anioImp, totalFiltro),
      precio: div(s.anioImp, s.anioPz), dejo: ult3 <= 0 && antes > 0, compraba: mesesCon ? antes / mesesCon : 0, orden: orden.get(s.sku) ?? 1e9,
    };
  }).filter((r) => !mayorista || r.total12 !== 0 || r.anioImp !== 0);

  // Oportunidades: lo compra al menos la cuarta parte de los demás distribuidores este año (mínimo 3) y este no lo ha comprado en 12 meses.
  const nOtros = Math.max(0, distribuidores.filter((x) => x.activo !== false).length - 1);
  const minimo = Math.max(3, Math.ceil(nOtros * 0.25));
  const oportunidades = [];
  for (const [k, o] of otros) {
    if (sku.has(k)) continue;
    const compradores = [...o.values()].filter((v) => v > 0);
    if (compradores.length < minimo) continue;
    const tot = compradores.reduce((a, v) => a + v, 0);
    oportunidades.push({ sku: k, ...metaDe(dic, k), tipo: 'oportunidad', compradores: compradores.length, nOtros, promedio: tot / compradores.length, m: Array(12).fill(0), pz: Array(12).fill(0), anioImp: 0, anioPz: 0, mayLista: [], orden: orden.get(k) ?? 1e9 });
  }
  oportunidades.sort((a, b) => b.compradores - a.compradores || b.promedio - a.promedio);

  // Con un Q elegido, el rebate es el de ese Q y «el mes» es el último del Q con corte; `ytd`, `cuotaYtd`, `ytdAnt`,
  // `pctCuota`, `yoy` y `memYtd` son del período (en el año al corte, lo mismo de siempre).
  const mesRef = per.q && !per.vacio ? per.hasta : mes;
  const reb = rebateTrimestre({ ventas: act, cuotas: cu, mes: per.q ? per.q * 3 : mes, tramos: d.rebate });
  const sumaPer = (arr) => arr.slice(per.desde - 1, Math.max(per.desde - 1, per.hasta)).reduce((a, v) => a + v, 0);
  const ytd = sumaPer(act), cuotaYtd = sumaPer(cu), ytdAnt = sumaPer(ant);
  return {
    d, meses: act, anterior: ant, cuotas: cu, ytd, ytdAnt, cuotaYtd, cuotaAnual: suma(cu, 12), pctCuota: pctDe(ytd, cuotaYtd),
    yoy: yoyDe(ytd, ytdAnt), memYtd: sumaPer(mem), memMes: mem[mesRef - 1], memorias: mem, mesV: act[mesRef - 1], mesAnt: mesRef > 1 ? act[mesRef - 2] : ant[11],
    mayoristas: conPct([...may.values()]), categorias: conPct([...cat.values()]), marcas: conPct([...mar.values()]),
    skus: filasSku, oportunidades, dejaron: filasSku.filter((r) => r.dejo).length, etiquetas, rebate: reb, total,
    skusAnio: filasSku.filter((r) => r.anioImp > 0).length, periodo: per, mesRef,
  };
}

/**
 * Deja pasar las columnas por prioridad mientras quepan en `ancho` (px de la caja de la tabla): `pri` 0 = siempre;
 * después, de menor a mayor, hasta la primera que ya no cabe según su ancho estimado `w`. Así una tabla con muchos
 * meses nunca se desliza de lado: en una caja angosta se quedan los meses más recientes.
 */
export function columnasQueCaben(cols, ancho, holgura = 8) {
  if (!ancho) return cols;
  const orden = cols.map((c, i) => ({ i, pri: c.pri || 0, w: c.w || 60 })).sort((a, b) => a.pri - b.pri || a.i - b.i);
  let acum = 0, lleno = false;
  const fuera = new Set();
  for (const o of orden) {
    if (o.pri === 0) { acum += o.w; continue; }
    if (!lleno && acum + o.w + holgura <= ancho) acum += o.w; else { lleno = true; fuera.add(o.i); }
  }
  return cols.filter((_, i) => !fuera.has(i));
}

/** «Hace 3 d», «hoy», «hace 2 meses». */
export function haceDias(dias) {
  if (dias == null) return '—';
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 60) return `hace ${dias} d`;
  return `hace ${Math.round(dias / 30)} meses`;
}
