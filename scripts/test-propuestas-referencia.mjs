import test from 'node:test';
import assert from 'node:assert/strict';
import { diasObjetivo, ritmoDe, referenciaDe, diasCon, tonoDias } from '../src/modules/comercial/propuestas/referencia.js';

const o = { mesesKeys: ['2026-10', '2026-09', '2026-08'], mesActualKey: '2026-11', fraccionMes: 1 };
const r = { invCliente: 40, selloutMes: { '2026-08': 60, '2026-09': 90, '2026-10': 120, '2026-11': 150 } };

test('objetivo: 60 días, Digitalife 90', () => { assert.equal(diasObjetivo('pcel'), 60); assert.equal(diasObjetivo('digitalife'), 90); });
test('ritmo pesa lo reciente e incluye el mes en curso', () => {
  assert.equal(ritmoDe(r, o), (120 * 3 + 90 * 2 + 60 + 150 * 3) / 9);
  assert.equal(ritmoDe(r, { ...o, fraccionMes: 0.2 }), (120 * 3 + 90 * 2 + 60) / 6);       // mes apenas empezado: no cuenta
  assert.equal(ritmoDe(r, { ...o, fraccionMes: 0.5 }), (120 * 3 + 90 * 2 + 60 + 300 * 3) / 9); // medio mes → se lleva a mes completo
});
test('faltan para el objetivo, en múltiplos de 5, con su porqué', () => {
  const x = referenciaDe(r, { ...o, objetivo: 60 });   // ritmo 116.67 → 233.3 para 60 d − 40 = 193.3 → 195
  assert.equal(x.faltan, 195); assert.equal(x.dias, 10);
  assert.match(x.porQue, /Vende 117\/mes · tiene 40 \(10 d\) · le faltan 195 para 60 d/);
  assert.equal(referenciaDe({ ...r, invCliente: 500 }, { ...o, objetivo: 60 }).faltan, 0);
  assert.equal(referenciaDe({ invCliente: 3, selloutMes: {} }, o).dias, null);
});
test('días con la propuesta y tono', () => {
  assert.equal(diasCon(r, 195, o), 60);
  assert.equal(tonoDias(10, 60), 'red'); assert.equal(tonoDias(45, 60), 'orange'); assert.equal(tonoDias(60, 60), 'gray'); assert.equal(tonoDias(50, 90), 'orange');
});

import { celdaMes } from '../src/modules/comercial/propuestas/referencia.js';
test('celda de mes: sin inventario, resurtido y sin foto', () => {
  assert.equal(celdaMes(6, { ini: 8, max: 8 }, 48).sin, true);
  const res = celdaMes(6, { ini: 0, max: 143 }, 19); assert.equal(res.res, true); assert.equal(res.sin, false); assert.equal(res.pct, 100);
  const ok = celdaMes(53, { ini: 51, max: 51 }, 48); assert.equal(ok.sin, false); assert.equal(ok.res, false);
  assert.equal(celdaMes(10, undefined, 20).hay, false);
});
