// Sell in del cliente propio v5 · objetivo anual con cadencia, promedio mensual, facturas del SKU y apoyo por tipo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const O = await vite.ssrLoadModule('/src/modules/comercial/sellin/objetivo.js');
const A = await vite.ssrLoadModule('/src/modules/comercial/home/apoyoTipos.js');
test.after(() => vite.close());

test('objetivo anual: lo que deberíamos llevar = meses cerrados + la parte del mes que ya pasó', () => {
  const o = O.objetivoAnual({ mensual: [100, 50, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0], cuotas: Array(12).fill(100), mes: 3, dia: 15, diasMes: 30 });
  assert.equal(o.objetivo, 1200); assert.equal(o.llevamos, 180); assert.equal(o.deberia, 250); assert.equal(o.diferencia, -70);
  assert.equal(o.pctCerrado, 75); assert.equal(o.acum[2], 180); assert.equal(o.acum[3], null); assert.equal(o.objAcum[11], 1200);
});

test('promedio mensual: sólo meses cerrados, y el mes en curso contra ese promedio', () => {
  const p = O.promedioMensual({ mensual: [100, 200, 60], mensualPrev: Array(12).fill(120), cuotas: Array(12).fill(100), mes: 3 });
  assert.equal(p.promedio, 150); assert.equal(p.meses, 2); assert.equal(p.pctMes, 40); assert.equal(p.prev, 120); assert.equal(p.vsPrev, 25); assert.equal(p.pide, 100);
});

test('apoyo por tipo: agrupa por concepto del ERP, en positivo, y «otros» conserva su detalle', () => {
  const f = (cod, mes, monto, concepto = cod) => ({ anio: 2026, mes, concepto_codigo: cod, concepto, monto });
  const a = A.apoyoPorTipo([f('BINC-901', 1, -100), f('BVND-202', 2, -50), f('BVND-202', 3, -50), f('BVND-201', 3, -40), f('BPRM-101', 4, -10), f('BPRM-102', 4, -5),
    f('BLGT-301', 5, -20, 'CARGOS LOGISTICOS'), f('BADM-401', 5, -8, 'PRONTO PAGO'), f('BINC-901', 12, -999), { anio: 2025, mes: 1, concepto_codigo: 'BINC-901', monto: -1 }], 2026, 11, 2830);
  assert.equal(a.total, 283); assert.equal(Math.round(a.pctBase), 10);
  assert.deepEqual(a.tipos.map((t) => [t.id, t.monto]), [['precios', 100], ['marketing', 100], ['rebate', 40], ['promos', 15], ['otros', 28]]);
  assert.equal(a.tipos[1].meses[1], 50); assert.equal(a.tipos[4].conceptos[0].concepto, 'Cargos logisticos');
});

test('facturas del SKU: devoluciones en negativo, la más reciente primero, y el cambio de precio', async () => {
  const D = await vite.ssrLoadModule('/src/modules/comercial/sellin/DrillFacturasSku.jsx');
  const f = D.facturasDeSku([
    { periodo: '2026-02-12', folio: 'A1', referencia: 'RESURTIDO', movimiento_venta: 'Factura', unidades: 5, precio_unidad_pesos: 1710, monto_venta_pesos: 8550 },
    { periodo: '2026-09-17', folio: 'A2', referencia: 'MONITOR', movimiento_venta: 'Factura', unidades: 40, precio_unidad_pesos: 1530, monto_venta_pesos: 61200 },
    { periodo: '2026-08-21', folio: 'B1', referencia: 'Factura A1', movimiento_venta: 'Devolucion Venta', unidades: 1, precio_unidad_pesos: -1710, monto_venta_pesos: -1710 }]);
  assert.deepEqual(f.map((x) => x.folio), ['A2', 'B1', 'A1']); assert.equal(f[1].piezas, -1); assert.equal(f[1].dev, true);
  const c = D.cambioDePrecio(f);
  assert.equal(c.ultimo, 1530); assert.equal(c.antes, 1710); assert.equal(Math.round(c.pct * 10) / 10, -10.5);
});
