// «Lo que hice» (5.0.3 · 2026-12-08) — repositorio de lo hecho, fuera de la vista Hoy. Motor puro.
//   diaHecho(it)                          → día local (AAAA-MM-DD) en que se cerró
//   diasConHecho(items, uid, { hoy, dias }) → [{ iso, n }] de hoy hacia atrás
//   hechasDelDia(items, uid, iso)         → pendientes que esa persona cerró ese día, lo último primero
//   porPersona({ items, eventos, personas, dia }) → [{ user_id, nombre, hechas, minutos }] (minutos = latidos del día)
import { esDe } from '../agenda5/calculo.js';

const p2 = (n) => String(n).padStart(2, '0');
export const isoLocal = (x) => { const d = new Date(x); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const diaHecho = (it) => isoLocal(it?.completado_en || it?.updated_at);
const hecha = (it) => it?.estado === 'hecha';
const TIPO_LATIDO = 10;   // eventos_usuario: un latido por minuto con la pestaña activa

export function hechasDelDia(items, uid, iso) {
  return (items || []).filter((it) => hecha(it) && esDe(it, uid) && diaHecho(it) === iso)
    .sort((a, b) => String(b.completado_en || b.updated_at || '').localeCompare(String(a.completado_en || a.updated_at || '')));
}

export function diasConHecho(items, uid, { hoy = new Date(), dias = 14 } = {}) {
  const cuenta = new Map();
  for (const it of items || []) if (hecha(it) && esDe(it, uid)) { const k = diaHecho(it); cuenta.set(k, (cuenta.get(k) || 0) + 1); }
  const out = [];
  for (let i = 0; i < dias; i += 1) { const d = new Date(hoy); d.setDate(d.getDate() - i); const iso = isoLocal(d); out.push({ iso, n: cuenta.get(iso) || 0 }); }
  return out;
}

export function minutosPorPersona(eventos, dia) {
  const m = new Map();
  for (const e of eventos || []) if (e.tipo === TIPO_LATIDO && isoLocal(e.ts) === dia) m.set(e.user_id, (m.get(e.user_id) || 0) + 1);
  return m;
}

export function porPersona({ items = [], eventos = [], personas = [], dia }) {
  const min = minutosPorPersona(eventos, dia);
  return (personas || []).map((p) => ({
    user_id: p.user_id, nombre: p.nombre || p.email || '—',
    hechas: (items || []).filter((it) => hecha(it) && esDe(it, p.user_id) && diaHecho(it) === dia).length,
    minutos: min.get(p.user_id) || 0,
  })).filter((r) => r.hechas > 0 || r.minutos > 0).sort((a, b) => b.hechas - a.hechas || b.minutos - a.minutos);
}

export const fmtMinutos = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${p2(m % 60)} min` : `${m} min`);
