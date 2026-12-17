// Sell out de Digitalife v5 · motor puro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mesesCerrados, ventaEnMeses, diasDe, tonoDias, pcsPorMes, mezclaDelMes, componentesEnPcs, semanaIso, ventaPorSemana, semanasPcel, margenCliente } from '../src/modules/comercial/sellout/digitalife.js';

test('meses cerrados cruzan de año', () => {
  assert.deepEqual(mesesCerrados(new Date(2026, 11, 17)).map((x) => `${x.anio}-${x.mes}`), ['2026-9', '2026-10', '2026-11']);
  assert.deepEqual(mesesCerrados(new Date(2027, 1, 3)).map((x) => `${x.anio}-${x.mes}`), ['2026-11', '2026-12', '2027-1']);
  assert.equal(mesesCerrados(new Date(2026, 11, 17)).reduce((s, x) => s + x.dias, 0), 91);
});

test('días de inventario y su tono', () => {
  assert.equal(diasDe(103, 71, 91), 132);
  assert.equal(diasDe(50, 0, 91), null);
  assert.equal(tonoDias(132, 90), 'orange');
  assert.equal(tonoDias(20, 90), 'red');
  assert.equal(tonoDias(64, 90), 'green');
  assert.equal(tonoDias(null), 'neutral');
});

const PCS = [
  { anio: 2026, mes: 11, pcs: 326, componentes: 1, combo: 'Gabinete' },
  { anio: 2026, mes: 11, pcs: 64, componentes: 2, combo: 'Gabinete + Monitor' },
  { anio: 2026, mes: 11, pcs: 18, componentes: 2, combo: 'Fuente de Poder + Gabinete' },
  { anio: 2026, mes: 11, pcs: 3, componentes: 4, combo: 'Combo + Enfriamiento + Gabinete + Monitor' },
  { anio: 2026, mes: 10, pcs: 10, componentes: 1, combo: 'Monitor' },
  { anio: 2025, mes: 11, pcs: 99, componentes: 1, combo: 'Gabinete' },
];

test('PCs por mes y mezcla del mes', () => {
  const m = pcsPorMes(PCS, 2026);
  assert.deepEqual(m[10], { mes: 11, pcs: 411, c1: 326, c2: 82, c3: 3 });
  assert.equal(m[9].pcs, 10);
  const x = mezclaDelMes(PCS, 2026, 11);
  assert.deepEqual(x, { pcs: 411, gabinete: 411, fuente: 18, monitor: 67, enfriamiento: 3 });
});

test('componentes que se van en PCs con lo que le queda', () => {
  const meses = mesesCerrados(new Date(2026, 11, 17));
  const skuMes = [
    { sku: 'AC-1', anio: 2026, mes: 9, piezas: 60, piezas_ensamble: 50, monto: 100 },
    { sku: 'AC-1', anio: 2026, mes: 11, piezas: 31, piezas_ensamble: 30, monto: 100 },
    { sku: 'AC-2', anio: 2026, mes: 10, piezas: 20, piezas_ensamble: 0, monto: 100 },
    { sku: 'AC-3', anio: 2026, mes: 10, piezas: 10, piezas_ensamble: 10, monto: 100 },
    { sku: 'AC-1', anio: 2026, mes: 12, piezas: 999, piezas_ensamble: 999, monto: 1 },
  ];
  assert.equal(ventaEnMeses(skuMes, meses).get('AC-1').pz, 91);
  const c = componentesEnPcs(skuMes, meses, new Map([['AC-1', { stock: 48 }]]));
  assert.deepEqual(c.map((x) => x.sku), ['AC-1', 'AC-3']);
  assert.equal(c[0].enPcs, 80);
  assert.equal(c[0].dias, 48);
  assert.equal(c[1].stock, 0);
  assert.equal(c[1].dias, 0);
});

test('venta por semana con el inventario de cada semana', () => {
  assert.deepEqual(semanaIso('2026-12-08'), { anio: 2026, semana: 50 });
  assert.deepEqual(semanaIso('2027-01-01'), { anio: 2026, semana: 53 });
  const s = ventaPorSemana(
    [{ fecha: '2026-12-08', cantidad: 4 }, { fecha: '2026-12-09', cantidad: 2 }, { fecha: '2026-11-24', cantidad: 12 }],
    [{ fecha: '2026-12-02', cantidad: 3 }],
    [{ anio: 2026, semana: 50, stock: 103 }, { anio: 2026, semana: 48, stock: 120 }],
    4,
  );
  assert.deepEqual(s.map((x) => x.semana), [47, 48, 49, 50]);
  assert.deepEqual(s[3], { anio: 2026, semana: 50, pz: 6, ens: 0, stock: 103 });
  assert.equal(s[2].ens, 3);
  assert.equal(s[1].pz, 12);
  assert.equal(s[0].pz, 0);
  assert.deepEqual(ventaPorSemana([], [], []), []);
});

test('margen del cliente', () => {
  const m = margenCliente(1120.3, 905);
  assert.equal(Math.round(m.pct), 19);
  assert.equal(Math.round(m.porPieza), 215);
  assert.equal(margenCliente(0, 905), null);
});

test('PCEL: semanas de su venta-marca sumando claves', () => {
  const r = semanasPcel([
    { anio: 2026, semana: 49, vta_semana: 5, inventario: 40, costo_promedio: 400 },
    { anio: 2026, semana: 50, vta_semana: 7, inventario: 33, costo_promedio: 380 },
    { anio: 2026, semana: 50, vta_semana: 1, inventario: 2, costo_promedio: 0 },
    { anio: 2025, semana: 52, vta_semana: 9, inventario: 9, costo_promedio: 410 },
  ], 2);
  assert.deepEqual(r.semanas.map((s) => [s.semana, s.pz, s.stock]), [[49, 5, 40], [50, 8, 35]]);
  assert.equal(r.costoHoy, 380);
  assert.equal(r.costoAntes, 400);
});
