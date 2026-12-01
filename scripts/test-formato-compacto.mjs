// Formato compacto de un decimal (src/lib/format.js#moneyCompact1): sustituye 7 copias idénticas (2026-11-20).
// Compara contra las dos variantes literales que había y fija que NO es moneyCompact (esa recorta «.0»).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { moneyCompact1, moneyCompact, compacto } from '../src/lib/format.js';

// 2026-12-01 (Fernando: «no únicamente 3.52, quiero ver 3,524»; «con millones déjalo en M, antes de un millón la K»).
// Regla única en format.js#compacto: ≥ 1 M → tres decimales «3.352M» · ≥ 100 K → «820K» · ≥ 1 K → «86.4K» · menos → «950».
test('compacto: millones con tres decimales y miles en K', () => {
  assert.equal(compacto(3352400), '3.352M'); assert.equal(compacto(20128000), '20.128M'); assert.equal(compacto(1.2345678e9), '1,234.568M');
  assert.equal(compacto(820400), '820K'); assert.equal(compacto(999499), '999K'); assert.equal(compacto(999600), '1.000M');
  assert.equal(compacto(86400), '86.4K'); assert.equal(compacto(86000), '86K'); assert.equal(compacto(1500), '1.5K'); assert.equal(compacto(950), '950'); assert.equal(compacto(0), '0');
  assert.equal(compacto(-1.5e6), '-1.500M'); assert.equal(compacto(null), '0');
  assert.equal(moneyCompact(20134000), '$20.134M'); assert.equal(moneyCompact(-1.5e6), '-$1.500M'); assert.equal(moneyCompact(null), '—'); assert.equal(moneyCompact(0), '$0');
  assert.equal(moneyCompact1(1e6), '$1.000M'); assert.equal(moneyCompact1(-1.5e6), '$-1.500M'); assert.equal(moneyCompact1(-1.5e6, { signo: '−' }), '−$1.500M');
  assert.equal(moneyCompact1('2500000'), '$2.500M'); assert.equal(moneyCompact1('abc'), '$0'); assert.equal(moneyCompact1(820400), '$820K');
});

test('las siete copias ya llaman a la de src/lib/format.js', () => {
  const leer = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
  for (const p of ['movil/pestanas/cliente/pagosCalc.js', 'movil/pestanas/cliente/calculo.js', 'modules/comercial/propuestas/resumen.js', 'modules/comercial/forecast/sopCalculo.js',
    'modules/comercial/analisis/siso.js', 'modules/comercial/analisis/ritmo.js', 'modules/comercial/sellout/sucursales.js']) {
    const s = leer(p);
    assert.match(s, /moneyCompact1\(n/, p); assert.doesNotMatch(s, /1e6\)\.toFixed\(1\)\}M/, `${p} no formatea a mano`);
  }
});
