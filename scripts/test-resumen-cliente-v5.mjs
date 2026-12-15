// Resumen del cliente v5 · cálculos puros (cuota del trimestre, rebate en curso, repartos, cobranza, vendedores, minutas).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const R = await vite.ssrLoadModule('/src/modules/comercial/home/resumenV5.js');
test.after(() => vite.close());

const PCEL = { frecuencia: 'trimestral', modo: 'niveles', requiere_alcance_minimo: 0.9, tiers: [{ pct: 0.01, min_alcance: 0.9 }, { pct: 0.015, min_alcance: 1.06 }, { pct: 0.02, min_alcance: 1.2 }] };
const cuotas = [10, 11, 12].map((mes) => ({ anio: 2026, mes, cuota_min: 1000 }));

test('cuota del trimestre: suma los tres meses contra la cuota ideal', () => {
  const r = { siCur: new Map([[10, 500], [11, 700], [12, 100]]), cuotaDe: () => ({ ideal: 1000, min: 800 }) };
  const q = R.cuotaTrimestre(r, 12);
  assert.equal(q.q, 4); assert.equal(q.si, 1300); assert.equal(q.ideal, 3000); assert.equal(Math.round(q.pct), 43);
});

test('rebate por niveles: sin llegar al mínimo no genera y dice cuánto falta para el primer nivel', () => {
  const fact = [{ sku: 'AC-900001', anio: 2026, mes: 10, monto: 1500 }];
  const x = R.rebateResumen({ fact, cuotas, regla: PCEL, anio: 2026, mes: 12 });
  assert.equal(x.monto, 0); assert.equal(x.siguiente.pct, 0.01); assert.equal(x.siguiente.falta, 1200);   // 90 % de 3,000 − 1,500
});

test('rebate por niveles: ya en un nivel, el siguiente es el que paga más', () => {
  const fact = [{ sku: 'AC-900001', anio: 2026, mes: 11, monto: 3000 }];
  const x = R.rebateResumen({ fact, cuotas, regla: PCEL, anio: 2026, mes: 12 });
  assert.equal(x.monto, 30); assert.equal(x.siguiente.pct, 0.015); assert.equal(x.siguiente.falta, 180); assert.equal(x.siguiente.montoExtra, 18);
});

test('rebate por categoría: monitores y sillas exactos, lo demás a accesorios, sólo el trimestre', () => {
  const regla = { frecuencia: 'trimestral', modo: 'por_categoria', por_categoria: { monitores: 0.02, sillas: 0.02, accesorios: 0.03 } };
  const fact = [{ sku: 'A', anio: 2026, mes: 10, monto: 1000 }, { sku: 'B', anio: 2026, mes: 12, monto: 1000 }, { sku: 'A', anio: 2026, mes: 9, monto: 9999 }];
  const x = R.rebateResumen({ fact, cuotas, regla, anio: 2026, mes: 12, catDe: (s) => (s === 'A' ? 'Monitores' : 'Teclados') });
  assert.equal(x.monto, 50); assert.equal(x.filas.find((f) => f.cat === 'Accesorios').base, 1000);
});

test('reparto por sucursal: no distingue mayúsculas y separa lo que es en línea', () => {
  const cfg = { sucursalMeta: { leon2: { label: 'León', tipo: 'fisica' }, AMAZON: { label: 'Amazon', tipo: 'virtual' } } };
  const d = { so: { sucursalMes: [{ sucursal: 'LEON2', anio: 2026, mes: 1, monto: 300 }, { sucursal: 'amazon', anio: 2026, mes: 2, monto: 100 }, { sucursal: 'LEON2', anio: 2025, mes: 1, monto: 999 }] } };
  const x = R.repartoSucursal(d, cfg, 2026);
  assert.equal(x.filas[0].label, 'León'); assert.equal(x.total, 400); assert.equal(x.pctLinea, 25);
});

test('rebanadas: junta lo chico en «Otras»', () => {
  const x = R.rebanadas([5, 4, 3, 2, 1, 1].map((v, i) => ({ label: `s${i}`, v })), 4);
  assert.equal(x.length, 4); assert.equal(x[3].label, 'Otras'); assert.equal(x[3].v, 4);
});

test('cobranza: próximo vencimiento y antigüedad en porcentaje', () => {
  const d = { detalle: [{ vencimiento: '2026-12-20', saldo_actual: 100 }, { vencimiento: '2026-12-20', saldo_actual: 50 }, { vencimiento: '2026-12-30', saldo_actual: 70 }, { vencimiento: '2026-12-01', saldo_actual: 80 }] };
  const r = { cartera: { total: 300, saldo: 300, vencido: 80, corte: '2026-12-10', buckets: { d1_30: [{ saldo: 80 }], d31_60: [], d61_90: [], mas90: [] } } };
  const x = R.cobranzaSimple(d, r, '2026-12-15');
  assert.equal(x.proximo.fecha, '2026-12-20'); assert.equal(x.proximo.monto, 150); assert.equal(x.proximo.etiqueta, '20 dic');
  assert.equal(x.aging.d30, 27); assert.equal(x.aging.alDia, 73);
});

test('vendedores: usa el mes en curso o el último con dato', () => {
  const filas = [{ anio: 2026, mes: 11, vendedor_nombre: 'Ana', importe: 100 }, { anio: 2026, mes: 11, vendedor_nombre: 'Luis', importe: 300 }, { anio: 2026, mes: 10, vendedor_nombre: 'Eva', importe: 50 }];
  const x = R.vendedoresMes(filas, 2026, 12);
  assert.equal(x.mes, 11); assert.equal(x.activos, 2); assert.equal(x.total, 3); assert.equal(x.top.nombre, 'Luis');
});

test('minutas del cliente: sólo sus reuniones, la más reciente primero, con su avance', async () => {
  const { minutasDeCliente } = await vite.ssrLoadModule('/src/modules/comercial/home/MinutasResumen.jsx');
  const reuniones = [{ id: 'a', cliente_key: 'pcel', tipo: 'reunion', fecha: '2026-11-01' }, { id: 'b', cliente_key: 'pcel', tipo: 'reunion', fecha: '2026-12-01' }, { id: 'c', cliente_key: 'digitalife', tipo: 'reunion', fecha: '2026-12-05' }, { id: 'v', cliente_key: 'pcel', tipo: 'viaje', fecha: '2026-12-06' }];
  const items = [{ id: 1, tipo: 'punto', reunion_id: 'b', estado: 'hecha' }, { id: 2, tipo: 'punto', reunion_id: 'b', estado: 'abierta' }, { id: 3, tipo: 'punto', reunion_id: 'b', estado: 'cancelada' }, { id: 4, tipo: 'tarea', reunion_id: 'b', estado: 'abierta' }];
  const x = minutasDeCliente(reuniones, items, 'pcel');
  assert.deepEqual(x.map((m) => m.id), ['b', 'a']); assert.equal(x[0].total, 2); assert.equal(x[0].hechos, 1); assert.equal(x[0].abiertos, 1);
});

test('punto de minuta: el nombre con el que empieza la frase es el responsable', async () => {
  const { interpretarPunto } = await vite.ssrLoadModule('/src/modules/comercial/home/MinutasResumen.jsx');
  const personas = [{ user_id: 'k', nombre: 'Karolina Veliz' }, { user_id: 'f', nombre: 'Fernando Cabrera' }];
  const a = interpretarPunto('Karolina manda el corte de inventario el viernes', personas, new Date('2026-12-15T12:00:00'));
  assert.deepEqual(a.responsables, ['k']); assert.ok(a.chips.some((c) => c.tipo === 'persona')); assert.ok(a.fecha_limite || a.cuando);
  assert.deepEqual(interpretarPunto('Confirmar OC de monitores', personas).responsables, []);
});
