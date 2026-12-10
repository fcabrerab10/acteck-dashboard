// Tipo de cambio: variación y valor vigente en una fecha (puro).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { variacionTc, tcEnFecha } = await vite.ssrLoadModule('/src/lib/tipoCambio.js');
test.after(() => vite.close());

const rows = [
  { fecha: '2025-12-08', valor: 20 }, { fecha: '2026-01-05', valor: 18 }, { fecha: '2026-09-09', valor: 19 },
  { fecha: '2026-11-06', valor: 21 }, { fecha: '2026-12-07', valor: 19.5 }, { fecha: '2026-12-08', valor: 19.8 },
];
test('tcEnFecha toma el último publicado en o antes de la fecha', () => {
  assert.equal(tcEnFecha(rows, '2026-12-06'), 21);
  assert.equal(tcEnFecha(rows, '2026-12-08'), 19.8);
  assert.equal(tcEnFecha(rows, '2025-01-01'), null);
});
test('variacionTc compara contra 30 d, 90 d, inicio de año y un año', () => {
  const v = variacionTc(rows);
  assert.equal(v.hoy, 19.8);
  const por = Object.fromEntries(v.contra.map((c) => [c.id, c]));
  assert.equal(por.ayer.valor, 19.5);
  assert.equal(por.d30.valor, 21);
  assert.equal(por.d90.valor, 19);
  assert.equal(por.anio.valor, 18);
  assert.equal(por.a1.valor, 20);
  assert.ok(Math.abs(por.a1.pct + 0.01) < 1e-9);
  assert.equal(v.min.valor, 18); assert.equal(v.max.valor, 21);
  assert.equal(variacionTc([]), null);
});
