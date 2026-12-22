// Página del cliente v5 (2026-12-08): motor puro de las siete cifras, la serie mes a mes y la tabla de productos.
//   node --test scripts/test-pagina-cliente-v5.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cifrasCliente, serieMesAMes, filasProductos, tonoInventario, tonoSellOut } from '../src/modules/comercial/analisis/pagina.js';
import { idxMes } from '../src/modules/comercial/analisis/calc.js';

const mensual = new Map([[idxMes(2026, 10), { venta_neta: 100, fact_neta: 120 }], [idxMes(2026, 11), { fact_bruta: 170, devoluciones: -10, fact_neta: 160, rmas: -4, bonificaciones: -6, venta_neta: 150 }]]);
const cliente = { cliente: '00417', mensual, ytd: { fact_bruta: 1150, devoluciones: -50, fact_neta: 1100, rmas: -30, bonificaciones: -70, venta_neta: 1000, utilidad_comercial: 250 }, ytdPrev: { fact_neta: 880, venta_neta: 800 } };
const so = [
  { cuenta: 'cva', anio: 2026, mes: 8, importe: 50, cantidad: 130, sell_in: 40 },
  { cuenta: 'cva', anio: 2026, mes: 11, importe: 300, cantidad: 10, sell_in: 150, inv_piezas: 20, inv_valor: 900 },
];

test('siete cifras: mes pasado, mes, año, cuota del mes, sell out, inventario y margen', () => {
  const c = cifrasCliente({ cliente, anio: 2026, mesMax: 11, cuotas: new Map([['00417|2026|11', 300]]), mensualSO: so, cuenta: 'cva' });
  // Las cifras de sell in son lo FACTURADO (Fact Neta), igual que en la página del cliente propio (2026-12-22).
  assert.equal(c.mesPrev.monto, 120); assert.equal(c.mesPrev.etiqueta, 'Oct');
  assert.equal(c.mes.monto, 160); assert.equal(Math.round(c.cuota.pct), 53);   // Fact Neta ÷ Cuota Venta (160 ÷ 300)
  assert.equal(c.anio.monto, 1100); assert.equal(c.anio.prev, 880);
  // Cara de atrás: de lo facturado a la venta neta, del mes y del año.
  assert.deepEqual(c.desglose.mes, { fact_bruta: 170, devoluciones: -10, fact_neta: 160, rmas: -4, bonificaciones: -6, venta_neta: 150 });
  assert.equal(c.desglose.anio.venta_neta, 1000); assert.equal(c.desglose.anio.bonificaciones, -70);
  assert.equal(c.sellOut.monto, 300); assert.equal(c.sellOut.soSi, 2);
  assert.equal(c.inventario.piezas, 20); assert.equal(c.inventario.semanas, 2);
  assert.equal(c.margen, 25);
  const sin = cifrasCliente({ cliente, anio: 2026, mesMax: 11 });
  assert.equal(sin.sellOut, null); assert.equal(sin.inventario, null); assert.equal(sin.cuota.pct, null); assert.equal(sin.reporta, false);
});

test('serie mes a mes: futuro en null, inventario sólo donde hay foto', () => {
  const s = serieMesAMes({ cliente, anio: 2026, hastaMes: 11, mensualSO: so, cuenta: 'cva', invMes: [{ anio: 2026, mes: 11, semana: 45, valor: 800 }, { anio: 2026, mes: 11, semana: 47, valor: 900 }] });
  assert.equal(s[10].sellIn, 160); assert.equal(s[10].sellOut, 300); assert.equal(s[10].inventario, 900);
  assert.equal(s[9].inventario, null); assert.equal(s[11].sellIn, null);
});

test('productos: sell in y sell out por mes, totales, inventario y tono', () => {
  const r = filasProductos({
    detalle: [{ anio: 2026, mes: 11, articulo: 'AC-1', piezas_venta_neta: 10, fact_neta: 1000 }, { anio: 2026, mes: 3, articulo: 'AC-1', piezas_venta_neta: 99, fact_neta: 1 }],
    skuSO: [{ anio: 2026, mes: 11, sku: 'AC-1', cantidad: 13, importe: 2000 }, { anio: 2026, mes: 10, sku: 'AC-2', cantidad: 26, importe: 500 }],
    inventario: [{ sku: 'AC-1', anio: 2026, semana: 47, stock: 4, valor: 400 }, { sku: 'AC-2', anio: 2026, semana: 47, stock: 0 }, { sku: 'AC-9', anio: 2026, semana: 47, stock: 0 }],
    anio: 2026, mesMax: 11, nMeses: 6,
    rd: new Map([['AC-1', {}], ['AC-2', {}], ['AC-9', {}]]),   // los de ejemplo cuentan como SKUs de producto
  });
  assert.equal(r.meses.length, 6); assert.equal(r.meses[5].etiqueta, 'Nov');
  const a = r.filas.find((f) => f.sku === 'AC-1'), b = r.filas.find((f) => f.sku === 'AC-2');
  assert.equal(a.si[5], 10); assert.equal(a.totSi, 10); assert.equal(a.so[5], 13); assert.equal(a.inv, 4); assert.equal(a.semanas, 4);
  assert.equal(b.totSo, 26); assert.equal(tonoInventario(b), 'rojo'); // agotado que sí vende
  assert.ok(!r.filas.some((f) => f.sku === 'AC-9')); // sin venta ni stock no sale
  assert.equal(r.total.totSo, 39); assert.equal(r.total.hayInv, true);
});

test('sell out contra sell in: regla de 60 días (vender la mitad de lo que compra)', () => {
  assert.equal(tonoSellOut(200, 20), 'rojo');
  assert.equal(tonoSellOut(200, 60), 'naranja');
  assert.equal(tonoSellOut(200, 100), 'verde');
  assert.equal(tonoSellOut(0, 50), null);
});
