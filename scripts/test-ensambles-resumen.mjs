// Ensambles medidos por PC y por familia (sellout/EnsamblesResumen.jsx#resumenEnsambles), 2026-12-01.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
test.after(async () => { await vite.close(); setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });
const { resumenEnsambles } = await vite.ssrLoadModule('/src/modules/comercial/sellout/EnsamblesResumen.jsx');

const combos = [
  { anio: 2026, mes: 11, componentes: 1, combo: 'Gabinete', pcs: 187, piezas: 300 },
  { anio: 2026, mes: 11, componentes: 1, combo: 'Monitor', pcs: 3, piezas: 17 },
  { anio: 2026, mes: 11, componentes: 2, combo: 'Gabinete + Monitor', pcs: 21, piezas: 60 },
  { anio: 2026, mes: 11, componentes: 2, combo: 'Enfriamiento Liquido + Gabinete', pcs: 18, piezas: 50 },
  { anio: 2026, mes: 11, componentes: 4, combo: 'Combo + Enfriamiento + Gabinete + Monitor', pcs: 3, piezas: 12 },
  { anio: 2026, mes: 10, componentes: 1, combo: 'Gabinete', pcs: 200, piezas: 385 },
];
const skuMes = [
  { sku: 'G1', anio: 2026, mes: 11, piezas: 736, piezas_ensamble: 428 },
  { sku: 'M1', anio: 2026, mes: 11, piezas: 472, piezas_ensamble: 68 },
  { sku: 'X1', anio: 2026, mes: 11, piezas: 100, piezas_ensamble: 0 },
  { sku: 'G1', anio: 2026, mes: 10, piezas: 500, piezas_ensamble: 300 },
];
const familiaDe = (s) => ({ G1: 'Gabinete', M1: 'Monitor', X1: 'Mouse' }[s]);

test('PCs del mes, componentes por PC y combinaciones', () => {
  const r = resumenEnsambles({ combos, skuMes, familiaDe, anio: 2026, mes: 11 });
  assert.equal(r.pcs, 232); assert.equal(r.piezas, 439); assert.equal(r.anterior, 200);
  assert.equal(r.pedidos, 0);   // estas filas de ejemplo no traen `pedidos`
  assert.deepEqual(r.porComponentes.map((x) => x.pcs), [190, 39, 3]);
  assert.equal(r.conVarios, 42); assert.equal(Math.round(r.pctVarios), 18);
  assert.deepEqual(r.combinaciones.map((c) => c.combo), ['Gabinete + Monitor', 'Enfriamiento Liquido + Gabinete', 'Combo + Enfriamiento + Gabinete + Monitor']);
  assert.equal(r.serie[9], 200); assert.equal(r.serie[10], 232);
});
test('familias: sólo las que salen por ensamble, con su % del mes', () => {
  const r = resumenEnsambles({ combos, skuMes, familiaDe, anio: 2026, mes: 11 });
  assert.deepEqual(r.familias.map((f) => [f.familia, Math.round(f.pct)]), [['Gabinete', 58], ['Monitor', 14]]);
});
test('mes sin ensambles no truena', () => {
  const r = resumenEnsambles({ combos, skuMes, familiaDe, anio: 2026, mes: 3 });
  assert.equal(r.pcs, 0); assert.equal(r.porPc, null); assert.equal(r.familias.length, 0);
});
