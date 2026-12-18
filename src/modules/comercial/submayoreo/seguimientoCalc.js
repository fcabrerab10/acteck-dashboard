// Submayoreo · Seguimiento (motor puro). Lo que Fernando escribe «como habla» se vuelve pendientes y juntas de SU
// Agenda (mismas tablas: agenda_items y agenda_reuniones), etiquetados con el distribuidor y su ejecutivo:
//   cliente_key = 'sub:<nombre del distribuidor>' o 'kam:<nombre del ejecutivo>'.
// Así salen en Cabina (Hoy, Pendientes, Por cliente, Reuniones) sin tablas nuevas.
import { interpretarLibre } from '../../agenda6/calculo.js';

export const claveDist = (d) => `sub:${d?.nombre || d}`;
export const claveKam = (nombre) => `kam:${nombre}`;
export const esClaveSub = (k) => /^(sub|kam):/.test(String(k || ''));

const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tiene = (n, x) => !!x && new RegExp(`(^|[^a-z0-9])${esc(x)}(?=$|[^a-z0-9])`).test(n);
const GENERICAS = new Set(['comercializadora', 'comercial', 'consorcio', 'grupo', 'casa', 'almacenes', 'distribuidora', 'distribuciones', 'sistemas', 'soluciones',
  'tecnologia', 'tecnologias', 'computo', 'computadoras', 'mexico', 'servicios', 'musica', 'equipos', 'digital', 'para', 'los', 'las', 'del']);
const JUNTA = /(^|[^a-z])(junta|juntas|reunion|llamada|videollamada|cita|visita)(?=$|[^a-z])/;

/** Palabras con las que se reconoce a cada distribuidor: nombre completo, alias y sus palabras propias (únicas entre todos). */
export function indiceDistribuidores(distribuidores = []) {
  const cuenta = new Map();
  const palabras = (d) => [...new Set(norm(d.nombre).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERICAS.has(w)))];
  for (const d of distribuidores) for (const w of palabras(d)) cuenta.set(w, (cuenta.get(w) || 0) + 1);
  return distribuidores.map((d) => ({ d, completo: norm(d.nombre), alias: norm(d.alias || ''), propias: palabras(d).filter((w) => cuenta.get(w) === 1) }));
}

export function detectarDistribuidor(texto, indice = []) {
  const n = norm(texto);
  let mejor = null; let puntos = 0; let empate = false;
  for (const x of indice) {
    const p = tiene(n, x.completo) ? 5 : (x.alias.length >= 3 && tiene(n, x.alias)) ? 4 : x.propias.filter((w) => tiene(n, w)).length;
    if (!p) continue;
    if (p > puntos) { mejor = x.d; puntos = p; empate = false; } else if (p === puntos) empate = true;
  }
  return empate ? null : mejor;
}

/** Ejecutivo nombrado por su nombre de pila (o completo si dos se llaman igual). */
export function detectarEjecutivo(texto, ejecutivos = []) {
  const n = norm(texto);
  const pila = (e) => norm(e).split(/\s+/)[0];
  for (const e of ejecutivos) if (tiene(n, norm(e))) return e;
  const hits = ejecutivos.filter((e) => pila(e).length >= 3 && tiene(n, pila(e)));
  return hits.length === 1 ? hits[0] : null;
}

export const ejecutivosDe = (distribuidores = []) => [...new Set(distribuidores.map((d) => d.ejecutivo).filter(Boolean))].sort();

/**
 * Un renglón escrito como se habla → pendiente o junta.
 *   «Monica: revisar cuota de Santaclara el viernes» · «Junta de seguimiento con Ramiro el martes 10am» · «Gectech pedir forecast»
 * `fijo` = distribuidor de la página en la que se escribe (se usa si el renglón no nombra otro).
 */
export function interpretarSeguimiento(texto, { personas = [], distribuidores = [], indice = null, fijo = null, hoy = new Date() } = {}) {
  const i = interpretarLibre(texto, personas, hoy);
  const idx = indice || indiceDistribuidores(distribuidores);
  const ejecutivos = ejecutivosDe(distribuidores);
  const dist = detectarDistribuidor(texto, idx) || fijo || null;
  const ejecutivo = detectarEjecutivo(texto, ejecutivos) || dist?.ejecutivo || null;
  const junta = JUNTA.test(norm(texto)) || i.tipo === 'reunion';
  const fecha = i.cuando || i.fecha_limite || null;
  const claves = [];
  if (dist) claves.push(claveDist(dist));
  if (ejecutivo) claves.push(claveKam(ejecutivo));
  for (const k of i.clientes || []) if (k && k !== 'interno' && !claves.includes(k)) claves.push(k);
  // «Monica: …» al inicio nombra al ejecutivo, no es parte del pendiente.
  let titulo = i.titulo;
  if (ejecutivo) { const pila = ejecutivo.split(' ')[0]; titulo = titulo.replace(new RegExp(`^(${esc(ejecutivo)}|${esc(pila)})\\s*[:,\\-–]\\s*`, 'i'), '').trim() || i.titulo; }
  titulo = titulo.charAt(0).toUpperCase() + titulo.slice(1);
  const chips = (i.chips || []).filter((c) => c.tipo !== 'cliente' && c.tipo !== 'tipo');
  if (junta) chips.unshift({ tipo: 'tipo', label: fecha ? 'Junta · va a tu Agenda' : 'Junta sin fecha · queda como pendiente' });
  if (dist) chips.push({ tipo: 'cliente', label: dist.nombre });
  if (ejecutivo) chips.push({ tipo: 'cliente', label: `con ${ejecutivo.split(' ')[0]}` });
  return { ...i, titulo, chips, junta: junta && !!fecha, fecha, distribuidor: dist, ejecutivo, cliente_key: claves[0] || 'interno', clientes: claves };
}

export const renglones = (texto) => String(texto || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);

/** Fecha y hora de una junta en ISO (10:00 si no se dijo hora). */
export function fechaJunta(i) { return new Date(`${i.fecha}T${i.hora || '10:00'}:00`).toISOString(); }

/**
 * Todo lo de Submayoreo que vive en la Agenda, agrupado por ejecutivo y por distribuidor.
 *   → { ejecutivos: [{ nombre, distribuidores, abiertos, vencidos, juntas, proxima }], porDistribuidor: Map(id → { abiertos, juntas, proxima }), abiertos, vencidos, proximas }
 */
export function armarSeguimiento({ items = [], reuniones = [], distribuidores = [], hoyIso = '' } = {}) {
  const porClave = new Map(distribuidores.map((d) => [claveDist(d), d]));
  const de = (claves) => {
    let dist = null; let ejecutivo = null;
    for (const k of claves) { if (!k) continue; if (!dist && porClave.has(k)) dist = porClave.get(k); if (!ejecutivo && String(k).startsWith('kam:')) ejecutivo = String(k).slice(4); }
    if (!dist && !ejecutivo) return null;
    return { dist, ejecutivo: ejecutivo || dist?.ejecutivo || null };
  };
  const puntosDe = new Map();
  for (const it of items) { if (it.tipo === 'punto' && it.reunion_id && it.estado !== 'arrastrada') { if (!puntosDe.has(it.reunion_id)) puntosDe.set(it.reunion_id, []); puntosDe.get(it.reunion_id).push(it); } }
  const grupo = () => ({ abiertos: [], juntas: [], proxima: null });
  const E = new Map(); const D = new Map();
  const ej = (n) => { if (!E.has(n)) E.set(n, { nombre: n, ...grupo() }); return E.get(n); };
  const di = (d) => { if (!D.has(d.id)) D.set(d.id, grupo()); return D.get(d.id); };
  for (const e of ejecutivosDe(distribuidores)) ej(e);

  const juntasIds = new Set();
  for (const r of reuniones) {
    if (r.tipo !== 'reunion') continue;
    const q = de([r.cliente_key]); if (!q) continue;
    juntasIds.add(r.id);
    const puntos = (puntosDe.get(r.id) || []).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
    const cuentan = puntos.filter((p) => p.estado !== 'cancelada');
    const j = { ...r, dia: String(r.fecha || '').slice(0, 10), puntos, total: cuentan.length, hechos: cuentan.filter((p) => p.estado === 'hecha').length, distribuidor: q.dist, ejecutivo: q.ejecutivo };
    const destinos = [q.ejecutivo ? ej(q.ejecutivo) : null, q.dist ? di(q.dist) : null].filter(Boolean);
    for (const g of destinos) { g.juntas.push(j); if (j.dia >= hoyIso && r.estado !== 'cerrada' && (!g.proxima || j.dia < g.proxima.dia)) g.proxima = j; }
  }
  let abiertos = 0; let vencidos = 0;
  for (const it of items) {
    if (it.estado !== 'abierta') continue;
    if (it.tipo === 'punto' && juntasIds.has(it.reunion_id)) { /* también cuenta como pendiente del grupo */ }
    const q = de([it.cliente_key, ...(it.clientes || [])]) || (it.reunion_id && juntasIds.has(it.reunion_id) ? de([reuniones.find((r) => r.id === it.reunion_id)?.cliente_key]) : null);
    if (!q) continue;
    const dia = it.fecha_limite || it.cuando || null;
    const f = { ...it, dia, vencido: !!dia && dia < hoyIso, distribuidor: q.dist, ejecutivo: q.ejecutivo };
    abiertos += 1; if (f.vencido) vencidos += 1;
    if (q.ejecutivo) ej(q.ejecutivo).abiertos.push(f);
    if (q.dist) di(q.dist).abiertos.push(f);
  }
  const orden = (a, b) => String(a.dia || '9999').localeCompare(String(b.dia || '9999'));
  const cierra = (g) => { g.abiertos.sort(orden); g.juntas.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))); g.vencidos = g.abiertos.filter((x) => x.vencido).length; return g; };
  const nDist = new Map(); for (const d of distribuidores) if (d.ejecutivo) nDist.set(d.ejecutivo, (nDist.get(d.ejecutivo) || 0) + 1);
  const ejecutivos = [...E.values()].map((g) => ({ ...cierra(g), distribuidores: nDist.get(g.nombre) || 0 })).sort((a, b) => b.vencidos - a.vencidos || b.abiertos.length - a.abiertos.length || a.nombre.localeCompare(b.nombre));
  for (const g of D.values()) cierra(g);
  return { ejecutivos, porDistribuidor: D, abiertos, vencidos, proximas: ejecutivos.filter((e) => e.proxima).length };
}
