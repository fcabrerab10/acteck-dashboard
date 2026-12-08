// Acteck PCs · cotizaciones con DECME (2026-12-07). Lógica pura, sin red.
// Flujo de Fernando: ofrecer → cotizar (DECME contesta en su Sheet, CON IVA) → quitar IVA y agregar el margen →
// regresar la propuesta al cliente SIN IVA. DECME no da desglose: el precio de cada componente se DEDUCE comparando
// dos cotizaciones que piden lo mismo salvo una característica. El segundo importe del Sheet es la licencia.
export const IVA = 1.16;
export const VIGENCIA_DIAS = 30;
export const FABRICACION = ['Sin iniciar', 'En fabricación', 'Terminado', 'Enviado', 'Entregado'];

export const CARACTERISTICAS = [
  { id: 'procesador', label: 'Procesador' },
  { id: 'memoria', label: 'Memoria' },
  { id: 'almacenamiento', label: 'Disco' },
  { id: 'tarjeta', label: 'Tarjeta madre' },
  { id: 'grafica', label: 'Gráfica' },
  { id: 'licencia', label: 'Windows' },
  { id: 'gabinete', label: 'Gabinete' },
];
// El gabinete no cambia el precio (condición 1 de la lista de DECME): no entra en la comparación.
const CLAVES_PRECIO = ['procesador', 'memoria', 'almacenamiento', 'tarjeta', 'grafica', 'licencia'];
const LABEL = Object.fromEntries(CARACTERISTICAS.map((c) => [c.id, c.label]));

export const ETAPAS_COT = [
  { id: 'solicitada', label: 'Solicitada', sub: 'esperando precio de DECME', tone: 'gray' },
  { id: 'cotizada', label: 'Cotizada', sub: 'falta margen y regresarla', tone: 'blue' },
  { id: 'enviada', label: 'Propuesta enviada', sub: 'esperando al cliente', tone: 'orange' },
  { id: 'ganada', label: 'Ganada', sub: 'con orden de compra', tone: 'green' },
  { id: 'perdida', label: 'Perdida', sub: 'no se cerró', tone: 'gray' },
];

const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const dia = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d); };
const diasEntre = (a, b) => Math.round((dia(b) - dia(a)) / 86400000);
const sumarDias = (iso, n) => new Date(dia(iso) + n * 86400000).toISOString().slice(0, 10);

export function etapaCot(c) {
  if (String(c.oc || '').trim() || c.estado === 'ganada') return 'ganada';
  if (c.estado === 'perdida') return 'perdida';
  if (num(c.precio_decme_iva) == null) return 'solicitada';
  return c.estado === 'enviada' ? 'enviada' : 'cotizada';
}

/** Costo sin IVA (equipo + licencia), precio = costo sin IVA × (1 + margen) —el margen se saca del precio de DECME sin IVA (Fernando, 2026-12-08)— y utilidad. Margen vacío = 0. */
export function numerosCot(c) {
  const equipoIva = num(c.precio_decme_iva);
  if (equipoIva == null) return { costo: null, precio: null, utilidad: null, margen: num(c.margen_pct) || 0 };
  const licIva = num(c.licencia_iva) || 0;
  const costoEquipo = equipoIva / IVA, costoLicencia = licIva / IVA, costo = costoEquipo + costoLicencia;
  const margen = Math.max(0, num(c.margen_pct) || 0);
  const precio = costo * (1 + margen / 100);
  const equipos = num(c.equipos) || 0;
  return { costoEquipo, costoLicencia, costo, margen, precio, utilidad: precio - costo, equipos, total: precio * equipos, utilidadTotal: (precio - costo) * equipos, costoTotal: costo * equipos };
}

export function vigenciaCot(c, hoyISO) {
  if (!c.fecha) return { vence: null, dias: null, tono: 'gray', texto: 'sin fecha' };
  const etapa = etapaCot(c);
  if (etapa === 'ganada') return { vence: null, dias: null, tono: 'green', texto: 'Ganada' };
  if (etapa === 'perdida') return { vence: null, dias: null, tono: 'gray', texto: 'Perdida' };
  if (etapa === 'solicitada') { const d = diasEntre(c.fecha, hoyISO); return { vence: null, dias: d, tono: d > 14 ? 'red' : d > 5 ? 'orange' : 'gray', texto: `Sin precio · ${d} d` }; }
  const vence = sumarDias(c.fecha, num(c.vigencia_dias) ?? VIGENCIA_DIAS), d = diasEntre(hoyISO, vence);
  if (d < 0) return { vence, dias: d, tono: 'red', texto: `Venció hace ${-d} d`, vencida: true };
  if (d <= 5) return { vence, dias: d, tono: 'orange', texto: d === 0 ? 'Vence hoy' : `Vence en ${d} d` };
  return { vence, dias: d, tono: 'gray', texto: `Vigente · ${d} d` };
}

// ─── Leer las características de un texto libre («Ryzen 5 3400G 16GB DDR4 SSD 500GB A520 W11 Pro Rex Pro») ───
const GABINETES = ['Rex Pro', 'Kioto GC220', 'Kioto GC240', 'Kioto GC460', 'Fuji GC470', 'Performance Mini III', 'Performance II', 'Fusion II', 'Zyron GC606', 'Tank Core Pro', 'Tank Core Ultra', 'Tank Glow Mini', 'Nitrox Edge Pro', 'Tank Expert Curve', 'Tank Majestic'];
const sinAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
export function leerCaracteristicas(texto) {
  const t = sinAcento(texto).replace(/\s+/g, ' ');
  const o = {};
  let m;
  if ((m = t.match(/Ryzen\s*(\d)\s*(\d{4}[A-Z]{0,2}\d?[A-Z]?)?/i))) o.procesador = `Ryzen ${m[1]}${m[2] ? ' ' + m[2].toUpperCase() : ''}`;
  else if ((m = t.match(/(?:Core\s*)?\bI\s?(\d)\b[\s-]*(\d{4,5}[A-Z]{0,2})?/i)) || (m = t.match(/\bCI(\d)\b()/i))) o.procesador = `Core i${m[1]}${m[2] ? '-' + m[2].toUpperCase() : ''}`;
  else if ((m = t.match(/\bCore\s*(\d)\b/i))) o.procesador = `Core ${m[1]}`;
  else if ((m = t.match(/\b(?:Intel\s*)?N\s?(\d{3})\b/i)) || (m = t.match(/INTEL(100)\b/i))) o.procesador = `Intel N${m[1]}`;
  const sinGpu = t.replace(/(RTX|RX|GTX)\s*A?\d{3,4}\s*(TI|XT)?\s*\d*\s*GB/gi, ' ');
  if ((m = sinGpu.match(/(\d{1,3})\s*GB(?:\s*(?:de\s*)?(?:RAM|DDR\d)?)/i)) && !/SSD\s*(?:M\.?2\s*)?(?:de\s*)?$/i.test(sinGpu.slice(0, m.index)) && Number(m[1]) <= 256 && ![120, 240, 250, 256, 480, 500, 512].includes(Number(m[1]))) {
    const ddr = sinGpu.match(/DDR(\d)/i);
    o.memoria = `${m[1]} GB${ddr ? ' DDR' + ddr[1] : ''}`;
  }
  if ((m = sinGpu.match(/SSD[^0-9]{0,14}(\d{1,4})\s*(TB|GB)/i)) || (m = sinGpu.match(/\b(\d)\s*(TB)\b/i)) || (m = sinGpu.match(/\b(120|240|250|256|480|500|512)\s*(GB)?\s*(?:SS|SSD)?\b/i))) o.almacenamiento = `SSD ${m[1]} ${(m[2] || 'GB').toUpperCase()}`;
  if ((m = t.match(/\b(ADLN-?1|A520|A620|B450|B550|B650|B760|B850|H610|H810|X670|X870|Z790)\b/i))) o.tarjeta = m[1].toUpperCase().replace('ADLN1', 'ADLN-1');
  if ((m = t.match(/\b(RTX|RX|GTX)\s*(A?\d{3,4})\s*(TI|XT)?(?:\s*(\d{1,2})\s*GB)?/i))) o.grafica = `${m[1].toUpperCase()} ${m[2].toUpperCase()}${m[3] ? ' ' + m[3][0].toUpperCase() + m[3].slice(1).toLowerCase() : ''}${m[4] ? ' ' + m[4] + ' GB' : ''}`;
  if (/\bW(?:IN(?:DOWS)?)?\s*11\s*P|\b11\s*PRO\b|W11P/i.test(t)) o.licencia = 'Pro';
  else if (/\bW(?:IN(?:DOWS)?)?\s*11\s*H|\b11\s*HOME\b|W11H|Windows\s*Home/i.test(t)) o.licencia = 'Home';
  const g = GABINETES.find((n) => t.toLowerCase().includes(n.toLowerCase()));
  if (g) o.gabinete = g;
  return o;
}

/** Características de una cotización: las capturadas mandan; lo que falte se toma del modelo de lista. */
export function caracteristicasDe(c, modelos = {}) {
  const base = c.sku_modelo && modelos[c.sku_modelo] ? modelos[c.sku_modelo] : {};
  const propias = c.caracteristicas || {};
  const o = {};
  for (const { id } of CARACTERISTICAS) {
    const mia = String(propias[id] ?? '').trim(), suya = String(base[id] ?? '').trim();
    // «16 GB» o «Core i5» leídos del texto no pisan el «16 GB DDR4» o «Core i5-12400» del modelo: sólo lo que de verdad cambia.
    const v = mia && suya && normal(suya).replace(/[^a-z0-9]/g, '').startsWith(normal(mia).replace(/[^a-z0-9]/g, '')) ? suya : mia || suya;
    if (v) o[id] = v;
  }
  return o;
}
function normal(v) { return sinAcento(v).toLowerCase().replace(/\s+/g, ' ').trim(); }
const pegado = (v) => normal(v).replace(/[^a-z0-9]/g, '');
// «16 GB» y «16 GB DDR4», o «Core i7» y «Core i7-14700», se toman como lo mismo dicho con menos detalle.
const parecido = (a, b) => { const x = pegado(a), y = pegado(b); return x === y || (!!x && !!y && (x.startsWith(y) || y.startsWith(x))); };
const firma = (car) => CLAVES_PRECIO.map((k) => normal(car[k] || '')).join('|');
const completa = (car) => !!(car.procesador && car.memoria && car.almacenamiento);

/**
 * Observaciones comparables: cotizaciones con precio + modelos de lista con costo vigente.
 * Cada una: { id, etiqueta, fecha, car, costo } con costo = equipo sin IVA (la licencia aparte no entra).
 */
export function observaciones(cotizaciones = [], listas = []) {
  const obs = [];
  for (const l of listas) if (num(l.costo) != null && completa(l.car || {})) obs.push({ id: `lista:${l.sku}`, etiqueta: l.sku, fecha: l.fecha || null, car: l.car, costo: Number(l.costo), lista: true });
  for (const c of cotizaciones) {
    const p = num(c.precio_decme_iva);
    if (p == null) continue;
    const car = c.car || c.caracteristicas || {};
    if (obs.some((o) => o.lista && firma(o.car) === firma(car) && Math.abs(o.costo - p / IVA) < 1)) continue; // el modelo de lista tal cual ya está arriba
    if (completa(car)) obs.push({ id: c.id, etiqueta: c.folio ? `Folio ${c.folio}` : c.fecha ? `Cotización del ${String(c.fecha).slice(8, 10)}/${String(c.fecha).slice(5, 7)}` : 'Sin folio', fecha: c.fecha, car, costo: p / IVA });
  }
  return obs;
}

/** Diferencias de precio por característica: pares que cambian en UNA (limpia) o DOS (aproximada). */
export function deducirComponentes(obs = []) {
  const grupos = new Map();
  for (let i = 0; i < obs.length; i++) for (let j = i + 1; j < obs.length; j++) {
    let a = obs[i], b = obs[j];
    const dif = CLAVES_PRECIO.filter((k) => !parecido(a.car[k] || '', b.car[k] || ''));
    if (!dif.length || dif.length > 2) continue;
    const flojo = CLAVES_PRECIO.some((k) => !dif.includes(k) && normal(a.car[k] || '') !== normal(b.car[k] || ''));
    if (dif.some((k) => !a.car[k] !== !b.car[k]) && !dif.every((k) => k === 'grafica')) continue; // un dato faltante no es «un cambio» (salvo con/sin gráfica)
    if (a.costo < b.costo) [a, b] = [b, a];
    const llave = dif.map((k) => `${k}:${normal(a.car[k] || 'sin')}>${normal(b.car[k] || 'sin')}`).join('+');
    const g = grupos.get(llave) || { llave, claves: dif, tipo: dif.map((k) => LABEL[k]).join(' y '), de: dif.map((k) => b.car[k] || 'sin').join(' + '), a: dif.map((k) => a.car[k] || 'sin').join(' + '), deltas: [], pares: [], dias: 0, flojo: false };
    if (flojo) g.flojo = true;
    g.deltas.push(a.costo - b.costo);
    g.pares.push(`${a.etiqueta} vs ${b.etiqueta}`);
    if (a.fecha && b.fecha) g.dias = Math.max(g.dias, Math.abs(diasEntre(a.fecha, b.fecha)));
    grupos.set(llave, g);
  }
  // Un par que cambia en dos cosas no aporta si cada una ya se conoce por separado (Ryzen 3 → 5 y Home → Pro).
  const simples = new Set(Array.from(grupos.values()).filter((g) => g.claves.length === 1).flatMap((g) => { const [x, y] = g.llave.split(':')[1].split('>'); return [`${g.claves[0]}:${x}>${y}`, `${g.claves[0]}:${y}>${x}`]; }));
  return Array.from(grupos.values()).filter((g) => g.claves.length === 1 || !g.llave.split('+').every((p) => simples.has(p))).map((g) => {
    const delta = g.deltas.reduce((s, x) => s + x, 0) / g.deltas.length;
    const disp = Math.max(...g.deltas) - Math.min(...g.deltas);
    const confianza = g.claves.length === 1 && !g.flojo && disp <= Math.max(50, delta * 0.1) && g.dias <= 21 ? 'alta' : g.claves.length === 1 ? 'media' : 'baja';
    return { ...g, delta, n: g.deltas.length, confianza };
  }).sort((x, y) => ({ alta: 0, media: 1, baja: 2 }[x.confianza] - { alta: 0, media: 1, baja: 2 }[y.confianza]) || x.tipo.localeCompare(y.tipo) || y.delta - x.delta);
}

/** Alzas y bajas: mismas características cotizadas en fechas distintas, y cambios de precio de una misma cotización. */
export function movimientos(obs = [], historial = []) {
  const out = [];
  const porFirma = new Map();
  for (const o of obs) { if (!o.fecha) continue; const f = firma(o.car); (porFirma.get(f) || porFirma.set(f, []).get(f)).push(o); }
  for (const lista of porFirma.values()) {
    const orden = lista.slice().sort((a, b) => dia(a.fecha) - dia(b.fecha));
    for (let i = 1; i < orden.length; i++) {
      const antes = orden[i - 1], ahora = orden[i];
      if (Math.abs(ahora.costo - antes.costo) < 1) continue;
      out.push({ que: CLAVES_PRECIO.map((k) => ahora.car[k]).filter(Boolean).join(' · '), antes: antes.costo, ahora: ahora.costo, desde: antes.fecha, hasta: ahora.fecha, origen: `${antes.etiqueta} → ${ahora.etiqueta}` });
    }
  }
  const porCot = new Map();
  for (const h of historial) (porCot.get(h.cotizacion_id) || porCot.set(h.cotizacion_id, []).get(h.cotizacion_id)).push(h);
  for (const [, hs] of porCot) {
    const orden = hs.slice().sort((a, b) => dia(a.fecha) - dia(b.fecha) || String(a.created_at).localeCompare(String(b.created_at)));
    for (let i = 1; i < orden.length; i++) {
      const a = num(orden[i - 1].precio_iva), b = num(orden[i].precio_iva);
      if (a == null || b == null || Math.abs(a - b) < 1) continue;
      out.push({ que: orden[i].etiqueta || 'Misma cotización', antes: a / IVA, ahora: b / IVA, desde: orden[i - 1].fecha, hasta: orden[i].fecha, origen: 'DECME cambió el precio' });
    }
  }
  return out.map((m) => ({ ...m, delta: m.ahora - m.antes, pct: m.antes ? (m.ahora - m.antes) / m.antes : null })).sort((a, b) => dia(b.hasta) - dia(a.hasta));
}

/** Estimado para una cotización sin precio: una igual ya cotizada, o una que cambia en una característica con diferencia conocida. */
export function estimar(car, obs = [], deducidos = []) {
  if (!(car && car.procesador && car.memoria)) return null;
  const reciente = (l) => l.sort((a, b) => dia(b.fecha || '2000-01-01') - dia(a.fecha || '2000-01-01'))[0];
  const igual = reciente(obs.filter((o) => firma(o.car) === firma(car)));
  if (igual) return { costo: igual.costo, confianza: 'alta', base: `Misma configuración que ${igual.etiqueta}.` };
  // Parecida: lo que esta cotización sí dice coincide; lo que no dice (disco, tarjeta, Windows) se toma de la otra.
  const cerca = reciente(obs.filter((o) => CLAVES_PRECIO.every((k) => (!car[k] && k !== 'grafica') || parecido(car[k] || '', o.car[k] || ''))));
  if (cerca) return { costo: cerca.costo, confianza: 'media', base: `Configuración parecida a ${cerca.etiqueta}; faltan datos para afinar.` };
  if (!completa(car)) return null;
  for (const o of obs) {
    const dif = CLAVES_PRECIO.filter((k) => normal(o.car[k] || '') !== normal(car[k] || ''));
    if (dif.length !== 1) continue;
    const k = dif[0];
    const d = deducidos.find((x) => x.claves.length === 1 && x.claves[0] === k && ((normal(x.a) === normal(car[k] || 'sin') && normal(x.de) === normal(o.car[k] || 'sin')) || (normal(x.de) === normal(car[k] || 'sin') && normal(x.a) === normal(o.car[k] || 'sin'))));
    if (!d) continue;
    const sube = normal(d.a) === normal(car[k] || 'sin');
    return { costo: o.costo + (sube ? d.delta : -d.delta), confianza: d.confianza === 'alta' ? 'media' : 'baja', base: `${o.etiqueta} ${sube ? 'más' : 'menos'} la diferencia de ${LABEL[k].toLowerCase()} (${d.de} → ${d.a}).` };
  }
  return null;
}

export function resumenCotizaciones(cots = [], hoyISO) {
  const r = { abiertas: 0, sinPrecio: 0, conPrecio: 0, vencidas: 0, equipos: 0, costo: 0, venta: 0, utilidad: 0, sinMargen: 0, masVieja: null, etapas: {} };
  for (const c of cots) {
    const e = etapaCot(c);
    r.etapas[e] = (r.etapas[e] || 0) + 1;
    if (e === 'ganada' || e === 'perdida') continue;
    r.abiertas += 1;
    if (e === 'solicitada') { r.sinPrecio += 1; if (c.fecha && (!r.masVieja || dia(c.fecha) < dia(r.masVieja))) r.masVieja = c.fecha; continue; }
    const n = numerosCot(c);
    r.conPrecio += 1; r.equipos += n.equipos; r.costo += n.costoTotal; r.venta += n.total; r.utilidad += n.utilidadTotal;
    if (!n.margen) r.sinMargen += 1;
    if (vigenciaCot(c, hoyISO).vencida) r.vencidas += 1;
  }
  return r;
}

const pesos = (n) => '$' + Math.round(n).toLocaleString('es-MX');
/** Texto para regresarle al cliente: precio SIN IVA, nunca costo ni margen. */
export function textoCliente(c, hoyISO) {
  const n = numerosCot(c);
  if (n.precio == null) return '';
  const v = vigenciaCot({ ...c, estado: 'cotizada', oc: null }, hoyISO);
  const fecha = v.vence ? new Date(dia(v.vence)).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;
  return [
    `Cotización${c.folio ? ' ' + c.folio : ''} · Acteck PCs`,
    `${n.equipos ? `${n.equipos.toLocaleString('es-MX')} equipo${n.equipos === 1 ? '' : 's'} · ` : ''}${String(c.descripcion || '').replace(/\s+/g, ' ').trim()}`,
    `Precio por equipo: ${pesos(n.precio)} + IVA`,
    n.equipos ? `Total: ${pesos(n.total)} + IVA` : null,
    fecha ? `Vigencia: ${fecha}` : null,
    num(c.dias_fabricacion) ? `Fabricación: ${num(c.dias_fabricacion)} día${num(c.dias_fabricacion) === 1 ? '' : 's'}, más el envío` : 'Entrega: por confirmar según el volumen',
  ].filter(Boolean).join('\n');
}

// ─── Lectura de la hoja «Cotizaciones» del Sheet de DECME (matriz de celdas, primera fila = encabezados) ───
const quitar = (s) => sinAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function fechaDeCelda(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate())).toISOString().slice(0, 10);
  if (typeof v === 'number') return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000).toISOString().slice(0, 10);
  const m = String(v).match(/(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return /^\d{4}-\d{2}-\d{2}/.test(String(v)) ? String(v).slice(0, 10) : null;
}
/** «$20199 ⏎ $1899», «39899+1999», 5499 → [equipo, licencia] con IVA. */
export function importesDeCelda(v) {
  if (v == null || v === '') return [null, null];
  if (typeof v === 'number') return [v, null];
  const ns = (String(v).replace(/[$,\s]+(?=\d)/g, ' ').match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n > 0);
  return [ns[0] ?? null, ns[1] ?? null];
}
export function claveSheet(folio, producto, oc) { return [quitar(folio), quitar(producto).slice(0, 120), quitar(oc)].join('|'); }

export function parsearHojaCotizaciones(filas = []) {
  if (!filas.length) return [];
  const cab = filas[0].map(quitar);
  const col = (...nombres) => cab.findIndex((h) => nombres.some((n) => h === n || h.startsWith(n)));
  const i = { folio: col('folio'), producto: col('producto'), precio: col('precio'), fecha: col('fecha de cotizacion'), vig: col('dias de vigencia'), oc: col('orden de compra'), est: col('estatus de la cotizacion'), fab: col('estado de fabricacion'), guia: col('guia'), notas: col('notas'), vend: col('vendedor') };
  if (i.producto < 0) throw new Error('No encontré la columna «Producto». Sube la hoja «Cotizaciones» del Sheet.');
  const out = [];
  const txt = (f, k) => (i[k] >= 0 && f[i[k]] != null ? String(f[i[k]]).replace(/\s+/g, ' ').trim() : '');
  for (const f of filas.slice(1)) {
    const producto = i.producto >= 0 && f[i.producto] != null ? String(f[i.producto]).trim() : '';
    if (!producto) continue;
    const [equipo, licencia] = importesDeCelda(i.precio >= 0 ? f[i.precio] : null);
    const folio = txt(f, 'folio'), oc = txt(f, 'oc'), notas = txt(f, 'notas');
    const pz = (notas.match(/(\d[\d,.]*)\s*(?:piezas?|equipos?|pz)/i) || [])[1];
    const sku = (producto.match(/\b(AC-\d{6})\b/i) || [])[1];
    out.push({
      clave_sheet: claveSheet(folio, producto, oc), folio: folio || null, descripcion: producto.replace(/[ \t]+/g, ' '),
      fecha: fechaDeCelda(i.fecha >= 0 ? f[i.fecha] : null), vigencia_dias: num(i.vig >= 0 ? f[i.vig] : null) ?? VIGENCIA_DIAS,
      precio_decme_iva: equipo, licencia_iva: licencia, oc: oc || null, fabricacion: txt(f, 'fab') || null, guia: txt(f, 'guia') || null,
      notas: notas || null, vendedor: txt(f, 'vend') || null, equipos: pz ? Number(pz.replace(/[,.]/g, '')) : null,
      sku_modelo: sku ? sku.toUpperCase() : null, cerrada: /cerrad/i.test(txt(f, 'est')), caracteristicas: leerCaracteristicas(producto),
    });
  }
  // La misma línea repetida en el Sheet (mismo folio, producto y OC) se distingue por su posición.
  const vistos = new Map();
  for (const r of out) { const n = (vistos.get(r.clave_sheet) || 0) + 1; vistos.set(r.clave_sheet, n); if (n > 1) r.clave_sheet += `#${n}`; }
  return out;
}

/** Qué hacer con cada renglón del Sheet frente a lo guardado: altas, cambios (sin pisar cliente, margen ni características) y precios nuevos. */
export function planImportacion(renglones = [], existentes = []) {
  const porClave = new Map(existentes.filter((e) => e.clave_sheet).map((e) => [e.clave_sheet, e]));
  const altas = [], cambios = [], precios = [];
  for (const r of renglones) {
    const { cerrada, ...campos } = r;
    const e = porClave.get(r.clave_sheet);
    if (!e) { altas.push({ ...campos, estado: r.oc || cerrada ? 'ganada' : 'solicitada', margen_pct: 0 }); continue; }
    const c = {};
    for (const k of ['precio_decme_iva', 'licencia_iva', 'oc', 'fabricacion', 'guia', 'notas', 'vendedor', 'fecha', 'vigencia_dias']) if (r[k] != null && String(r[k]) !== String(e[k] ?? '')) c[k] = r[k];
    if (e.equipos == null && r.equipos != null) c.equipos = r.equipos;
    if ((r.oc || cerrada) && e.estado !== 'ganada') c.estado = 'ganada';
    if (Object.keys(c).length) cambios.push({ id: e.id, cambios: c });
    if (c.precio_decme_iva != null) precios.push({ cotizacion_id: e.id, precio_iva: c.precio_decme_iva, licencia_iva: r.licencia_iva ?? null });
  }
  return { altas, cambios, precios };
}

// ─── Todo junto para la pantalla ───
export const licenciaCorta = (l) => (/pro/i.test(l || '') ? 'Pro' : /home/i.test(l || '') ? 'Home' : '');
export const resumenCar = (car = {}) => [car.procesador, car.memoria, car.almacenamiento, car.grafica, car.licencia ? `Win ${car.licencia}` : null].filter(Boolean).join(' · ');

/** Cotizaciones enriquecidas (etapa, números, vigencia, estimado) + lo deducido por componente y los movimientos de precio. */
export function armarCotizaciones(datos = {}, hoyISO) {
  const modelos = Object.fromEntries((datos.modelos || []).map((m) => [m.sku, { procesador: m.procesador, memoria: m.memoria, almacenamiento: m.almacenamiento, tarjeta: m.tarjeta, grafica: m.grafica, licencia: licenciaCorta(m.licencia), gabinete: m.gabinete }]));
  const listas = [];
  for (const m of datos.modelos || []) {
    const c = (datos.costos || []).filter((x) => x.sku_modelo === m.sku).sort((a, b) => String(b.vigente_desde).localeCompare(String(a.vigente_desde)))[0];
    if (c) listas.push({ sku: m.sku, fecha: c.vigente_desde, costo: Number(c.costo), car: modelos[m.sku] });
  }
  const base = (datos.cotizaciones || []).map((c) => ({ ...c, car: caracteristicasDe(c, modelos) }));
  const obs = observaciones(base, listas);
  const deducidos = deducirComponentes(obs);
  const etiqueta = Object.fromEntries(base.map((c) => [c.id, `${c.folio ? `Folio ${c.folio}` : 'Sin folio'} · ${resumenCar(c.car) || String(c.descripcion || '').slice(0, 40)}`]));
  const movs = movimientos(obs, (datos.cotPrecios || []).map((h) => ({ ...h, etiqueta: etiqueta[h.cotizacion_id] })));
  const cots = base.map((c) => {
    const etapa = etapaCot(c);
    return { ...c, etapa, n: numerosCot(c), vig: vigenciaCot(c, hoyISO), estimado: etapa === 'solicitada' ? estimar(c.car, obs, deducidos) : null };
  });
  return { cots, obs, deducidos, movs, listas, modelos, resumen: resumenCotizaciones(cots, hoyISO) };
}

export function fraseCotizaciones(r) {
  if (!r.abiertas) return 'Sin cotizaciones abiertas con DECME.';
  const p = [`${r.abiertas} cotizaci${r.abiertas === 1 ? 'ón abierta' : 'ones abiertas'}`];
  if (r.sinPrecio) p.push(`${r.sinPrecio} sin precio de DECME`);
  if (r.sinMargen) p.push(`${r.sinMargen} con precio y sin margen`);
  if (r.vencidas) p.push(`${r.vencidas} vencida${r.vencidas === 1 ? '' : 's'}`);
  return p.join(' · ') + '.';
}
