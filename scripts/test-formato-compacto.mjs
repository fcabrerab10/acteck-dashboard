// Formato compacto de un decimal (src/lib/format.js#moneyCompact1): sustituye 7 copias idénticas (2026-11-20).
// Compara contra las dos variantes literales que había y fija que NO es moneyCompact (esa recorta «.0»).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { moneyCompact1, moneyCompact, compacto } from '../src/lib/format.js';

// 2026-12-01 (Fernando: «no únicamente 3.52, quiero ver 3,524»): los compactos ya no pintan millones con un decimal.
// Regla única en format.js#compacto: ≥ 1,000 M → «1,234M» · ≥ 100 K → «3,352K» · menos → la cifra completa.
test('compacto: miles con separador, sin perder cifras', () => {
  assert.equal(compacto(3352400), '3,352K'); assert.equal(compacto(820400), '820K'); assert.equal(compacto(99999), '99,999');
  assert.equal(compacto(100000), '100K'); assert.equal(compacto(82340), '82,340'); assert.equal(compacto(0), '0');
  assert.equal(compacto(1.2345e9), '1,235M'); assert.equal(compacto(-1.5e6), '-1,500K'); assert.equal(compacto(null), '0');
  assert.equal(moneyCompact(20134000), '$20,134K'); assert.equal(moneyCompact(-1.5e6), '-$1,500K'); assert.equal(moneyCompact(null), '—'); assert.equal(moneyCompact(0), '$0');
  assert.equal(moneyCompact1(1e6), '$1,000K'); assert.equal(moneyCompact1(-1.5e6), '$-1,500K'); assert.equal(moneyCompact1(-1.5e6, { signo: '−' }), '−$1,500K');
  assert.equal(moneyCompact1('2500000'), '$2,500K'); assert.equal(moneyCompact1('abc'), '$0'); assert.equal(moneyCompact1(999.5), '$1,000');
});

test('las siete copias ya llaman a la de src/lib/format.js', () => {
  const leer = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
  for (const p of ['movil/pestanas/cliente/pagosCalc.js', 'movil/pestanas/cliente/calculo.js', 'modules/comercial/propuestas/resumen.js', 'modules/comercial/forecast/sopCalculo.js',
    'modules/comercial/analisis/siso.js', 'modules/comercial/analisis/ritmo.js', 'modules/comercial/sellout/sucursales.js']) {
    const s = leer(p);
    assert.match(s, /moneyCompact1\(n/, p); assert.doesNotMatch(s, /1e6\)\.toFixed\(1\)\}M/, `${p} no formatea a mano`);
  }
});
