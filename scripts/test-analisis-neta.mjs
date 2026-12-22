// Análisis por cliente · la neta de la tabla resta TODO (devoluciones, notas de crédito y bonificaciones) y el margen
// se calcula sobre ella (2026-12-07, Fernando: «a la facturación neta no le estás restando las bonificaciones»).
import test from 'node:test';
import assert from 'node:assert/strict';
import { agregarClientes, aplanar, filaOtros, margenDe, mcDe, serie12 } from '../src/modules/comercial/analisis/calc.js';

// CT Internacional 2026 (cifras reales de mv_analisis_cliente_mes) partido en dos meses, y un 2025 sencillo.
const f = (anio, mes, o) => ({ anio, mes, cliente: '00183', cliente_nombre: 'CT INTERNACIONAL DEL NOROESTE', cliente_key: 'mayoreo', canal: 'MAYOREO', piezas_venta_neta: 1000, ...o });
const rows = [
  f(2026, 1, { fact_bruta: 70_000_000, devoluciones: -1_000_000, rmas: -400_000, bonificaciones: -9_000_000, fact_neta: 69_000_000, venta_neta: 59_600_000, costo_fact_neta: 44_600_000, costo_venta_neta: 44_400_000, contribucion: 24_400_000, utilidad_comercial: 15_200_000 }),
  f(2026, 2, { fact_bruta: 65_249_258, devoluciones: -862_526, rmas: -331_376, bonificaciones: -8_383_255, fact_neta: 64_386_732, venta_neta: 55_672_101, costo_fact_neta: 41_642_254, costo_venta_neta: 41_360_676, contribucion: 22_744_478, utilidad_comercial: 14_311_425 }),
  f(2025, 1, { fact_bruta: 50_000_000, devoluciones: -500_000, rmas: -100_000, bonificaciones: -4_400_000, fact_neta: 49_500_000, venta_neta: 45_000_000, costo_fact_neta: 34_000_000, costo_venta_neta: 33_900_000, contribucion: 15_500_000, utilidad_comercial: 11_100_000 }),
  f(2025, 2, { fact_bruta: 50_000_000, devoluciones: -500_000, rmas: -100_000, bonificaciones: -4_400_000, fact_neta: 49_500_000, venta_neta: 45_000_000, costo_fact_neta: 34_000_000, costo_venta_neta: 33_900_000, contribucion: 15_500_000, utilidad_comercial: 11_100_000 }),
];

test('la venta neta de la fila = bruta − devoluciones − notas de crédito − bonificaciones', () => {
  const { clientes } = agregarClientes(rows, 2026, 2, 'ytd');
  const r = aplanar(clientes[0]);
  assert.equal(Math.round(r.venta_neta), Math.round(r.fact_bruta + r.devoluciones + r.rmas + r.bonificaciones));
  assert.equal(Math.round(r.venta_neta), 115_272_101);
  assert.ok(r.venta_neta < r.fact_neta, 'la fact. neta sólo resta devoluciones');
});

test('el margen real va sobre la venta neta y queda abajo del % MC', () => {
  const { clientes } = agregarClientes(rows, 2026, 2, 'ytd');
  const r = aplanar(clientes[0]);
  assert.equal(r.margen.toFixed(1), '25.6');            // utilidad comercial ÷ venta neta
  assert.equal(mcDe(clientes[0].cur).toFixed(1), '35.3'); // contribución ÷ fact. neta (antes de NC y bonificaciones)
  assert.equal(margenDe({ venta_neta: 0, utilidad_comercial: 5 }), null);
  assert.equal(margenDe(null), null);
});

// 2026-12-22 (Fernando: «que cuadre con la pestaña de mis clientes propios»): la cifra principal de la tabla es lo
// FACTURADO (Fact Neta), la misma de la página de cada cliente; la venta neta queda como columna de apoyo.
test('el YoY de la fila compara lo facturado contra lo facturado', () => {
  const { clientes } = agregarClientes(rows, 2026, 2, 'ytd');
  const r = aplanar(clientes[0]);
  assert.equal(r.prevFn, 99_000_000);
  assert.equal(r.prevVn, 90_000_000);
  assert.equal(r.yoy.toFixed(1), ((133_386_732 - 99_000_000) / 99_000_000 * 100).toFixed(1));
});

test('«Otros» y la serie de 12 meses también traen venta neta', () => {
  const { clientes } = agregarClientes(rows, 2026, 2, 'ytd');
  const otros = aplanar(filaOtros([aplanar(clientes[0])]));
  assert.equal(Math.round(otros.venta_neta), 115_272_101);
  assert.equal(otros.margen.toFixed(1), '25.6');
  const s = serie12(clientes[0].mensual, 2026, 2);
  assert.equal(s.at(-1).venta_neta, 55_672_101);
  assert.equal(s.at(-1).fact_neta, 64_386_732);
});
