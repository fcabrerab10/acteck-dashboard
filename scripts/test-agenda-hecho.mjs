// «Lo que hice» (5.0.3) · motor puro del repositorio de lo hecho y del conteo por persona.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diasConHecho, hechasDelDia, porPersona, fmtMinutos, isoLocal } from '../src/modules/agenda6/hecho.js';

const hoy = new Date(2026, 11, 8, 18, 0);
const t = (d, h) => new Date(2026, 11, d, h, 0).toISOString();
const items = [
  { id: 1, estado: 'hecha', propietario: 'fer', completado_en: t(8, 10), titulo: 'A' },
  { id: 2, estado: 'hecha', propietario: 'fer', completado_en: t(8, 12), titulo: 'B' },
  { id: 3, estado: 'hecha', propietario: 'fer', completado_en: t(7, 9), titulo: 'C' },
  { id: 4, estado: 'abierta', propietario: 'fer', titulo: 'D' },
  { id: 5, estado: 'hecha', propietario: 'kar', responsables: ['kar'], completado_en: t(8, 11), titulo: 'E' },
];

test('lo hecho por día: sólo lo cerrado, de esa persona, lo último primero', () => {
  assert.deepEqual(hechasDelDia(items, 'fer', isoLocal(hoy)).map((i) => i.id), [2, 1]);
  assert.deepEqual(hechasDelDia(items, 'fer', '2026-12-07').map((i) => i.id), [3]);
  const dias = diasConHecho(items, 'fer', { hoy, dias: 3 });
  assert.deepEqual(dias.map((d) => d.n), [2, 1, 0]);
  assert.equal(dias[0].iso, '2026-12-08');
});

test('por persona: actividades y minutos (latidos) del día', () => {
  const eventos = [...Array.from({ length: 95 }, (_, i) => ({ user_id: 'kar', tipo: 10, ts: new Date(2026, 11, 8, 9, i).toISOString() })), { user_id: 'kar', tipo: 3, ts: t(8, 9) }, { user_id: 'fer', tipo: 10, ts: t(7, 9) }];
  const r = porPersona({ items, eventos, personas: [{ user_id: 'fer', nombre: 'Fernando' }, { user_id: 'kar', nombre: 'Karolina' }, { user_id: 'dav', nombre: 'David' }], dia: '2026-12-08' });
  assert.deepEqual(r, [{ user_id: 'fer', nombre: 'Fernando', hechas: 2, minutos: 0 }, { user_id: 'kar', nombre: 'Karolina', hechas: 1, minutos: 95 }]);
  assert.equal(fmtMinutos(95), '1 h 35 min'); assert.equal(fmtMinutos(40), '40 min');
});
