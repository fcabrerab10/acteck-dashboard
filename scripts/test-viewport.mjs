// Viewport de layout y zoom (2026-12-07 · iPhone Duo): el zoom de Safari al tocar un buscador encoge
// innerWidth/innerHeight; la app no debe decidir «celular o web» ni su modo con esas medidas.
//   node --test scripts/test-viewport.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewportLayout, escalaVisual, conZoom } from '../src/lib/viewport.js';
import { calcularAnchoMes } from '../src/modules/comercial/sellin/ajuste.js';

const win = ({ iw, ih, cw, ch, escala, sw = 955, sh = 672 }) => ({
  innerWidth: iw, innerHeight: ih,
  document: { documentElement: { clientWidth: cw, clientHeight: ch } },
  visualViewport: escala == null ? undefined : { scale: escala },
  screen: { width: sw, height: sh },
});

test('viewportLayout · sin zoom coincide con innerWidth/innerHeight', () => {
  assert.deepEqual(viewportLayout(win({ iw: 955, ih: 672, cw: 955, ch: 672 })), { w: 955, h: 672 });
});

test('viewportLayout · con zoom gana el viewport de layout (el visual se encogió)', () => {
  // Duo abierto con zoom 1.6 al tocar un buscador: innerWidth ≈ 597, el documento sigue midiendo 955.
  assert.deepEqual(viewportLayout(win({ iw: 597, ih: 420, cw: 955, ch: 672, escala: 1.6 })), { w: 955, h: 672 });
  assert.deepEqual(viewportLayout(null), { w: 0, h: 0 });
});

test('conZoom · sólo con escala distinta de 1', () => {
  assert.equal(conZoom(win({ iw: 955, ih: 672, cw: 955, ch: 672, escala: 1 })), false);
  assert.equal(conZoom(win({ iw: 597, ih: 420, cw: 955, ch: 672, escala: 1.6 })), true);
  assert.equal(conZoom(win({ iw: 955, ih: 672, cw: 955, ch: 672 })), false, 'sin visualViewport no hay zoom que medir');
  assert.equal(escalaVisual(null), 1);
});

test('shell · el Duo abierto con zoom sigue siendo web (antes pasaba a celular)', async () => {
  const { medirShellMovil } = await import('../src/lib/useBreakpoint.js');
  const conZoomPuesto = win({ iw: 597, ih: 420, cw: 955, ch: 672, escala: 1.6 });
  assert.equal(medirShellMovil(true, conZoomPuesto), false);
  // Cerrado (466 × 678) sigue siendo celular, con o sin zoom.
  assert.equal(medirShellMovil(true, win({ iw: 466, ih: 678, cw: 466, ch: 678, sw: 466, sh: 678 })), true);
  assert.equal(medirShellMovil(true, win({ iw: 300, ih: 436, cw: 466, ch: 678, escala: 1.55, sw: 466, sh: 678 })), true);
});

test('detalle por SKU · un año cabe en el Duo abierto, dos no', () => {
  const fijos = 118 + 68 + 54 + 62;
  const uno = calcularAnchoMes(784, 12, fijos);
  assert.ok(fijos + uno.desc + 12 * uno.anchoMes <= 784, 'doce meses caben en 784 px');
  const dos = calcularAnchoMes(784, 24, fijos);
  assert.ok(fijos + dos.desc + 24 * dos.anchoMes > 784, 'veinticuatro meses no caben: por eso abre con un año');
});
