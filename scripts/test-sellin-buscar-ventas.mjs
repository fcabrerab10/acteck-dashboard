// Sell in v5 · buscador de ventas: palabras de la búsqueda y tipo de renglón.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const m = await vite.ssrLoadModule('/src/modules/comercial/sellin/BuscadorVentas.jsx');
test.after(() => vite.close());

test('palabrasDe: minúsculas, sin signos que rompen el filtro, máximo 5', () => {
  assert.deepEqual(m.palabrasDe('  Monitor, PCH (2026) '), ['monitor', 'pch', '2026']);
  assert.deepEqual(m.palabrasDe('A10384957'), ['a10384957']);
  assert.deepEqual(m.palabrasDe('a b'), []);
  assert.equal(m.palabrasDe('uno dos tres cuatro cinco seis siete').length, 5);
  assert.deepEqual(m.palabrasDe('50%_x'), ['50', 'x'].filter((p) => p.length >= 2));
});
test('tipoDe: factura, devolución, nota de crédito y bonificación', () => {
  assert.equal(m.tipoDe({ movimiento_venta: 'Factura' }), 'Factura');
  assert.equal(m.tipoDe({ movimiento_venta: 'Devolucion Venta', instruccion: 'Nota Credito' }), 'Nota de crédito');
  assert.equal(m.tipoDe({ movimiento_venta: 'Devolucion Venta', instruccion: '' }), 'Devolución');
  assert.equal(m.tipoDe({ movimiento_venta: 'Bonificacion Venta' }), 'Bonificación');
});
