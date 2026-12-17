// Motor puro del Sell out de Dicotech v5 (2026-12-17). Dicotech manda, además de su venta por SKU, el detalle del
// puente por sucursal, vendedor y cliente final (`v_sellout_dicotech_dim_mes`: anio, mes, cliente_nombre,
// vendedor_nombre, sucursal, cantidad, importe, tx). Aquí sólo hay cálculo: nada de red ni de React.

const N = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const limpio = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const titulo = (s) => String(s || '').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const idx = (anio, mes) => anio * 12 + (mes - 1);

// Sucursales de Dicotech: las físicas y sus canales en línea. La llave es el nombre sin acentos y en mayúsculas
// (la venta lo manda en mayúsculas y el inventario como «dicoags2», «santafe»…).
const SUC = {
  DICOAGS2: ['Aguascalientes', 'fisica'], LEON2: ['León', 'fisica'], ARBOLEDAS: ['Arboledas', 'fisica'], GDL: ['Guadalajara', 'fisica'],
  ZACATECAS: ['Zacatecas', 'fisica'], SANTAFE: ['Santa Fe', 'fisica'], DC: ['DC', 'fisica'],
  AMAZON: ['Amazon', 'linea'], INTERNET: ['Internet', 'linea'], DROPSHIP: ['Dropship', 'linea'],
};
export function metaSucursal(nombre) {
  const key = limpio(nombre).replace(/ /g, '').toUpperCase();
  const m = SUC[key];
  return m ? { key, label: m[0], tipo: m[1] } : { key: key || 'SIN', label: nombre ? titulo(nombre) : 'Sin sucursal', tipo: 'linea' };
}

/** Mismo cliente aunque cambie el orden de las palabras («Garduza Rodriguez Jorge Luis» = «Jorge Luis Garduza Rodriguez»). */
export function claveCliente(nombre) {
  return limpio(nombre).split(' ').filter(Boolean).sort().join(' ');
}
// Clientes que en realidad son un canal (no una persona): en línea o mostrador.
export function canalDeCliente(nombre) {
  const t = limpio(nombre);
  if (/mostrador|publico en general|venta al publico/.test(t)) return 'mostrador';
  if (/amazon|cyberpuerta|intercompras|mercado ?libre|walmart|liverpool|coppel|linio|claro ?shop|elektra/.test(t)) return 'en línea';
  return null;
}

/**
 * Vendedores: desde agosto de 2026 el reporte trae el nombre corto («Ricardo Antonio») de quien antes venía completo
 * («Ricardo Antonio Alvarez Ojeda»). Se unen SÓLO cuando el corto es el principio de un único nombre largo de la misma
 * sucursal; si hay dos candidatos, no se une ninguno. → Map nombre original → { clave, nombre }
 */
export function unirVendedores(dim = []) {
  const info = new Map(); // limpio → { original, sucursales: Map suc → monto, ultimo }
  for (const r of dim) {
    if (!r.vendedor_nombre) continue;
    const k = limpio(r.vendedor_nombre); if (!k) continue;
    const it = info.get(k) || { k, original: r.vendedor_nombre, suc: new Map(), ultimo: 0 };
    const s = metaSucursal(r.sucursal).key;
    it.suc.set(s, (it.suc.get(s) || 0) + Math.abs(N(r.importe)) + 1);
    const i = idx(N(r.anio), N(r.mes)); if (i >= it.ultimo) { it.ultimo = i; it.original = r.vendedor_nombre; }
    info.set(k, it);
  }
  const lista = [...info.values()].map((it) => ({ ...it, principal: [...it.suc].sort((a, b) => b[1] - a[1])[0]?.[0], n: it.k.split(' ').length }));
  const destino = new Map(); // limpio largo → limpio corto
  for (const corto of lista) {
    const largos = lista.filter((l) => l.n > corto.n && l.principal === corto.principal && l.k.startsWith(`${corto.k} `));
    if (largos.length === 1 && !lista.some((o) => o !== corto && o.n < largos[0].n && o.n >= corto.n && o.principal === corto.principal && largos[0].k.startsWith(`${o.k} `))) {
      destino.set(largos[0].k, corto.k);
    }
  }
  const out = new Map();
  for (const it of lista) {
    const clave = destino.get(it.k) || it.k;
    const base = info.get(clave) || it;
    out.set(it.k, { clave, nombre: titulo(base.original) });
  }
  return { de: (nombre) => out.get(limpio(nombre)) || { clave: limpio(nombre) || '(sin nombre)', nombre: nombre ? titulo(nombre) : '(sin nombre)' } };
}

/** Último mes del año con importe en el detalle; si es el mes en curso, el anterior (se compara mes cerrado contra mes cerrado). */
export function mesDeReferencia(dim = [], anio, hoy = new Date()) {
  const por = Array(13).fill(0);
  for (const r of dim) if (N(r.anio) === anio) por[N(r.mes)] += N(r.importe);
  let ult = 0;
  for (let m = 1; m <= 12; m++) if (por[m] > 0) ult = m;
  if (ult >= 2 && anio === hoy.getFullYear() && ult === hoy.getMonth() + 1 && por[ult - 1] > 0) ult -= 1;
  return ult || null;
}

/** Cuánto del negocio es físico y cuánto en línea (sell out del año con detalle por sucursal). */
export function fisicoVsLinea(dim = [], anio) {
  let fisico = 0, linea = 0; const canales = new Map();
  for (const r of dim) {
    if (N(r.anio) !== anio) continue;
    const m = metaSucursal(r.sucursal), v = N(r.importe);
    if (m.tipo === 'fisica') fisico += v; else { linea += v; canales.set(m.label, (canales.get(m.label) || 0) + v); }
  }
  return { fisico, linea, total: fisico + linea, canales: [...canales].map(([label, monto]) => ({ label, monto })).sort((a, b) => b.monto - a.monto) };
}

/**
 * Lista de sucursales: año, tira de 12 meses, mes de referencia contra el anterior, ticket, vendedores del mes e
 * inventario (dinero y piezas). invSuc = filas de v_inventario_cliente_sucursal_ultimo [{ sucursal, stock, valor }].
 */
export function listaSucursales(dim = [], anio, mesRef, invSuc = [], vend = null) {
  const m = new Map();
  const celda = (nombre) => { const meta = metaSucursal(nombre); if (!m.has(meta.key)) m.set(meta.key, { ...meta, anio: 0, meses: Array(12).fill(0), tx: 0, vendedores: new Set(), invValor: 0, invPz: 0 }); return m.get(meta.key); };
  for (const r of dim) {
    if (N(r.anio) !== anio) continue;
    const c = celda(r.sucursal), v = N(r.importe), mes = N(r.mes);
    c.anio += v; c.tx += N(r.tx);
    if (mes >= 1 && mes <= 12) c.meses[mes - 1] += v;
    if (mes === mesRef && v > 0 && r.vendedor_nombre) c.vendedores.add(vend ? vend.de(r.vendedor_nombre).clave : limpio(r.vendedor_nombre));
  }
  for (const r of invSuc) { if (!(N(r.stock) > 0)) continue; const c = celda(r.sucursal); c.invPz += N(r.stock); c.invValor += N(r.valor); }
  const total = [...m.values()].reduce((a, c) => a + c.anio, 0);
  return [...m.values()].map((c) => {
    const mes = mesRef ? c.meses[mesRef - 1] : 0, antes = mesRef >= 2 ? c.meses[mesRef - 2] : 0;
    return { key: c.key, label: c.label, tipo: c.tipo, anio: c.anio, pct: total > 0 ? c.anio / total * 100 : 0, meses: c.meses, mes, antes,
      cambio: antes > 0 ? (mes - antes) / antes * 100 : null, ticket: c.tx > 0 ? c.anio / c.tx : null, vendedores: c.vendedores.size, invValor: c.invValor, invPz: c.invPz };
  }).filter((c) => c.anio > 0 || c.invPz > 0).sort((a, b) => b.anio - a.anio || b.invValor - a.invValor);
}

const enPeriodo = (r, anio, mesRef, modo) => N(r.anio) === anio && (modo === 'anio' ? N(r.mes) <= (mesRef || 12) : N(r.mes) === mesRef);

/** Ranking de vendedores del mes (contra el mes anterior) o del año. `sucursal` = llave para filtrar. */
export function rankingVendedores(dim = [], { anio, mesRef, modo = 'mes', sucursal = null, vend = null } = {}) {
  const v = vend || unirVendedores(dim);
  const m = new Map(); let antesTotal = new Map();
  for (const r of dim) {
    if (N(r.anio) !== anio || !r.vendedor_nombre) continue;
    const suc = metaSucursal(r.sucursal);
    if (sucursal && suc.key !== sucursal) continue;
    const id = v.de(r.vendedor_nombre), imp = N(r.importe), mes = N(r.mes);
    if (modo === 'mes' && mes === mesRef - 1) antesTotal.set(id.clave, (antesTotal.get(id.clave) || 0) + imp);
    if (!enPeriodo(r, anio, mesRef, modo)) continue;
    const it = m.get(id.clave) || { clave: id.clave, nombre: id.nombre, monto: 0, tx: 0, clientes: new Set(), suc: new Map() };
    it.monto += imp; it.tx += N(r.tx); if (r.cliente_nombre) it.clientes.add(claveCliente(r.cliente_nombre));
    it.suc.set(suc.label, (it.suc.get(suc.label) || 0) + imp);
    m.set(id.clave, it);
  }
  const filas = [...m.values()].filter((x) => x.monto > 0).map((x) => {
    const antes = antesTotal.get(x.clave) || 0;
    return { clave: x.clave, nombre: x.nombre, sucursal: [...x.suc].sort((a, b) => b[1] - a[1])[0]?.[0] || '', monto: x.monto, antes,
      cambio: modo === 'mes' && antes > 0 ? (x.monto - antes) / antes * 100 : null, clientes: x.clientes.size, tx: x.tx };
  }).sort((a, b) => b.monto - a.monto);
  const total = filas.reduce((a, f) => a + f.monto, 0);
  const top3 = filas.slice(0, 3).reduce((a, f) => a + f.monto, 0);
  let dejaron = 0;
  if (modo === 'mes') for (const [clave, monto] of antesTotal) if (monto > 0 && !(m.get(clave)?.monto > 0)) dejaron += 1;
  return { filas, activos: filas.length, total, top3Pct: total > 0 ? top3 / total * 100 : null, dejaron };
}

/**
 * Clientes finales del mes o del año: cada uno con sus últimos 6 meses (compró / no compró), y el período partido en
 * «en línea y mostrador», clientes que ya compraban y clientes nuevos (sin compra en los 12 meses anteriores).
 */
export function rankingClientes(dim = [], { anio, mesRef, modo = 'mes', sucursal = null } = {}) {
  if (!mesRef) return { filas: [], canal: { n: 0, monto: 0 }, recurrentes: { n: 0, monto: 0 }, nuevos: { n: 0, monto: 0 }, total: 0 };
  const ini = modo === 'anio' ? idx(anio, 1) : idx(anio, mesRef), fin = idx(anio, mesRef);
  const m = new Map();
  for (const r of dim) {
    if (!r.cliente_nombre) continue;
    if (sucursal && metaSucursal(r.sucursal).key !== sucursal) continue;
    const i = idx(N(r.anio), N(r.mes)); if (i > fin || i < ini - 12) continue;
    const imp = N(r.importe); if (!(imp > 0) && !(N(r.cantidad) > 0)) continue;
    const k = claveCliente(r.cliente_nombre);
    const it = m.get(k) || { clave: k, nombre: r.cliente_nombre, ultimo: -1, monto: 0, tx: 0, antes: false, meses: new Set() };
    if (i >= it.ultimo) { it.ultimo = i; it.nombre = r.cliente_nombre; }
    if (i >= ini) { it.monto += imp; it.tx += N(r.tx); } else it.antes = true;
    it.meses.add(i);
    m.set(k, it);
  }
  const canal = { n: 0, monto: 0 }, recurrentes = { n: 0, monto: 0 }, nuevos = { n: 0, monto: 0 };
  const filas = [];
  for (const it of m.values()) {
    if (!(it.monto > 0)) continue;
    const c = canalDeCliente(it.nombre);
    const tipo = c || (it.antes ? 'recurrente' : 'nuevo');
    const grupo = c ? canal : it.antes ? recurrentes : nuevos;
    grupo.n += 1; grupo.monto += it.monto;
    const puntos = []; for (let i = fin - 5; i <= fin; i++) puntos.push(it.meses.has(i));
    filas.push({ clave: it.clave, nombre: titulo(it.nombre), tipo, monto: it.monto, tx: it.tx, ticket: it.tx > 0 ? it.monto / it.tx : null, puntos });
  }
  filas.sort((a, b) => b.monto - a.monto);
  return { filas, canal, recurrentes, nuevos, total: filas.reduce((a, f) => a + f.monto, 0) };
}

/**
 * Desglose de un SKU: en qué sucursales se vende (3 meses cerrados) contra lo que tiene cada una.
 * detalle = [{ sucursal, cantidad, importe, cliente_nombre, vendedor_nombre }] · invSuc = [{ sucursal, stock, valor }]
 */
export function skuPorSucursal(detalle = [], invSuc = [], dias = 91) {
  const m = new Map(); const clientes = new Set(), vend = new Map();
  const celda = (nombre) => { const meta = metaSucursal(nombre); if (!m.has(meta.key)) m.set(meta.key, { ...meta, pz: 0, monto: 0, stock: 0, valor: 0 }); return m.get(meta.key); };
  let pzTotal = 0;
  for (const r of detalle) {
    const c = celda(r.sucursal), pz = N(r.cantidad); c.pz += pz; c.monto += N(r.importe); pzTotal += pz;
    if (r.cliente_nombre) clientes.add(claveCliente(r.cliente_nombre));
    if (r.vendedor_nombre) { const k = titulo(r.vendedor_nombre); vend.set(k, (vend.get(k) || 0) + pz); }
  }
  for (const r of invSuc) { const c = celda(r.sucursal); c.stock += N(r.stock); c.valor += N(r.valor); }
  const filas = [...m.values()].map((c) => ({ ...c, pct: pzTotal > 0 ? c.pz / pzTotal * 100 : 0, precio: c.pz > 0 && c.monto > 0 ? c.monto / c.pz : null,
    dias: c.pz > 0 && c.stock > 0 ? Math.round(c.stock / (c.pz / dias)) : null,
    estado: c.pz > 0 ? (c.stock > 0 ? 'ok' : 'agotado') : (c.stock > 0 ? 'no lo vende' : 'nada') }))
    .filter((c) => c.estado !== 'nada').sort((a, b) => b.pz - a.pz || b.valor - a.valor);
  const precios = filas.map((f) => f.precio).filter((p) => p > 0);
  const principal = filas[0]?.pz > 0 ? filas[0] : null;
  const parado = filas.filter((f) => f.estado === 'no lo vende').sort((a, b) => b.valor - a.valor)[0] || null;
  return { filas, pzTotal, clientes: clientes.size, vendedores: vend.size, topVendedores: [...vend].map(([nombre, pz]) => ({ nombre, pz })).sort((a, b) => b.pz - a.pz).slice(0, 4),
    precioMin: precios.length ? Math.min(...precios) : null, precioMax: precios.length ? Math.max(...precios) : null, principal, parado };
}

/** Clientes finales y vendedores del mes de referencia (para la cifra de arriba). */
export function clientesDelMes(dim = [], anio, mesRef, vend = null) {
  const r = rankingClientes(dim, { anio, mesRef, modo: 'mes' });
  const v = rankingVendedores(dim, { anio, mesRef, modo: 'mes', vend });
  return { clientes: r.filas.length, nuevos: r.nuevos.n, recurrentes: r.recurrentes.n + r.canal.n, vendedores: v.activos };
}
