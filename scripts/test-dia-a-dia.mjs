// Sell in · Día a día: motor puro. node --test scripts/test-dia-a-dia.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { diasHabiles, diaHabilDe, serieMes, armarDiaADia, mesAnterior } from '../src/modules/comercial/sellin/ritmoDiario.js';

test('días hábiles: lunes a viernes, como el CRM', () => {
  assert.equal(diasHabiles(2026, 12).length, 23);
  assert.equal(diasHabiles(2026, 11).length, 21);
  assert.deepEqual(diaHabilDe(new Date(2026, 11, 28)), { n: 20, de: 23 });
  assert.deepEqual(mesAnterior(2027, 1), { anio: 2026, mes: 12 });
});

test('el fin de semana se suma al día hábil anterior y el mes en curso se corta en hoy', () => {
  const filas = [{ anio: 2026, mes: 12, dia: 4, fact_neta: 100 }, { anio: 2026, mes: 12, dia: 5, fact_neta: 7 }, { anio: 2026, mes: 12, dia: 7, fact_neta: 50 },
    { anio: 2026, mes: 11, dia: 1, fact_neta: 9 }, { anio: 2026, mes: 11, dia: 2, fact_neta: 20 }, { anio: 2026, mes: 11, dia: 30, fact_neta: 300 }];
  const hoy = new Date(2026, 11, 8);
  const s = serieMes(filas, 2026, 12, hoy);
  assert.equal(s.valores[3], 107); assert.equal(s.valores[4], 50); assert.equal(s.hasta, 6);
  const d = armarDiaADia(filas, { anio: 2026, mes: 12, hoy });
  assert.equal(d.anterior.valores[0], 29);                // domingo 1-nov → primer día hábil
  assert.equal(d.datos.length, 23);
  assert.equal(d.datos[5].acum, 157); assert.equal(d.datos[6].acum, null);   // lo que falta del mes no se pinta
  assert.equal(d.datos[21].acumAnt, null);                 // noviembre sólo tiene 21 días hábiles
  assert.equal(d.a.total, 157); assert.equal(d.a.max.dia, 4); assert.equal(d.a.n, 6);
  assert.equal(d.b.total, 29); assert.equal(d.bMes.total, 329);
  assert.ok(Math.abs(d.a.promedio - 157 / 6) < 1e-9);
});
