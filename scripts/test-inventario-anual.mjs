// Inventario v5 · comparativo anual: libro de los consultores → foto diaria → medida de hoy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { serieInventarioAnual, lecturaMes } from '../src/modules/comercial/inventario/anual.js';

const libro = [
  { anio: 2025, mes: 1, clave: 'inventario', valor: 157.3e6, libro_anio: 2026, libro_mes: 10 },
  { anio: 2025, mes: 1, clave: 'rotacion', valor: 133.6, libro_anio: 2026, libro_mes: 10 },
  { anio: 2026, mes: 1, clave: 'inventario', valor: 177.7e6, libro_anio: 2026, libro_mes: 10 },
  { anio: 2026, mes: 10, clave: 'inventario', valor: 144.6e6, libro_anio: 2026, libro_mes: 10 },
  { anio: 2026, mes: 11, clave: 'inventario', valor: 999, libro_anio: 2026, libro_mes: 10 }, // aún no cerrado: no cuenta
];
const foto = [
  { anio: 2026, mes: 10, inv_cierre_mes: 117.6e6, cv_ultimos_3_meses: 90e6 },
  { anio: 2026, mes: 11, inv_cierre_mes: 162.8e6, cv_ultimos_3_meses: 81.4e6 },
];

test('el libro manda, la foto completa y el mes en curso es la medida de hoy', () => {
  const s = serieInventarioAnual({ libro, foto, hoy: { anio: 2026, mes: 12, valor: 173.5e6, dias: 130.2 } });
  assert.equal(s.actual.v[0], 177.7e6);
  assert.equal(s.actual.v[9], 144.6e6); assert.equal(s.actual.fuente[9], 'libro');
  assert.equal(s.actual.v[10], 162.8e6); assert.equal(s.actual.fuente[10], 'foto'); assert.equal(s.actual.d[10], 180);
  assert.equal(s.actual.v[11], 173.5e6); assert.equal(s.actual.d[11], 130); assert.equal(s.actual.fuente[11], 'hoy');
  assert.equal(s.actual.v[1], null); // sin dato: nunca $0
  assert.equal(s.anterior.d[0], 134);
  assert.equal(s.ultimo, 11);
});

test('los meses que no han llegado quedan vacíos y la lectura compara contra el año anterior', () => {
  const s = serieInventarioAnual({ libro, foto, hoy: { anio: 2026, mes: 1, valor: 180e6, dias: 110 } });
  assert.equal(s.ultimo, 0);
  assert.equal(s.actual.v[9], null);
  const l = lecturaMes(s, 0);
  assert.equal(l.mes, 'Ene'); assert.equal(l.actual, 180e6);
  assert.ok(Math.abs(l.vsAnterior - 14.43) < 0.01);
  assert.equal(l.vsMesPrevio, null);
});
