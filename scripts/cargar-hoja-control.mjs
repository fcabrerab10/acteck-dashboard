// Carga de la hoja de control de pagos de un cliente (2026-12-21).
//   node scripts/cargar-hoja-control.mjs <digitalife|pcel|dicotech> <archivo.xlsx> [--dry]
// Lee todas las hojas «HOJA (DE) CONTROL <año>» del libro con src/modules/comercial/pagosv3/hojaControl.js y las
// guarda tal cual en pagos_hoja_control (una fila por cliente y año; se puede repetir, la última carga manda).
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }));
const URL = env.VITE_SUPABASE_URL, KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const dry = process.argv.includes('--dry');
const [cliente, archivo] = process.argv.slice(2).filter((a) => a !== '--dry');
if (!['digitalife', 'pcel', 'dicotech'].includes(cliente) || !archivo) { console.log('uso: node scripts/cargar-hoja-control.mjs <digitalife|pcel|dicotech> <archivo.xlsx> [--dry]'); process.exit(2); }
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { leerHojaControl, anioDeHoja, resumenHoja } = await vite.ssrLoadModule('/src/modules/comercial/pagosv3/hojaControl.js');
const XLSX = (await import('xlsx-js-style')).default;
const wb = XLSX.read(fs.readFileSync(archivo), { cellDates: true });
const filas = [];
for (const nombre of wb.SheetNames) {
  const anio = anioDeHoja(nombre); if (!anio) continue;
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, raw: true, defval: null });
  const datos = leerHojaControl(rows);
  if (!datos.meses) { console.log(`· ${nombre}: sin tabla del año, se omite`); continue; }
  const r = resumenHoja(datos);
  console.log(`${dry ? '·' : '✓'} ${cliente} ${anio} · cuota ${Math.round(r.cuota || 0).toLocaleString('es-MX')} · facturado ${Math.round(r.facturado || 0).toLocaleString('es-MX')} · ${datos.condiciones.length} condiciones · ${r.eventos} eventos $${Math.round(r.pagadoEventos).toLocaleString('es-MX')}`);
  for (const f of r.fondos) console.log(`    ${f.titulo}: generó ${Math.round(f.generado).toLocaleString('es-MX')} · se le dio ${Math.round(f.dado).toLocaleString('es-MX')} · saldo ${Math.round(f.saldo).toLocaleString('es-MX')}`);
  filas.push({ cliente, anio, datos, archivo: path.basename(archivo), cargado_at: new Date().toISOString() });
}
if (!dry && filas.length) {
  const r = await fetch(`${URL}/rest/v1/pagos_hoja_control?on_conflict=cliente,anio`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(filas) });
  if (!r.ok) { console.error('ERROR', r.status, await r.text()); process.exit(1); }
  console.log(`${filas.length} hojas guardadas`);
}
await vite.close(); process.exit(0);
