// Pendiente por facturar (órdenes de surtido abiertas · 2026-12-22): mapeo del puente, índice por cliente, la tarjeta
// reversible con su renglón y la Cabina. Sin red.
//   node --test scripts/test-pendiente-facturar.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import { ordenSurtido } from '../bridge/lib/mappers.mjs';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const PF = await vite.ssrLoadModule('/src/lib/pendienteFacturar.js');
const { default: DesgloseVenta } = await vite.ssrLoadModule('/src/modules/comercial/sellin/DesgloseVenta.jsx');
const { cifrasCliente } = await vite.ssrLoadModule('/src/modules/comercial/analisis/pagina.js');
const { armarCabina } = await vite.ssrLoadModule('/src/modules/general/cabina/calculo.js');
const { idxMes } = await vite.ssrLoadModule('/src/modules/comercial/analisis/calc.js');
test.after(() => vite.close());

test('puente: un renglón de la vista se mapea por nombre de columna y se guarda tal cual en «crudo»', () => {
  const fila = { Folio: 'OS-1042', Cliente: '00764', ClienteNombre: 'API GLOBAL', Canal: 'DISTRIBUIDOR', Vendedor: 'JUAN', Almacen: 1, Articulo: 'AC-935777',
    Descripcion1: 'Monitor 27', Rama: 'PRODUCTO', periodo: new Date(2026, 11, 20),   // el puente lee las fechas en hora local
    Unidades: null, Piezas: 12, MontoVentaPesos: 15400.5, estatusventa: 'PENDIENTE' };
  const r = ordenSurtido(fila);
  assert.equal(r.folio, 'OS-1042'); assert.equal(r.cliente, '00764'); assert.equal(r.cliente_key, 'digitalife');
  assert.equal(r.unidades, 12, 'Unidades vacía → Piezas, como en ventas'); assert.equal(r.monto_venta_pesos, 15400.5);
  assert.equal(r.fecha, '2026-12-20'); assert.equal(r.crudo.Folio, 'OS-1042'); assert.equal(r.crudo.periodo, '2026-12-20 00:00:00');
  // Otra vista, otros nombres: nada se descarta y lo no reconocido queda en crudo.
  const otra = ordenSurtido({ MovID: 'A-9', Cliente: '00183', Nombre: 'CT INTERNACIONAL', Canal: 'Mayoreo', Cantidad: 3, Importe: '900', ColumnaRara: 'x' });
  assert.equal(otra.folio, 'A-9'); assert.equal(otra.cliente_key, 'mayoreo'); assert.equal(otra.unidades, 3); assert.equal(otra.monto_venta_pesos, 900);
  assert.equal(otra.crudo.ColumnaRara, 'x');
  assert.equal(ordenSurtido({}).monto_venta_pesos, null, 'sin columnas reconocibles el renglón entra igual (se ve en crudo)');
});

test('puente: la fuente es opcional, va con las ventas y no borra a ciegas', () => {
  const s = readFileSync(new URL('../bridge/sync.mjs', import.meta.url), 'utf8');
  assert.ok(s.includes("enabled: () => env('ERP_SQL_HOST') && env('ERP_VIEW_SURTIDO')"), 'sin ERP_VIEW_SURTIDO no corre');
  assert.ok(s.includes("lista.includes('ventas') && !lista.includes('surtido') && FUENTES.surtido.enabled()"), 'corre sola con ventas cuando está configurada');
  assert.ok(s.includes("upsertRows('erp_ordenes_surtido_corte', 'id'"), 'deja el corte al terminar');
  assert.ok(!/upsertRows\('erp_ordenes_surtido', [^\n]*delete(All|Where|Anios)/.test(s), 'el puente no borra: la foto vigente sobrevive a una subida que falla a medias');
  const vacia = s.indexOf('la vista llegó vacía · se conserva la foto anterior');
  assert.ok(vacia > 0 && vacia < s.indexOf("upsertRows('erp_ordenes_surtido_corte'"), 'una lectura vacía no mueve el corte');
  const sql = readFileSync(new URL('../supabase/migrations/20261222_erp_ordenes_surtido.sql', import.meta.url), 'utf8');
  assert.ok(sql.includes('new.corrida < old.corrida then return null') && sql.includes('delete from public.erp_ordenes_surtido where corrida < new.corrida'), 'la base cuida el corte y limpia las fotos viejas');
  const api = readFileSync(new URL('../api/import-central.js', import.meta.url), 'utf8');
  assert.ok(api.includes("erp_ordenes_surtido:") && api.includes("erp_ordenes_surtido_corte:"));
});

const filas = [
  { cliente: '00764', cliente_key: 'digitalife', monto: 412300.5, piezas: 310, ordenes: 3, lineas: 14 },
  { cliente: '00183', cliente_key: 'mayoreo', monto: 2950000, piezas: 5100, ordenes: 7, lineas: 62 },
  { cliente: '00417', cliente_key: 'mayoreo', monto: 1830000, piezas: 3900, ordenes: 4, lineas: 40 },
];

test('índice: por código del ERP y por cliente_key; sin foto no hay dato (nunca $0)', () => {
  const p = PF.armarPendiente(filas, { corrida_at: '2026-12-22T20:05:00Z' });
  assert.equal(p.conectado, true); assert.equal(p.total.clientes, 3); assert.equal(p.total.monto, 5192300.5); assert.equal(p.total.ordenes, 14);
  assert.equal(PF.pendienteDe(p, { codigo: '00764' }).monto, 412300.5);
  assert.equal(PF.pendienteDe(p, { clienteKey: 'mayoreo' }).monto, 4780000);
  assert.deepEqual(PF.pendienteDe(p, { codigo: '99999' }), { monto: 0, piezas: 0, ordenes: 0, lineas: 0 }, 'con foto y sin órdenes = cero');
  assert.equal(PF.pendienteDe(PF.SIN_PENDIENTE, { codigo: '00764' }), null, 'sin foto = sin dato');
  assert.equal(PF.armarPendiente([], { corrida_at: 'x' }).conectado, true, 'foto vacía = nada por facturar, pero conectado');
  assert.equal(PF.etiquetaCorte('2026-12-22T14:05:00', new Date('2026-12-22T18:00:00')), 'foto de las 14:05');
  assert.ok(PF.etiquetaCorte('2026-12-21T14:05:00', new Date('2026-12-22T18:00:00')).startsWith('foto del 21'));
  assert.equal(PF.etiquetaCorte(null), null);
});

test('tarjeta reversible: el renglón «Por facturar» va aparte y dice «—» si falta conectar', () => {
  const a = { fact_bruta: 100, devoluciones: -10, fact_neta: 90, rmas: -5, bonificaciones: -15, venta_neta: 70 };
  const con = renderToString(React.createElement(DesgloseVenta, { a, omitir: ['venta_neta'], pendiente: { monto: 412300.5, ordenes: 3 } }));
  assert.ok(con.includes('Por facturar') && con.includes('3 órdenes') && /\$412/.test(con));
  const sin = renderToString(React.createElement(DesgloseVenta, { a, omitir: ['venta_neta'], pendiente: null }));
  assert.ok(sin.includes('Por facturar') && sin.includes('—') && sin.includes('Falta que el puente'));
  const nada = renderToString(React.createElement(DesgloseVenta, { a, omitir: ['venta_neta'] }));
  assert.equal(nada.includes('Por facturar'), false, 'si no se pide, no se lista');
});

test('siete cifras y Cabina reciben lo pendiente sin inventarlo', () => {
  const mensual = new Map([[idxMes(2026, 12), { fact_bruta: 10, devoluciones: 0, fact_neta: 10, rmas: 0, bonificaciones: 0, venta_neta: 10 }]]);
  const cliente = { cliente: '00764', mensual, ytd: { fact_neta: 10, venta_neta: 10 }, ytdPrev: {} };
  assert.deepEqual(cifrasCliente({ cliente, anio: 2026, mesMax: 12, pendiente: { monto: 5, ordenes: 1 } }).porFacturar, { monto: 5, ordenes: 1 });
  assert.equal(cifrasCliente({ cliente, anio: 2026, mesMax: 12, pendiente: null }).porFacturar, null);
  assert.equal(cifrasCliente({ cliente, anio: 2026, mesMax: 12 }).porFacturar, undefined);
  const hoy = new Date('2026-12-22T12:00:00');
  assert.equal(armarCabina({ hoy, surtido: { monto: 5192300.5, ordenes: 14 } }).porFacturar.monto, 5192300.5);
  assert.equal(armarCabina({ hoy, surtido: null }).porFacturar.monto, null);
});
