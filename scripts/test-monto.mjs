// Cifra completa donde cabe, abreviada donde no (src/components/kit/Monto.jsx · 2026-12-07).
// Fernando: «en los recuadros donde sí queda el número completo, deja el número completo, solamente sin centavos;
// en los cuadros pequeños sí pon el número con los formatos que habíamos acordado».
//   node --test scripts/test-monto.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

globalThis.navigator ??= { userAgent: 'node', language: 'es-MX' };

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
test.after(async () => { await vite.close(); setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });

const { default: Monto, CabeCtx, MontoAuto, CajaMonto } = await vite.ssrLoadModule('/src/components/kit/Monto.jsx');
const { default: KpiCard } = await vite.ssrLoadModule('/src/components/kit/KpiCard.jsx');
const { default: Hero } = await vite.ssrLoadModule('/src/components/kit/Hero.jsx');
const { ThemeProvider } = await vite.ssrLoadModule('/src/lib/themeContext.jsx');
const { money, moneyCompact } = await vite.ssrLoadModule('/src/lib/format.js');

const h = React.createElement;
const html = (el) => renderToStaticMarkup(h(ThemeProvider, null, el));
const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');

test('fuera de una tarjeta que mida (y en el servidor) va el formato abreviado acordado', () => {
  const s = html(h(Monto, { v: 5902459 }));
  assert.match(s, />\$5\.902M</);
  assert.match(s, /data-largo="\$5,902,459"/, 'lleva el número completo listo para cuando quepa');
  assert.match(s, /data-corto="\$5\.902M"/);
});

test('cuando la tarjeta dice que cabe, va completo y sin centavos', () => {
  const s = html(h(CabeCtx.Provider, { value: true }, h(Monto, { v: 5902459.87 })));
  assert.match(s, />\$5,902,460</);
  assert.doesNotMatch(s, /\.\d\d</, 'nunca centavos');
  assert.equal(money(1234567.89), '$1,234,568');
});

test('sin dato pinta «—» y con `signo` antepone + o −', () => {
  assert.equal(html(h(Monto, { v: null })), '—');
  assert.equal(html(h(Monto, { v: undefined })), '—');
  assert.match(html(h(CabeCtx.Provider, { value: true }, h(Monto, { v: 2770811, signo: true }))), />\+\$2,770,811</);
  assert.match(html(h(CabeCtx.Provider, { value: true }, h(Monto, { v: -2770811, signo: true }))), />−\$2,770,811</);
  assert.match(html(h(Monto, { v: -2770811, signo: true })), />−\$2\.771M</);
  assert.match(html(h(Monto, { v: 0 })), />\$0</);
});

test('KpiCard y Hero aceptan `monto` y siguen aceptando `big` / `v` ya armados', () => {
  const k = html(h(KpiCard, { eyebrow: 'Venta', monto: 493088063, bigSmall: 'vs $522.3M' }));
  assert.match(k, /data-largo="\$493,088,063"/);
  assert.match(k, new RegExp(`>${moneyCompact(493088063).replace(/[.$]/g, '\\$&')}<`));
  assert.match(html(h(KpiCard, { eyebrow: 'Piezas', big: '709,653' })), />709,653</);
  assert.match(html(h(KpiCard, { eyebrow: 'Sin dato', monto: undefined })), />—</, 'monto sin dato no deja la tarjeta vacía');
  const hero = html(h(Hero, { eyebrow: 'Inicio', titulo: 'Va bien', stats: [{ k: 'Sell in', monto: 5902459 }, { k: 'Margen', v: '17.1%' }] }));
  assert.match(hero, /data-largo="\$5,902,459"/);
  assert.match(hero, />17\.1%</);
});

test('las piezas de apoyo se pueden montar en el servidor', () => {
  assert.match(html(h(CajaMonto, { style: { padding: 4 } }, h(Monto, { v: 820000 }))), />\$820K</);
  assert.match(html(h('div', null, h(MontoAuto, { v: 86400 }))), />\$86\.4K</);
});

test('dos niveles: el dato chico sólo sale completo si TODO cabe (cabe = 2)', () => {
  const par = (cabe) => html(h(CabeCtx.Provider, { value: cabe }, h('div', null, h(Monto, { v: 5902459 }), ' de ', h(Monto, { v: 7211368, chico: true }))));
  assert.match(par(2), />\$5,902,459<.*>\$7,211,368</);
  assert.match(par(1), />\$5,902,459<.*>\$7\.211M</, 'principal completa, dato chico abreviado');
  assert.match(par(0), />\$5\.902M<.*>\$7\.211M</);
  assert.match(par(1), /data-nivel="2"/);
});

test('el celular también mide: KpiM, HeroM y BarraCuotaM reparten la respuesta', async () => {
  for (const f of ['KpiM', 'HeroM', 'BarraCuotaM']) assert.match(leer(`src/movil/piezas/${f}.jsx`), /kit\/Monto/, `${f} mide`);
  const { default: KpiM, KpiGrid } = await vite.ssrLoadModule('/src/movil/piezas/KpiM.jsx');
  const { default: HeroM } = await vite.ssrLoadModule('/src/movil/piezas/HeroM.jsx');
  const q = (n, venta, cuota) => h(KpiM, { key: n, eyebrow: `Q${n}`, big: h(Monto, { v: venta }), sub: h(React.Fragment, null, 'de ', h(Monto, { v: cuota, chico: true })) });
  const s = html(h(KpiGrid, { juntas: true }, q(1, 5901970, 7211368), q(2, 4786891, 5803000)));
  assert.match(s, /data-largo="\$5,901,970"/); assert.match(s, />\$5\.902M</, 'en el servidor, abreviado');
  assert.match(s, /data-nivel="2"[^>]*>\$7\.211M</);
  // El renglón chico de la tarjeta nunca lleva puntos suspensivos: baja de renglón antes que cortar una cifra.
  assert.doesNotMatch(s, /text-overflow:ellipsis[^"]*">de </);
  const hero = html(h(HeroM, { frase: h(React.Fragment, null, h(Monto, { v: 10000 }), ' comprometidos'), stats: [{ k: 'Saldo', v: h(Monto, { v: 17411096 }), sub: h(React.Fragment, null, 'línea ', h(Monto, { v: 25000000, chico: true })) }] }));
  assert.match(hero, /data-largo="\$17,411,096"/); assert.match(hero, /data-largo="\$25,000,000"/);
});

test('Fila del celular: un renglón con dinero baja de renglón; una descripción sigue en un renglón con «…»', async () => {
  const { Fila } = await vite.ssrLoadModule('/src/movil/piezas/ListaAgrupada.jsx');
  const conDinero = html(h(Fila, { titulo: 'CVA', sub: 'Dic $247K · -26% vs 2025 · YTD $14.425M' }));
  assert.match(conDinero, /overflow-wrap:break-word[^>]*>Dic \$247K/);
  const descripcion = html(h(Fila, { titulo: 'AC-939409', sub: 'Monitor plano 19.5 pulgadas' }));
  assert.match(descripcion, /text-overflow:ellipsis[^>]*>Monitor plano/);
  const jsx = html(h(Fila, { titulo: 'CVA', subEnvuelve: true, sub: h('span', null, 'ticket $301K') }));
  assert.match(jsx, /overflow-wrap:break-word[^>]*><span>ticket/);
});

test('las tarjetas principales de la web pasan el número, no el texto abreviado', () => {
  for (const [ruta, minimo] of [
    ['src/modules/general/Inicio.jsx', 5], ['src/modules/comercial/SellInCliente.jsx', 4], ['src/modules/comercial/SellOutGlobal.jsx', 2],
    ['src/modules/comercial/AnalisisClientesGlobal.jsx', 2], ['src/modules/comercial/HomeClienteV3.jsx', 3],
  ]) {
    const n = (leer(ruta).match(/\bmonto[=:]|<MontoAuto v=/g) || []).length; // v5: las franjas de cifras usan <MontoAuto>
    assert.ok(n >= minimo, `${ruta}: ${n} cifras con monto (mínimo ${minimo})`);
  }
  // Página del cliente v5: sus cifras viven en SieteCifras (drill y página) y pasan por <Monto>.
  assert.ok((leer('src/modules/comercial/analisis/SieteCifras.jsx').match(/<Monto v=/g) || []).length >= 5);
  for (const f of ['SellInClienteV2', 'SellInPcel', 'SellInDicotech', 'SellOutClienteV2', 'SellOutPcel', 'SellOutDicotech']) {
    assert.match(leer(`src/modules/comercial/${f}.jsx`), /<Monto v=\{/, `${f} usa Monto en su hero y sus tarjetas`);
  }
});
