// Guardia de toques (lib/tactil.js · 2026-12-07): con dedo, los mouseover/mouseout que iOS inventa después de un toque
// no llegan a React (nada se queda «marcado»); con mouse de verdad el hover sigue igual. Documento simulado, sin red.
//   node --test scripts/test-guardia-toque.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const oyentes = {};
const raiz = { attrs: new Set(), setAttribute(k) { this.attrs.add(k); }, removeAttribute(k) { this.attrs.delete(k); } };
globalThis.Node = class {};
globalThis.MouseEvent = class { constructor(type, init) { this.type = type; Object.assign(this, init); } };
globalThis.document = { documentElement: raiz, addEventListener(tipo, fn) { (oyentes[tipo] ||= []).push(fn); } };

const emitir = (tipo, ev = {}) => {
  const e = { type: tipo, frenado: false, stopPropagation() { this.frenado = true; }, ...ev };
  (oyentes[tipo] || []).forEach((fn) => fn(e));
  return e;
};
const elemento = () => ({ isConnected: true, avisos: [], dispatchEvent(e) { this.avisos.push(e.type); emitir(e.type, { target: this }); } });

const { instalarGuardiaToque, ultimoFueDedo } = await import('../src/lib/tactil.js');
instalarGuardiaToque();
instalarGuardiaToque(); // dos veces no duplica oyentes

test('se instala una sola vez', () => {
  assert.equal(oyentes.mouseover.length, 1);
  assert.equal(oyentes.touchstart.length, 1);
});

test('con mouse el hover pasa tal cual', () => {
  const fila = elemento();
  assert.equal(emitir('mouseover', { target: fila }).frenado, false);
  assert.equal(emitir('mouseout', { target: fila }).frenado, false);
  assert.equal(ultimoFueDedo(), false);
  assert.ok(!raiz.attrs.has('data-dedo'));
});

test('al pasar a dedo se suelta lo que el mouse dejó resaltado y el hover inventado ya no pasa', () => {
  const fila = elemento();
  emitir('mouseover', { target: fila });
  emitir('touchstart', { target: {} });
  assert.deepEqual(fila.avisos, ['mouseout'], 'la fila resaltada recibe su salida');
  assert.equal(ultimoFueDedo(), true);
  assert.ok(raiz.attrs.has('data-dedo'));
  const otra = elemento();
  assert.equal(emitir('mouseover', { target: otra }).frenado, true);
  assert.equal(emitir('mouseout', { target: otra }).frenado, true);
});

test('una gráfica tocada suelta su lectura al tocar fuera de ella', () => {
  const grafica = { ...elemento(), contains: () => false };
  emitir('mousemove', { target: { closest: (sel) => (sel === '.recharts-wrapper' ? grafica : null) } });
  emitir('touchstart', { target: {} });
  assert.deepEqual(grafica.avisos, ['mouseout']);
  emitir('touchstart', { target: {} });
  assert.equal(grafica.avisos.length, 1, 'sólo se avisa una vez');
});

test('en cuanto se mueve un mouse de verdad, el hover vuelve', () => {
  emitir('pointermove', { pointerType: 'touch' });
  assert.equal(ultimoFueDedo(), true, 'un puntero de dedo no lo suelta');
  emitir('pointermove', { pointerType: 'mouse' });
  assert.equal(ultimoFueDedo(), false);
  assert.ok(!raiz.attrs.has('data-dedo'));
  assert.equal(emitir('mouseover', { target: elemento() }).frenado, false);
});
