// Acteck PCs · SSR de la vista pura (web y celular) con datos de ejemplo, sin red.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';

globalThis.window ??= globalThis;
globalThis.navigator ??= { userAgent: 'node', language: 'es-MX', onLine: true };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, clear() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
test.after(async () => { await vite.close(); setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });
const { ThemeProvider } = await vite.ssrLoadModule('/src/lib/themeContext.jsx');
const { ActeckPcsVista } = await vite.ssrLoadModule('/src/modules/comercial/pcs/ActeckPCs.jsx');
const pintar = (props) => renderToString(React.createElement(ThemeProvider, null, React.createElement(ActeckPcsVista, props))).replace(/<!-- -->/g, '');

const datos = {
  modelos: [{ sku: 'AC-817584', licencia: 'Windows Home', procesador: 'Ryzen 3', memoria: '8 GB', orden: 1 }, { sku: 'AC-817614', licencia: 'Windows Home', orden: 2 }],
  componentes: [{ sku_modelo: 'AC-817584', tipo: 'gabinete', descripcion: 'Gabinete Performance II', sku_propio: 'AC-935777', cantidad: 1 }],
  costos: [{ id: 'c1', sku_modelo: 'AC-817584', vigente_desde: '2026-10-01', costo: 4600, desglose: [], created_at: '1' }],
  ordenes: [{ id: 'o1', folio: 'OC 4471', fecha: '2026-11-09', cliente: 'CVA', estado: 'produccion' }, { id: 'o2', fecha: '2026-10-01', cliente: 'PCH', estado: 'entregada', factura_cliente: 'F9', factura_cliente_vence: '2026-11-01' }],
  lineas: [{ orden_id: 'o1', sku_modelo: 'AC-817584', equipos: 120, precio: 5263 }, { orden_id: 'o2', sku_modelo: 'AC-817584', equipos: 60, precio: 5263 }],
  ventas: [], precios: { 'AC-817584': 5263 }, inventario: { 'AC-935777': 1860 }, transito: {}, descripciones: {},
};

test('web con información sensible: pedidos, modelos, margen y componentes', () => {
  const html = pintar({ datos, hoy: '2026-11-11', sensible: true });
  for (const t of ['180 equipos vendidos en 2 pedidos', 'OC 4471', 'En producción', 'Vencido 10 d', 'Costo DECME', 'Utilidad del proyecto', '31 tarimas', 'sin precio', 'por capturar']) assert.ok(html.includes(t), t);
});

test('sin permiso sensible no aparece costo, margen ni utilidad', () => {
  const html = pintar({ datos, hoy: '2026-11-11', sensible: false });
  for (const t of ['Costo DECME', 'Margen', 'margen', 'Utilidad']) assert.ok(!html.includes(t), t);
});

test('celular: mismas cifras, listas en vez de tablas', () => {
  const html = pintar({ datos, hoy: '2026-11-11', sensible: false, movil: true });
  assert.ok(html.includes('180 equipos vendidos'));
  assert.ok(!html.includes('<table'));
  assert.ok(html.includes('configuración por capturar'));
});

test('vacío: invita a registrar el primer pedido', () => {
  const html = pintar({ datos: { ...datos, ordenes: [], lineas: [] }, hoy: '2026-11-11', sensible: true });
  assert.ok(html.includes('Todavía no hay pedidos'));
});

// ─── Cotizaciones con DECME y componentes (2026-12-07) ───
const { CotizacionesVista, ComponentesVista } = await vite.ssrLoadModule('/src/modules/comercial/pcs/VistasCotizaciones.jsx');
const ver = (C, props) => renderToString(React.createElement(ThemeProvider, null, React.createElement(C, props))).replace(/<!-- -->/g, '');
const m = (sku, procesador, licencia) => ({ sku, procesador, memoria: '16 GB DDR4', almacenamiento: 'SSD 500 GB', tarjeta: 'A520', licencia: `Windows ${licencia}` });
const datosCot = {
  modelos: [m('AC-1', 'Ryzen 3 3200G', 'Home'), m('AC-2', 'Ryzen 3 3200G', 'Pro')],
  costos: [{ sku_modelo: 'AC-1', vigente_desde: '2026-11-05', costo: 6033.62 }, { sku_modelo: 'AC-2', vigente_desde: '2026-11-05', costo: 6464.66 }],
  cotizaciones: [
    { id: '1', folio: '009', cliente: 'CVA', fecha: '2026-11-25', descripcion: 'Core i7 32GB', caracteristicas: { procesador: 'Core i7-14700', memoria: '32 GB DDR4', almacenamiento: 'SSD 2 TB' }, precio_decme_iva: 11600, margen_pct: 20, equipos: 98, estado: 'cotizada' },
    { id: '2', folio: '013', fecha: '2026-12-04', descripcion: 'AC-2', sku_modelo: 'AC-2', caracteristicas: {}, equipos: 45, estado: 'solicitada' },
    { id: '3', folio: '003', cliente: 'CT', fecha: '2026-11-10', descripcion: 'AC-1', sku_modelo: 'AC-1', caracteristicas: {}, precio_decme_iva: 6999, oc: 'OC-1', equipos: 10, estado: 'ganada' },
  ],
  cotPrecios: [],
};

test('cotizaciones: con información sensible se ve costo, margen y precio sin IVA; sin ella no', () => {
  const con = ver(CotizacionesVista, { datos: datosCot, hoy: '2026-12-07', sensible: true });
  for (const t of ['2 cotizaciones abiertas', '1 sin precio de DECME', 'Costo s/IVA', '$10,000', '20 %', '$12,500', 'sin cliente', 'Sin precio · 3 d', '≈ $6,465 costo']) assert.ok(con.includes(t), t);
  const sin = ver(CotizacionesVista, { datos: datosCot, hoy: '2026-12-07', sensible: false, movil: true });
  for (const t of ['Costo', 'Margen', '$10,000', '$11,600', '≈']) assert.ok(!sin.includes(t), t);
  assert.ok(sin.includes('$12,500'));
});

test('componentes: diferencia deducida entre dos modelos que sólo cambian en Windows', () => {
  const html = ver(ComponentesVista, { datos: datosCot, hoy: '2026-12-07' });
  for (const t of ['Windows', 'Home → Pro', '+$431', 'limpia', 'Costo por configuración', 'Sin movimientos todavía']) assert.ok(html.includes(t), t);
});
