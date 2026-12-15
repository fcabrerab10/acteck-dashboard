// Carga una fuente manual desde la terminal con el MISMO parser del importador (2026-11-30).
//   node scripts/cargar-fuente.mjs <id de la fuente> <archivo> [--dry] [--sin-refresco] [--semana=47] [--anio=2026] [--fecha=2026-11-23]
// El id es el de src/modules/settings/importador/config.js (pcel-vm, digitalife-inv, digitalife-sellout,
// digitalife-ensambles, dicotech-sellout, dicotech-inv, roadmap, revko-sellout…). Hace lo mismo que
// subir.js + api/import-central.js: borra lo que el parser pide reemplazar, upsert por chunks, refrescos
// y un renglón en sync_events. Las fuentes que van por otro endpoint (estados de cuenta) no se cargan aquí.
// Con --dry sólo imprime qué subiría.
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';

const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, '')]; }));
const SB = env.VITE_SUPABASE_URL, KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const dry = process.argv.includes('--dry');
const sinRefresco = process.argv.includes('--sin-refresco');   // varias cargas seguidas: refrescar una sola vez al final
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => /^--\w+=/.test(a)).map((a) => { const i = a.indexOf('='); return [a.slice(2, i), a.slice(i + 1)]; }));
const [fuenteId, archivo] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!fuenteId || !archivo) { console.log('uso: node scripts/cargar-fuente.mjs <id de la fuente> <archivo> [--dry] [--semana=N] [--anio=AAAA] [--fecha=AAAA-MM-DD]'); process.exit(2); }

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const salir = async (c) => { await vite.close(); process.exit(c); };
const XLSX = (await import('xlsx-js-style')).default;
globalThis.window = globalThis.window || {}; globalThis.window.XLSX = XLSX; globalThis.XLSX = XLSX;
const P = await vite.ssrLoadModule('/src/lib/parsers/index.js');
const { FUENTES } = await vite.ssrLoadModule('/src/modules/settings/importador/config.js');
const fuente = (FUENTES || []).find((f) => f.id === fuenteId);
if (!fuente) { console.error('Fuente desconocida. Ids:', (FUENTES || []).map((f) => f.id).join(', ')); await salir(2); }
const parser = P[fuente.parser];

const buf = fs.readFileSync(archivo);
const wb = XLSX.read(buf, { type: 'buffer', cellDates: true, cellStyles: false, cellHTML: false, cellFormula: false, bookVBA: false });
const opciones = { ...(fuente.opts || {}), fechaArchivo: fs.statSync(archivo).mtime };
if (flags.semana) opciones.semana = parseInt(flags.semana, 10);
if (flags.anio) opciones.anio = parseInt(flags.anio, 10);
if (flags.fecha) opciones.fecha = flags.fecha;
const jobs = [].concat(parser(wb, path.basename(archivo), opciones));

const del = async (url) => { const r = await fetch(`${SB}/rest/v1/${url}`, { method: 'DELETE', headers: { ...H, Prefer: 'return=minimal' } }); if (!r.ok) throw new Error(`delete ${url}: ${r.status} ${(await r.text()).slice(0, 300)}`); };
const rpc = async (fn) => { const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...H, Prefer: 'params=single-object' }, body: '{}' }); return r.ok ? 'ok' : `${r.status} ${(await r.text()).slice(0, 200)}`; };

const t0 = Date.now(); let filas = 0; const lineas = []; const tablas = new Set(); const recalc = new Set();
try {
  for (const job of jobs) {
    if (job.periodo) lineas.push(`corte: semana ${job.periodo.semana}/${job.periodo.anio}`);
    if (job.endpoint) { lineas.push(`${job.endpoint}: va por otro endpoint, NO se carga con este script`); continue; }
    const keys = job.onConflict.split(',').map((k) => k.trim());
    const seen = new Map(); for (const row of job.rows) seen.set(keys.map((c) => String(row[c] ?? '')).join('||'), row);
    const rows = [...seen.values()];
    const borra = [job.replace && 'toda la tabla', job.deleteCliente && `cliente ${job.deleteCliente}`, job.deleteAnios?.length && `años ${job.deleteAnios}`, job.deletePeriodos?.length && `${job.deletePeriodos.length} periodos`].filter(Boolean).join(' · ');
    lineas.push(`${job.table}: ${job.resumen || ''} · ${rows.length} filas${rows.length < job.rows.length ? ` (${job.rows.length - rows.length} duplicadas)` : ''}${borra ? ` · reemplaza ${borra}` : ''}${job.recalc ? ` · recalcula ${job.recalc}` : ''}`);
    for (const t of job.recalc || []) recalc.add(t);
    if (dry || !rows.length) continue;
    if (job.replace) await del(`${job.table}?${keys[0]}=not.is.null`);
    if (job.deleteCliente) await del(`${job.table}?cliente=eq.${job.deleteCliente}`);
    for (const a of job.deleteAnios || []) await del(`${job.table}?anio=eq.${parseInt(a, 10)}`);
    for (const p of job.deletePeriodos || []) await del(`${job.table}?anio=eq.${parseInt(p.anio, 10)}&mes=eq.${parseInt(p.mes, 10)}${p.campania ? `&campania=eq.${encodeURIComponent(p.campania)}` : ''}${p.mayorista ? `&mayorista=eq.${encodeURIComponent(p.mayorista)}` : ''}`);
    for (let i = 0; i < rows.length; i += 500) {
      const r = await fetch(`${SB}/rest/v1/${job.table}?on_conflict=${job.onConflict}`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows.slice(i, i + 500)) });
      if (!r.ok) throw new Error(`${job.table}: ${r.status} ${(await r.text()).slice(0, 400)}`);
    }
    filas += rows.length; tablas.add(job.table);
  }
  console.log(`${dry ? '· (en seco)' : '✓'} ${fuente.titulo} · ${path.basename(archivo)}`); lineas.forEach((l) => console.log('   ' + l));
  if (!dry) {
    if (recalc.size) console.log('   OJO: falta recalcular', [...recalc].join(', '), '(lo hace /api/recalculate desde el importador)');
    if (sinRefresco) console.log('   sin refresco: falta refresh_mv_sellout_unificado() / refresh_vision_general()');
    else if (['sellout_general', 'sellout_detalle', 'sellout_ensambles', 'sellout_pcel', 'facturacion_clientes'].some((t) => tablas.has(t))) { console.log('   refresh_sellout_clientes:', await rpc('refresh_sellout_clientes')); console.log('   refresh_mv_sellout_unificado:', await rpc('refresh_mv_sellout_unificado')); }
    else if (tablas.has('inventario_cliente')) { console.log('   refresh_sellout_clientes:', await rpc('refresh_sellout_clientes')); console.log('   refresh_vision_general:', await rpc('refresh_vision_general')); }
    await fetch(`${SB}/rest/v1/sync_events`, { method: 'POST', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify({ src_id: fuente.id, status_key: fuente.statusKey, status: 'success', filas, filename: path.basename(archivo), duracion_ms: Date.now() - t0, detalles: { tipo: 'upload', origen: 'terminal', resumen: lineas.slice(0, 6) }, user_nombre: 'Carga desde terminal' }) });
  }
} catch (e) { console.error('ERROR', e.message); await salir(1); }
await salir(0);
