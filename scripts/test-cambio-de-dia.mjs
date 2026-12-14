// Una pestaña abierta de un día para otro se recarga sola (5.0.41): regla pura del cambio de día.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cambioElDia } from '../src/lib/cambioDeDia.js';

test('mismo día: no cambia, aunque pasen horas', () => {
  assert.equal(cambioElDia(new Date(2026, 11, 10, 9, 0), new Date(2026, 11, 10, 23, 59)), false);
});
test('pasa la medianoche o varios días: cambia', () => {
  assert.equal(cambioElDia(new Date(2026, 11, 10, 23, 59), new Date(2026, 11, 11, 0, 1)), true);
  assert.equal(cambioElDia(new Date(2026, 11, 10, 9, 0), new Date(2026, 11, 14, 9, 0)), true);
});
