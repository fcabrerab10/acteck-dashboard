// Orden del roadmap en las tablas por SKU (2026-12-14).
import test from 'node:test';
import assert from 'node:assert/strict';
import { indiceRoadmap, ordenarPorRoadmap, posicionRoadmap } from '../src/lib/ordenRoadmap.js';

const rm = [{ sku: 'AV-946360', sort_order: 1 }, { sku: 'AC-900001', sort_order: 2 }, { sku: 'ZM-18011', sort_order: 3 }, { sku: 'BR-900002', sort_order: 4 }];

test('ordena por la posición del roadmap sin importar mayúsculas ni espacios', () => {
  const filas = [{ sku: 'br-900002' }, { sku: ' AC-900001 ' }, { sku: 'AV-946360' }];
  assert.deepEqual(ordenarPorRoadmap(filas, rm).map((f) => f.sku.trim().toUpperCase()), ['AV-946360', 'AC-900001', 'BR-900002']);
});
test('lo que no está en la lista va al final, por clave', () => {
  const filas = [{ sku: 'XX-2' }, { sku: 'BR-900002' }, { sku: 'XX-1' }];
  assert.deepEqual(ordenarPorRoadmap(filas, indiceRoadmap(rm)).map((f) => f.sku), ['BR-900002', 'XX-1', 'XX-2']);
});
test('acepta otra forma de leer el SKU y no cambia el arreglo original', () => {
  const filas = [{ articulo: 'ZM-18011' }, { articulo: 'AV-946360' }];
  const o = ordenarPorRoadmap(filas, rm, (r) => r.articulo);
  assert.equal(o[0].articulo, 'AV-946360'); assert.equal(filas[0].articulo, 'ZM-18011');
  assert.equal(posicionRoadmap(indiceRoadmap(rm), 'zm-18011'), 3);
});
