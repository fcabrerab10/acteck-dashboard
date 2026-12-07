// Tablas en pantallas de dedo (iPhone Duo abierto, iPad · 2026-12-07): una tabla con desplazamiento vertical propio
// atrapa el dedo, así que con dedo `TablaCompacta` se pinta a su alto por tandas y sin caja con scroll; sin dedo
// (computadora) no cambia nada. SSR sin red.
//   node --test scripts/test-tabla-tactil.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';

let dedo = false;
globalThis.window ??= globalThis;
globalThis.navigator ??= { userAgent: 'node', language: 'es-MX', onLine: true };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, clear() {} };
globalThis.matchMedia = (q) => ({ matches: /pointer:\s*coarse/.test(String(q)) ? dedo : false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
test.after(async () => { await vite.close(); setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });

const { ThemeProvider } = await vite.ssrLoadModule('/src/lib/themeContext.jsx');
const { default: TablaCompacta } = await vite.ssrLoadModule('/src/components/kit/TablaCompacta.jsx');
const { filasIniciales } = await vite.ssrLoadModule('/src/lib/useCajaTactil.js');

const pintar = (el) => renderToString(React.createElement(ThemeProvider, null, el));
const columnas = [{ key: 'sku', label: 'SKU', align: 'left' }, { key: 'pz', label: 'Piezas', sum: true }, { key: 'largo', label: 'Margen Mayoreo AAA', envolver: true }];
const filas = Array.from({ length: 100 }, (_, i) => ({ sku: `AC-${900000 + i}`, pz: i + 1, largo: i }));
const tabla = (extra = {}) => pintar(React.createElement(TablaCompacta, { columnas, filas, rowKey: (r) => r.sku, maxHeight: 420, ...extra }));
const cuenta = (html, re) => (html.match(re) || []).length;

test('sin dedo: la tabla conserva su caja con alto y todas sus filas', () => {
  dedo = false;
  const html = tabla();
  assert.ok(!/data-sin-anidar/.test(html));
  assert.match(html, /max-height:min\(420px/);
  assert.equal(cuenta(html, /AC-9\d{5}/g), 100);
  assert.ok(!/Mostrar \d+ más/.test(html));
  assert.equal(filasIniciales(), 120);
});

test('con dedo: sin alto fijo, 40 filas y «Mostrar más»; el total sigue siendo de todas', () => {
  dedo = true;
  const html = tabla();
  assert.match(html, /data-sin-anidar/);
  assert.ok(!/max-height:min\(420px/.test(html), 'no debe quedar caja con alto');
  assert.equal(cuenta(html, /AC-9\d{5}/g), 40);
  assert.match(html, /40<!-- --> de <!-- -->100|40 de 100/);
  assert.match(html, /Mostrar <!-- -->60<!-- --> más|Mostrar 60 más/);
  assert.ok(/>5[,.\s]?050</.test(html), 'el total (Σ 1..100 = 5050) no depende de las filas pintadas');
  assert.equal(filasIniciales(), 40);
});

test('con dedo: la fila abierta siempre se pinta aunque quede después de la tanda', () => {
  dedo = true;
  const html = tabla({ expandidoKey: 'AC-900069', renderExpandido: (r) => React.createElement('div', null, `detalle de ${r.sku}`) });
  assert.match(html, /detalle de <!-- -->AC-900069|detalle de AC-900069/);
  assert.equal(cuenta(html, /<td[^>]*>(?:<[^>]+>)*AC-9\d{5}/g) >= 70, true);
});

test('con dedo: `anidar` conserva el desplazamiento propio (lista de la vista dividida)', () => {
  dedo = true;
  const html = tabla({ anidar: true });
  assert.ok(!/data-sin-anidar/.test(html));
  assert.match(html, /max-height:min\(420px/);
});

test('`envolver` deja que el título de la columna baje de renglón', () => {
  dedo = false;
  const html = tabla();
  assert.match(html, /white-space:normal[^"]*"[^>]*>(?:<[^>]+>)*Margen Mayoreo AAA/);
});
