// Estrategia de Precios v5 (2026-12-09): drill simple y tarjeta de fechas (funciones puras de precios/calculo.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.window ??= globalThis;
globalThis.navigator ??= { userAgent: 'node', language: 'es-MX', onLine: true };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, clear() {} };
globalThis.sessionStorage ??= globalThis.localStorage;
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
test.after(async () => { await vite.close(); setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });
const { facturadoPorCliente, precioMasBajo, serieEvolucion, resumenFechas } = await vite.ssrLoadModule('/src/modules/comercial/precios/calculo.js');

const hoy = new Date(2026, 11, 9);
const fact = [
  { anio: 2026, mes: 11, cliente_nombre: 'CT', piezas: 100, monto: 3000 },
  { anio: 2026, mes: 12, cliente_nombre: 'CT', piezas: 50, monto: 1400 },
  { anio: 2026, mes: 3, cliente_nombre: 'CT', piezas: 20, monto: 660 },
  { anio: 2026, mes: 10, cliente_nombre: 'CVA', piezas: 40, monto: 1320 },
  { anio: 2026, mes: 3, cliente_nombre: 'PUBLICO', piezas: 5, monto: 0.05 },
  { anio: 2025, mes: 12, cliente_nombre: 'CVA', piezas: 10, monto: 200 },
];
const precios = { 'Mayoreo AAA': 33 };

test('a quién se le facturó: 3 meses = mes en curso y tres anteriores; el año completo aparte', () => {
  const tres = facturadoPorCliente(fact, precios, null, { anio: 2026, periodo: '3m', hoy });
  assert.deepEqual(tres.map((c) => c.cliente), ['CT', 'CVA']);
  const ct = tres[0];
  assert.equal(ct.piezas, 150); assert.equal(ct.min, 28); assert.equal(ct.max, 30);
  assert.deepEqual(ct.ultimo, { anio: 2026, mes: 12 });
  assert.ok(Math.abs(ct.real - 4400 / 150) < 1e-9);
  const anio = facturadoPorCliente(fact, precios, null, { anio: 2026, periodo: 'anio', hoy });
  assert.equal(anio.find((c) => c.cliente === 'CT').piezas, 170);
  assert.ok(!anio.some((c) => c.piezas === 10)); // 2025 no entra
});

test('precio más bajo: ignora regalos y pagos en especie y prefiere meses de 10 pz o más', () => {
  const b = precioMasBajo(fact, 2026, 33);
  assert.equal(b.cliente, 'CT'); assert.equal(b.precio, 28); assert.equal(b.mes, 12);
  assert.equal(precioMasBajo([], 2026, 33), null);
});

test('evolución: 12 meses, la lista se arrastra y el facturado es el promedio del mes', () => {
  const hist = [{ anio: 2026, mes: 9, 'Mayoreo AAA': 35 }, { anio: 2026, mes: 11, 'Mayoreo AAA': 33 }];
  const s = serieEvolucion(hist, fact, 'Mayoreo AAA', { n: 12, hoy });
  assert.equal(s.length, 12); assert.deepEqual([s[0].anio, s[0].mes], [2026, 1]); assert.equal(s[11].mes, 12);
  assert.equal(s[7].lista, null); assert.equal(s[8].lista, 35); assert.equal(s[9].lista, 35); assert.equal(s[11].lista, 33);
  assert.equal(s[10].facturado, 30); assert.equal(s[1].facturado, null);
});

test('fechas: período vigente, último cambio y listas atrasadas', () => {
  const r = resumenFechas([
    { lista: 'Mayoreo AAA', anio: 2026, mes: 12, vigente_desde: '2026-12-01T12:36:14Z', ultimo_cambio: '2026-12-01T12:36:14Z', cambios_despues: 0, skus: 2206, revisado: '2026-12-10T01:06:05Z' },
    { lista: 'DECME PROVISIONAL', anio: 2026, mes: 12, vigente_desde: '2026-12-01T12:36:14Z', ultimo_cambio: '2026-12-09T19:04:05Z', cambios_despues: 1, skus: 1395, revisado: '2026-12-10T01:06:05Z' },
    { lista: 'VIEJA', anio: 2026, mes: 10, vigente_desde: '2026-10-01T12:00:00Z', ultimo_cambio: '2026-10-01T12:00:00Z', cambios_despues: 0, skus: 10, revisado: '2026-10-30T01:00:00Z' },
  ]);
  assert.equal(r.mes, 12); assert.equal(r.vigenteDesde, '2026-12-01T12:36:14Z'); assert.equal(r.ultimoCambio, '2026-12-09T19:04:05Z');
  assert.equal(r.cambiosDespues, 1); assert.deepEqual(r.listasUltimo, ['DECME PROVISIONAL']); assert.deepEqual(r.atrasadas, ['VIEJA']);
  assert.equal(resumenFechas([]), null);
});
