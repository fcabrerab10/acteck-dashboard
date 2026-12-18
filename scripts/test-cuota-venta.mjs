// Regla del CRM (2026-12-18, Fernando: «todo debe ser con cuota venta»): % de cuota = [% Alcance Venta] =
// Fact Neta ÷ Cuota Venta, en todas las pantallas. Sustituye la regla del 2026-12-07 (venta neta ÷ cuota).
//   node --test scripts/test-cuota-venta.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
test.after(async () => { await vite.close(); setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });

const medidas = await vite.ssrLoadModule('/src/lib/medidas.js');
const wa = await vite.ssrLoadModule('/src/lib/whatsapp.js');
const calc = await vite.ssrLoadModule('/src/modules/comercial/analisis/calc.js');
const { cuotasPorTrimestre } = await vite.ssrLoadModule('/src/modules/comercial/analisis/CuotasTrimestre.jsx');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8');

test('medida oficial: % Alcance Venta = Fact Neta ÷ Cuota Venta', () => {
  assert.match(medidas.FORMULA.pct_alcance_venta, /Fact Neta/);
});

test('alcance: valor ÷ cuota; sin cuota o sin dato → null', () => {
  assert.equal(calc.alcanceCuota(900, 1000), 90);
  assert.equal(calc.alcanceCuota(900, 0), null);
  assert.equal(calc.alcanceCuota(null, 1000), null);
  assert.equal(calc.alcanceCuota(0, 1000), 0);
});

test('cuotas por trimestre: por defecto con lo facturado (Fact Neta)', () => {
  const mensual = new Map();
  for (let m = 1; m <= 6; m += 1) mensual.set(calc.idxMes(2026, m), { fact_neta: 100, venta_neta: 80 });
  const cuotas = new Map(); for (let m = 1; m <= 12; m += 1) cuotas.set(`X|2026|${m}`, 90);
  const q = cuotasPorTrimestre(mensual, cuotas, 'X', 2026, 6);
  assert.equal(q[0].venta, 300); assert.equal(Math.round(q[0].pct), 111); assert.equal(q[0].logrado, true);
});

test('texto para compartir: el % de cuota va con lo facturado, también por canal', () => {
  const t = wa.textoResumenMesCanal({ mes: 11, anio: 2026, mtd: 74.9e6, cuota: 80e6, ytd: 550e6, yoyYtd: 12, ventaNeta: 67.3e6, canales: [{ canal: 'MAYOREO', monto: 40e6, ventaNeta: 36e6, cuota: 45e6 }] });
  assert.match(t, /Facturado: \$74\.9 mdp · 94% de cuota/);
  assert.ok(!/Venta neta[^\n]*de cuota/.test(t));
  assert.match(t, /Mayoreo · \$40\.0 mdp · 89% de cuota/);
});

test('ninguna pantalla divide la venta neta entre la cuota', () => {
  const inicio = leer('modules/general/inicio/calc.js');
  assert.match(inicio, /pctDe\(cur\.fact_neta, cuotaPeriodo\)/); assert.ok(!/pctDe\([a-z.]*venta_neta, cuota/.test(inicio));
  assert.match(leer('modules/general/Inicio.jsx'), /BarraCuota valor=\{c\.fact_neta\}/);
  assert.match(leer('movil/pestanas/Inicio.jsx'), /BarraCuotaM valor=\{r\.cur\.fact_neta\}/);
  assert.match(leer('modules/comercial/sellin/resumen.js'), /pctDe\(cur\.fact_neta, cuotaPeriodo\)/);
  assert.match(leer('modules/general/cabina/calculo.js'), /div\(N\(m\.fact_neta\), q\.mes\)/);
  const analisis = leer('modules/comercial/AnalisisClientesGlobal.jsx');
  assert.match(analisis, /alcanceCuota\(f\.fact_neta, cuota\)/); assert.ok(!/alcanceCuota\([a-z]\.venta_neta/.test(analisis));
  assert.ok(!/alcanceCuota\([^)]*venta_neta/.test(leer('modules/comercial/analisis/excelCliente.js')));
  assert.match(leer('movil/pestanas/AnalisisFicha.jsx'), /alcanceCuota\(mtd, cuotaMes\)/);
  const calcSo = leer('modules/comercial/sellout/calculo.js');
  assert.match(calcSo, /alcanceCuota\(sellIn, cuota\)/); assert.ok(!/alcanceCuota\(ventaNeta, cuota\)/.test(calcSo));
  for (const f of ['modules', 'movil']) void f;
});

test('clientes propios: el objetivo es la Cuota Venta (cuota_ideal), no la mínima', () => {
  assert.match(leer('modules/comercial/home/calc.js'), /ideal: num\(c\?\.cuota_ideal\) \|\| num\(c\?\.cuota_min\)/);
  assert.match(leer('modules/comercial/SellInClienteV2.jsx'), /const cv = Number\(c\.cuota_ideal\) \|\| Number\(c\.cuota_min\)/);
});
