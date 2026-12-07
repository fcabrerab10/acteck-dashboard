// La cuota se mide con VENTA NETA (2026-12-07, Fernando: «pásalo a venta neta en las tres pantallas»).
// Venta neta = bruta − devoluciones − notas de crédito − bonificaciones. Antes el % de cuota era Fact Neta ÷ cuota.
// Reglas: (1) en Inicio, Sell In consolidado, Análisis por cliente y Sell Out consolidado el % sale de venta neta;
// (2) sin el dato el % queda en null («—»), nunca se calcula en silencio con lo facturado; (3) las fichas de clientes
// propios piden lo facturado de forma explícita.
//   node --test scripts/test-cuota-venta-neta.mjs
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
const so = await vite.ssrLoadModule('/src/modules/comercial/sellout/calculo.js');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8');

test('medidas: «% de cuota» de pantalla = Venta Neta ÷ cuota; la medida oficial del director no se toca', () => {
  assert.equal(medidas.ETIQUETA.pct_cuota_neta, '% de cuota');
  assert.match(medidas.FORMULA.pct_cuota_neta, /^Venta Neta \/ Cuota Venta/);
  assert.match(medidas.FORMULA.pct_alcance_venta, /Fact Neta/);
});

test('alcance por cliente: venta neta ÷ cuota; sin cuota o sin dato → null', () => {
  assert.equal(calc.alcanceCuota(900, 1000), 90);
  assert.equal(calc.alcanceCuota(900, 0), null);
  assert.equal(calc.alcanceCuota(900, null), null);
  assert.equal(calc.alcanceCuota(null, 1000), null);
  assert.equal(calc.alcanceCuota(undefined, 1000), null);
  assert.equal(calc.alcanceCuota(0, 1000), 0, 'cero venta neta sí es 0 %');
});

test('cuotas por trimestre: por defecto con venta neta; con lo facturado sólo si se pide', () => {
  const mensual = new Map();
  for (let m = 1; m <= 6; m += 1) mensual.set(calc.idxMes(2026, m), { fact_neta: 100, venta_neta: 80 });
  const cuotas = new Map(); for (let m = 1; m <= 12; m += 1) cuotas.set(`X|2026|${m}`, 90);
  const neta = cuotasPorTrimestre(mensual, cuotas, 'X', 2026, 6);
  assert.equal(neta[0].venta, 240); assert.equal(Math.round(neta[0].pct), 89); assert.equal(neta[0].logrado, false);
  const fact = cuotasPorTrimestre(mensual, cuotas, 'X', 2026, 6, 'fact_neta');
  assert.equal(fact[0].venta, 300); assert.equal(Math.round(fact[0].pct), 111); assert.equal(fact[0].logrado, true);
});

test('Sell Out: la venta neta viaja pegada a la fila de cuota y el índice la suma por cuenta', () => {
  const i = so.indiceVentaNeta([
    { cuenta_sellout: 'ct', anio: 2026, mes: 9, cuota_venta: 10, venta_neta: 7 },
    { cuenta_sellout: 'cva', anio: 2026, mes: 9, cuota_venta: 10 },          // sin venta neta: no entra
    { cuenta_sellout: null, anio: 2026, mes: 9, cuota_venta: 10, venta_neta: 5 }, // sin cuenta: no entra
  ]);
  assert.equal(i.get('ct|2026|9'), 7); assert.equal(i.size, 1);
});

test('texto para compartir: el % de cuota va en el renglón de venta neta', () => {
  const t = wa.textoResumenMesCanal({ mes: 11, anio: 2026, mtd: 74.9e6, cuota: 80e6, ytd: 550e6, yoyYtd: 12, ventaNeta: 67.3e6, canales: [{ canal: 'MAYOREO', monto: 40e6, ventaNeta: 36e6, cuota: 45e6 }, { canal: 'RETAIL', monto: 10e6, cuota: 9e6 }] });
  assert.match(t, /Facturado: \$74\.9 mdp\n/, 'lo facturado ya no lleva % de cuota');
  assert.match(t, /Venta neta: \$67\.3 mdp · 84% de cuota/);
  assert.match(t, /Mayoreo · \$40\.0 mdp · 80% de cuota/, 'el canal también con su venta neta (36 de 45)');
  assert.ok(!/Retail[^\n]*de cuota/.test(t), 'canal sin venta neta: sin %, no se compara con lo facturado');
  // Quien no manda venta neta conserva el texto de antes, con la medida dicha («Facturado … de cuota»).
  const viejo = wa.textoResumenMesCanal({ mes: 11, anio: 2026, mtd: 40e6, cuota: 80e6, ytd: 1, yoyYtd: 0, canales: [] });
  assert.match(viejo, /Facturado: \$40\.0 mdp · 50% de cuota/); assert.ok(!/Venta neta/.test(viejo));
});

test('las tres pantallas ya no dividen lo facturado entre la cuota', () => {
  // Inicio
  const inicio = leer('modules/general/inicio/calc.js');
  assert.match(inicio, /pctDe\(cur\.venta_neta, cuotaPeriodo\)/);
  assert.ok(!/pctDe\(cur\.fact_neta, cuotaPeriodo\)/.test(inicio));
  assert.match(leer('modules/general/Inicio.jsx'), /BarraCuota valor=\{c\.venta_neta\} unidad="netos"/);
  assert.match(leer('movil/pestanas/Inicio.jsx'), /BarraCuotaM valor=\{r\.cur\.venta_neta\} unidad="netos"/);
  // Sell In consolidado (misma cuota de la empresa que Inicio)
  assert.match(leer('modules/comercial/sellin/resumen.js'), /pctDe\(cur\.venta_neta, cuotaPeriodo\)/);
  // Análisis por cliente
  const analisis = leer('modules/comercial/AnalisisClientesGlobal.jsx');
  assert.ok(!/alcanceCuota\([a-z]\.fact_neta/.test(analisis)); assert.match(analisis, /alcanceCuota\(f\.venta_neta, cuota\)/);
  const pagina = leer('modules/comercial/analisis/PaginaCliente.jsx');
  assert.ok(!/alcanceCuota\([^)]*fact_neta/.test(pagina));
  assert.ok(!/alcanceCuota\([^)]*fact_neta/.test(leer('modules/comercial/analisis/excelCliente.js')));
  assert.match(leer('modules/comercial/analisis/calculoLista.js'), /alcanceCuota\(curVn, cuota\)/);
  assert.match(leer('movil/pestanas/AnalisisFicha.jsx'), /alcanceCuota\(mtdNeta, cuotaMes\)/);
  assert.match(leer('movil/pestanas/analisis/datos.js'), /fact_neta,venta_neta/);
  // Sell Out consolidado
  const calcSo = leer('modules/comercial/sellout/calculo.js');
  assert.match(calcSo, /alcanceCuota\(ventaNeta, cuota\)/); assert.ok(!/alcanceCuota\(sellIn, cuota\)/.test(calcSo));
  assert.match(leer('modules/comercial/sellout/datos.js'), /'cuotas-neta'/);
  // ⌘K «cuota de la empresa»
  assert.match(leer('lib/preguntas/responder.js'), /v_erp_medidas_mes'\)\.select\('anio,mes,venta_neta'\)/);
});

test('las fichas de clientes propios piden lo facturado de forma explícita (no cambian en silencio)', () => {
  assert.match(leer('movil/pestanas/cliente/ClientePropioM.jsx'), /medidaCuota="fact_neta"/);
});
