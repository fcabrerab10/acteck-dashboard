// Página del cliente · «Sell in vs sell out del año, con la cuota» (2026-10-26). node --test scripts/test-analisis-siso.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
test.after(async () => { await vite.close(); setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });
const s = await vite.ssrLoadModule('/src/modules/comercial/analisis/siso.js');
const { idxMes } = await vite.ssrLoadModule('/src/modules/comercial/analisis/calc.js');

const mensual = new Map();
// venta_neta = lo facturado menos notas de crédito y bonificaciones; contra ella va la cuota (2026-12-07).
for (let m = 1; m <= 9; m += 1) mensual.set(idxMes(2026, m), { fact_neta: m >= 6 ? 16e6 : 9e6, venta_neta: m >= 7 ? 14e6 : m === 6 ? 9.5e6 : 8e6 });
for (let m = 1; m <= 12; m += 1) mensual.set(idxMes(2025, m), { fact_neta: 8e6, venta_neta: 7e6 });
const mensualSO = [
  ...Array.from({ length: 9 }, (_, i) => ({ cuenta: 'cva', anio: 2026, mes: i + 1, importe: i === 8 ? 34.8e6 : 20e6 })),
  { cuenta: 'ct', anio: 2026, mes: 9, importe: 99e6 }, { cuenta: 'cva', anio: 2025, mes: 9, importe: 5e6 },
];
const cuotas = new Map();
for (let m = 1; m <= 12; m += 1) cuotas.set(`00417|2026|${m}`, 10e6);

test('serieSiSoAnio: 12 meses, futuro en null, cuenta y cuota', () => {
  const serie = s.serieSiSoAnio({ mensual, mensualSO, cuenta: 'cva', cuotas, cliente: '00417', anio: 2026, hastaMes: 10 });
  assert.equal(serie.length, 12);
  assert.equal(serie[8].sellIn, 16e6); assert.equal(serie[8].sellOut, 34.8e6); assert.equal(serie[8].anterior, 8e6); assert.equal(serie[8].cuota, 10e6);
  assert.equal(serie[9].sellIn, 0); assert.equal(serie[10].sellIn, null); assert.equal(serie[10].sellOut, null); assert.equal(serie[10].cuota, 10e6);
  assert.equal(serie[8].x, 'Sep');
  assert.equal(serie[8].ventaNeta, 14e6); assert.equal(serie[9].ventaNeta, 0, 'mes sin fila = 0 si el mensual trae venta neta'); assert.equal(serie[10].ventaNeta, null);
  // sin cuenta → sellOut null; sin cuotas → cuota null
  const sin = s.serieSiSoAnio({ mensual, mensualSO, cuenta: null, cuotas: null, cliente: '00417', anio: 2026 });
  assert.equal(sin[8].sellOut, null); assert.equal(sin[8].cuota, null);
});

test('fraseSiSo: racha de cuota, sell out y SO/SI', () => {
  const serie = s.serieSiSoAnio({ mensual, mensualSO, cuenta: 'cva', cuotas, cliente: '00417', anio: 2026, hastaMes: 10 });
  const f = s.fraseSiSo(serie, { anio: 2026, hastaMes: 10 });
  // Con venta neta: junio (9.5 M) no llega a la cuota de 10 M aunque facturó 16 M; la racha arranca en julio y sep va al 140 %.
  assert.match(f, /^Arriba de cuota desde jul \(sep al 140 %\); en sep desplazó \$34\.800M y le vendimos \$16\.000M: SO\/SI 2\.2\.$/);
  assert.match(s.fraseSiSo(serie, { anio: 2026, hastaMes: 10, cuotaCon: 'sellIn' }), /^Arriba de cuota desde jun \(sep al 160 %\);/, 'con lo facturado, sólo si se pide');
  // Mensual sin venta_neta: la frase no habla de cuota (no compara en silencio con lo facturado).
  const sinVn = new Map([...mensual].map(([k, v]) => [k, { fact_neta: v.fact_neta }]));
  const serieSin = s.serieSiSoAnio({ mensual: sinVn, mensualSO, cuenta: 'cva', cuotas, cliente: '00417', anio: 2026, hastaMes: 10 });
  assert.equal(serieSin[8].ventaNeta, null);
  assert.equal(s.fraseSiSo(serieSin, { anio: 2026, hastaMes: 10 }), 'En sep desplazó $34.800M y le vendimos $16.000M: SO/SI 2.2.');
  // sin sell out → compara con el año anterior; sin cuota → sólo esa parte
  const sin = s.serieSiSoAnio({ mensual, cuenta: null, cuotas: null, cliente: '00417', anio: 2026, hastaMes: 10 });
  assert.equal(s.fraseSiSo(sin, { anio: 2026, hastaMes: 10 }), 'En sep le vendimos $16.000M (+100 % vs sep 2025).');
  // debajo de cuota en un solo mes
  const m2 = new Map(mensual); m2.set(idxMes(2026, 9), { fact_neta: 6e6, venta_neta: 5e6 });
  const bajo = s.serieSiSoAnio({ mensual: m2, cuenta: null, cuotas, cliente: '00417', anio: 2026, hastaMes: 10 });
  assert.match(s.fraseSiSo(bajo, { anio: 2026, hastaMes: 10 }), /^Debajo de cuota en sep \(50 %\);/);
  assert.equal(s.fraseSiSo(s.serieSiSoAnio({ mensual: new Map(), cliente: 'x', anio: 2024 }), { anio: 2024 }), 'Sin facturación en 2024.');
});
