// Agentes de la Oficina (2026-12-28). Fernando: «ahí es donde vivirán unos agentes que programaremos más adelante».
// ÚNICA fuente de los agentes: la usan la pestaña Oficina (mapa + panel de control) y la oficina de la Ciudad.
// Hoy la lista está vacía a propósito: Fernando va a explicar qué hace cada uno. No poner agentes de adorno.
//
// Agente = { id, nombre, area (id de AREAS_OFICINA), hace (qué hace, una línea), estado (ver ESTADOS), tarea (en qué va),
//            cuando (Date | ISO de su último movimiento), actividad: [{ cuando, texto, estado }] }
// Todo puro para poder probarlo: scripts/test-ciudad-oficina.mjs.
import { AREAS_OFICINA, centroDe } from '../pintado/oficina.js';

export const AGENTES = [];

// En orden de atención: lo que necesita a Fernando va primero.
export const ESTADOS = {
  esperando:  { texto: 'Te espera',  varios: 'Te esperan',   tone: 'orange', color: '#FF9500' },
  falla:      { texto: 'Con falla',  varios: 'Con falla',    tone: 'red',    color: '#FF3B30' },
  trabajando: { texto: 'Trabajando', varios: 'Trabajando',   tone: 'blue',   color: '#007AFF' },
  terminado:  { texto: 'Terminó',    varios: 'Terminaron',   tone: 'green',  color: '#34C759' },
  pausado:    { texto: 'En pausa',   varios: 'En pausa',     tone: 'gray',   color: '#8E8E93' },
};
export const ORDEN_ESTADOS = Object.keys(ESTADOS);

const lista = (v) => (Array.isArray(v) ? v : []);
const ms = (v) => { const n = v == null ? NaN : new Date(v).getTime(); return Number.isFinite(n) ? n : null; };
export const estadoDe = (a) => (ESTADOS[a?.estado] ? a.estado : 'pausado');

// Sólo agentes completos y en un área que existe; ordenados por atención y luego por nombre.
export function agentesValidos(agentes) {
  return lista(agentes).filter((a) => a?.id != null && a.nombre && AREAS_OFICINA[a.area])
    .sort((a, b) => ORDEN_ESTADOS.indexOf(estadoDe(a)) - ORDEN_ESTADOS.indexOf(estadoDe(b)) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
}

export function conteoEstados(agentes) {
  const out = Object.fromEntries(ORDEN_ESTADOS.map((e) => [e, 0]));
  for (const a of agentesValidos(agentes)) out[estadoDe(a)] += 1;
  return out;
}

// Bitácora de todos juntos, lo más reciente primero (los renglones sin fecha válida no entran).
export function actividadDe(agentes, max = 40) {
  return agentesValidos(agentes).flatMap((a) => lista(a.actividad).map((x) => ({ ...x, agente: a, t: ms(x?.cuando) })))
    .filter((x) => x.t != null && x.texto).sort((a, b) => b.t - a.t).slice(0, max);
}

export function haceCuanto(v, ahora = Date.now()) {
  const t = ms(v); if (t == null) return '—';
  const min = Math.floor((ahora - t) / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  if (min < 1440) return `hace ${Math.floor(min / 60)} h`;
  const d = Math.floor(min / 1440); return d === 1 ? 'hace 1 día' : `hace ${d} días`;
}

// Escritorio de cada agente: uno libre de su área (sin quitarle el lugar a una persona); si no hay, de pie en su área.
export function colocarAgentes(agentes, datos, gente = []) {
  const llave = (x, y) => `${x},${y}`, ocupados = new Set(lista(gente).map((g) => llave(g.x, g.y)));
  const puestos = lista(datos?.puestos).filter((p) => Array.isArray(p?.px)), dePie = {};
  const out = [];
  for (const agente of agentesValidos(agentes)) {
    const p = puestos.find((q) => q.area === agente.area && !ocupados.has(llave(...q.px)));
    if (p) { ocupados.add(llave(...p.px)); out.push({ agente, x: p.px[0], y: p.px[1], sentado: !!p.sentado, ry: Number.isFinite(p.ry) ? p.ry : null }); continue; }
    const ar = lista(datos?.areas).find((a) => a.id === agente.area); if (!ar) continue;
    const n = dePie[agente.area] = (dePie[agente.area] ?? -1) + 1, [cx, cy] = centroDe(ar.poligono);
    out.push({ agente, x: cx + (n % 3 - 1) * 46, y: cy + 24 + Math.floor(n / 3) * 34, sentado: false, ry: null });
  }
  return out;
}
