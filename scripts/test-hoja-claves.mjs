// node --test scripts/test-hoja-claves.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mesesDelConcepto, clavesCubiertas } from '../src/modules/comercial/pagosv3/hojaClaves.js';

const h = (cliente, tipo, concepto, periodo, n = 1, extra = {}) => ({ cliente, tipo, concepto, periodo, estado: 'pagado', clave_calculo: `hoja:${cliente}:2026:${n}`, detalle: { anio: 2026, kind: 'hoja_control' }, ...extra });
const P = (clave) => ({ clave });

test('meses de un concepto', () => {
  assert.deepEqual(mesesDelConcepto('Stand Sucursal Chapalita Mayo - Junio 2026', 2026), [{ anio: 2026, mes: 5 }, { anio: 2026, mes: 6 }]);
  assert.deepEqual(mesesDelConcepto('Rebate Q1 Ene - Mar 26', 2026).map((x) => x.mes), [1, 2, 3]);
  assert.deepEqual(mesesDelConcepto('Promociones Nov 25 - Mar 26', 2026).map((x) => `${x.anio}-${x.mes}`), ['2025-11', '2025-12', '2026-1', '2026-2', '2026-3']);
  assert.deepEqual(mesesDelConcepto('Rebate Diciembre', 2026, 1), [{ anio: 2025, mes: 12 }]);
  assert.deepEqual(mesesDelConcepto('Regalos Dic 2025', 2026, 2), [{ anio: 2025, mes: 12 }]);
});

test('el motor no vuelve a proponer lo que la hoja ya trae pagado', () => {
  const pagos = [
    h('dicotech', 'rebate', 'Rebate Enero', '2026-02', 1), h('digitalife', 'rebate', 'Rebate Q1 Ene - Mar 26', '2026-04', 2),
    h('digitalife', 'marketing', 'Stand Sucursal Chapalita Mayo - Junio 2026', '2026-07', 3), h('digitalife', 'marketing', 'Plan Mkt Mayo 2026', '2026-06', 4),
    h('pcel', 'rebate', 'Rebate Q2 Abr - Jun 26', '2026-08', 5, { estado: 'cancelado' }),
    { cliente: 'dicotech', tipo: 'rebate', concepto: 'Rebate Marzo 2026 · Dicotech', periodo: '2026-03', estado: 'pagado', clave_calculo: 'rebate:dicotech:2026-03' },
  ];
  const props = ['rebate:dicotech:2026-01', 'rebate:dicotech:2026-02', 'rebate:digitalife:2026-Q1', 'rebate:digitalife:2026-Q2', 'rebate:pcel:2026-Q2',
    'fijo:digitalife:2026-05:stand-sucursal-chapalita', 'fijo:digitalife:2026-06:stand-sucursal-chapalita', 'fijo:digitalife:2026-09:stand-sucursal-chapalita',
    'marketing:digitalife:2026-05', 'marketing:digitalife:2026-06', 'spiff:dicotech:2026-01', 'rebate:digitalife:2026-01'].map(P);
  assert.deepEqual([...clavesCubiertas(props, pagos)].sort(), ['fijo:digitalife:2026-05:stand-sucursal-chapalita', 'fijo:digitalife:2026-06:stand-sucursal-chapalita',
    'marketing:digitalife:2026-05', 'rebate:dicotech:2026-01', 'rebate:digitalife:2026-Q1'].sort());
});
