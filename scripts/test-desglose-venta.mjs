// De lo facturado a la venta neta (2026-12-22): motor puro del desglose y la cara de atrás de la tarjeta.
//   node --test scripts/test-desglose-venta.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const D = await vite.ssrLoadModule('/src/modules/comercial/sellin/desglose.js');
const { default: DesgloseVenta } = await vite.ssrLoadModule('/src/modules/comercial/sellin/DesgloseVenta.jsx');
const { Cifras } = await vite.ssrLoadModule('/src/components/kit/EstiloV5.jsx');
const { ThemeContext } = await vite.ssrLoadModule('/src/lib/themeContext.jsx');
const { getTheme } = await vite.ssrLoadModule('/src/lib/themeTokens.js');
const P = await vite.ssrLoadModule('/src/lib/permisos.js');
test.after(() => vite.close());

// Digitalife 2026 (cifras reales del ERP al 22-dic) partido en dos meses.
const rows = [
  { anio: 2026, mes: 11, fact_bruta: 20_000_000, devoluciones: -300_000, fact_neta: 19_700_000, rmas: -400_000, bonificaciones: -1_500_000, venta_neta: 17_800_000 },
  { anio: 2026, mes: 12, fact_bruta: 3_180_626, devoluciones: -91_534, fact_neta: 3_089_092, rmas: -80_488, bonificaciones: -371_341, venta_neta: 2_637_263 },
  { anio: 2025, mes: 12, fact_bruta: 9, devoluciones: 0, fact_neta: 9, rmas: 0, bonificaciones: 0, venta_neta: 9 },
];

test('suma por periodo y respeta las dos igualdades del director', () => {
  const a = D.sumarDesglose(rows, 2026, 1, 12);
  assert.equal(a.fact_bruta, 23_180_626); assert.equal(a.fact_neta, 22_789_092); assert.equal(a.venta_neta, 20_437_263);
  assert.equal(a.fact_bruta + a.devoluciones, a.fact_neta);                       // Fact Neta = Fact Bruta + Devoluciones
  assert.equal(a.fact_neta + a.rmas + a.bonificaciones, a.venta_neta);            // Venta Neta = Fact Neta + RMA's + Bonificaciones
  assert.equal(D.sumarDesglose(rows, 2026, 12, 12).fact_neta, 3_089_092);         // sólo el mes
  assert.equal(Math.round(D.pctVentaNeta(a)), 90);
  assert.equal(D.pctVentaNeta({ fact_neta: 0, venta_neta: 5 }), null);
});

test('renglones en orden de lectura, subtotales marcados y vacío sin movimiento', () => {
  const r = D.renglonesDesglose(D.sumarDesglose(rows, 2026, 1, 12));
  assert.deepEqual(r.map((x) => x.clave), ['fact_bruta', 'devoluciones', 'fact_neta', 'rmas', 'bonificaciones', 'venta_neta']);
  assert.deepEqual(r.filter((x) => x.fuerte).map((x) => x.k), ['Facturación', 'Venta neta']);
  assert.equal(r[1].v, -391_534);                                                  // los ajustes conservan su signo del ERP
  assert.equal(D.renglonesDesglose(D.sumarDesglose(rows, 2024, 1, 12)).length, 0);
  assert.equal(D.renglonesDesglose(null).length, 0);
  assert.equal(D.renglonesDesglose(rows[1], { corto: true })[3].k, 'NC');
  assert.equal(D.COLS_DESGLOSE.includes('costo'), false, 'la consulta del desglose nunca pide costos');
});

test('la cara de atrás lista el camino y la tarjeta avisa que se voltea', () => {
  const tema = { theme: getTheme('oscuro') || getTheme(), setThemeKey() {} };
  const a = D.sumarDesglose(rows, 2026, 1, 12);
  const html = renderToString(React.createElement(ThemeContext.Provider, { value: tema },
    React.createElement(Cifras, { cifras: [{ eti: 'Venta neta · 2026', v: '$20.437M', voltea: true, onClick() {}, aria: 'Toca para volver', extra: React.createElement(DesgloseVenta, { a, omitir: ['venta_neta'] }) }] })));
  for (const t of ['Fact. bruta', 'Devoluciones', 'Facturación', 'Notas de crédito', 'Bonificaciones']) assert.ok(html.includes(t), t);
  assert.ok(html.includes('−$'), 'los ajustes salen en negativo');
  assert.ok(html.includes('data-voltea') && html.includes('⇄') && html.includes('role="button"') && html.includes('tabindex="0"'));
  assert.equal((html.match(/<dt/g) || []).length, 5, 'la venta neta no se repite: ya es la cifra grande');
});

test('sólo la casa ve el desglose', () => {
  assert.equal(P.esInterno({ es_super_admin: true }), true);
  assert.equal(P.esInterno({ tipo: 'interno' }), true);
  assert.equal(P.esInterno({}), true);
  assert.equal(P.esInterno({ tipo: 'externo' }), false);
  assert.equal(P.esInterno(null), false);
});
