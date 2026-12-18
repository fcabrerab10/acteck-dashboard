// Cabina (5.0.0) · motor puro de la franja de negocio + SSR de la vista (web y celular), sin red.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { armarCabina, cuotasDe, enCaminoDe, tonoCuota } from '../src/modules/general/cabina/calculo.js';

globalThis.window ??= globalThis;
globalThis.navigator ??= { userAgent: 'node', language: 'es-MX', onLine: true };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, clear() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};

const hoy = new Date(2026, 11, 8);
const base = {
  medidas: [
    { anio: 2026, mes: 11, fact_bruta: 75.4e6, fact_neta: 75e6, venta_neta: 67e6, devoluciones: -0.4e6, bonificaciones: -7.4e6, contribucion: 17.2e6, utilidad_comercial: 9.7e6 },
    { anio: 2026, mes: 12, fact_bruta: 8e6, fact_neta: 6.8e6, venta_neta: 6.5e6, devoluciones: -0.8e6, bonificaciones: -0.3e6, contribucion: 1.25e6, utilidad_comercial: 0.95e6 },
  ],
  cuotaAnual: 720e6,
  sellout: [{ anio: 2026, mes: 11, importe: 60e6 }, { anio: 2026, mes: 11, importe: 6e6 }, { anio: 2026, mes: 12, importe: 1.6e6 }, { anio: 2026, mes: 12, importe: null }],
  inventario: { inv_actual: 169.5e6, inv_actual_piezas: 777991, dias_inv: 127.3, compra_usd_pendiente: 100, costo_compra_tc17: 1700 },
  transito: [{ sku: 'A', embarques_detalle: [{ po: 'P1', eta: '2026-12-27', cantidad: 100 }, { po: 'P2', eta: '2027-02-10', cantidad: 50 }, { po: 'P9', eta: '2026-12-20', cantidad: 10 }] }],
  precios: [{ po: 'P1', codigo: 'A', unit_price: 10 }, { po: 'P2', codigo: 'A', unit_price: 20 }],
  hoy,
};

test('cuotasDe: la cuota anual manda; sin ella, la suma mensual', () => {
  assert.deepEqual(cuotasDe({ cuotaAnual: 720, anio: 2026, mes: 3 }), { mes: 60, ytd: 180 });
  const q = cuotasDe({ cuotasMes: [{ anio: 2026, mes: 1, cuota_min: 10 }, { anio: 2026, mes: 2, cuota_min: 20 }], anio: 2026, mes: 2 });
  assert.deepEqual(q, { mes: 20, ytd: 30 });
  assert.deepEqual(cuotasDe({ anio: 2026, mes: 2 }), { mes: null, ytd: null });
});

test('enCaminoDe: monto por embarque, lo que llega este mes y lo que no tiene precio', () => {
  const r = enCaminoDe({ transito: base.transito, precios: base.precios, tc: 17, anio: 2026, mes: 12 });
  assert.equal(r.total, (100 * 10 + 50 * 20) * 17);
  assert.equal(r.esteMes, 100 * 10 * 17);
  assert.equal(r.sinPrecio, 1);
  assert.equal(r.proximo, '2026-12-27');
});

test('armarCabina: ocho cifras; el % de cuota es Fact Neta ÷ Cuota Venta y el sell out enseña el último mes cerrado', () => {
  const c = armarCabina(base);
  assert.equal(c.facturacion.mes.monto, 6.8e6);
  assert.equal(Math.round(c.facturacion.mes.pct * 1000), Math.round((6.8e6 / 60e6) * 1000));   // Fact Neta ÷ Cuota Venta (regla del CRM)
  assert.equal(c.facturacion.anio.monto, 81.8e6);
  assert.equal(c.facturacion.anio.cuota, 720e6);
  assert.equal(c.porFacturar.monto, null, 'sin órdenes de surtido del ERP no hay cifra (nunca el apartado)');
  assert.equal(armarCabina({ ...base, surtido: { monto: 1.2e6, ordenes: 14 } }).porFacturar.monto, 1.2e6);
  assert.equal(c.devoluciones.mes.monto, 0.8e6); assert.equal(c.devoluciones.mes.pct, 0.1);
  assert.equal(c.devoluciones.anio.monto, 1.2e6);
  assert.equal(c.bonificaciones.mes.monto, 0.3e6); assert.equal(c.bonificaciones.anio.monto, 7.7e6);
  assert.equal(c.inventario.dias, 127);
  assert.equal(c.sellOut.mes.etiqueta, 'nov'); assert.equal(c.sellOut.mes.monto, 66e6);
  assert.deepEqual(c.sellOut.mes.enCurso, { monto: 1.6e6, etiqueta: 'dic' });
  assert.equal(c.sellOut.anio.monto, 67.6e6);
  assert.equal(Math.round(c.margen.pct * 1000), Math.round((1.25 / 6.8) * 1000));
  assert.equal(c.margen.previo.etiqueta, 'nov');
  assert.equal(c.enCamino.esteMes, 100 * 10 * 17);
});

test('armarCabina sin datos: nulos, nunca ceros inventados', () => {
  const c = armarCabina({ hoy });
  assert.equal(c.facturacion.mes.monto, null); assert.equal(c.facturacion.mes.pct, null);
  assert.equal(c.sellOut.mes.monto, null); assert.equal(c.margen.pct, null);
  assert.equal(c.porFacturar.monto, null); assert.equal(c.devoluciones.mes.monto, null); assert.equal(c.enCamino.total, null); assert.equal(c.inventario.monto, null);
  assert.equal(tonoCuota(null), 'gris'); assert.equal(tonoCuota(1.02), 'verde'); assert.equal(tonoCuota(0.5), 'rojo');
});

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
test.after(async () => { await vite.close(); setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });
const { ThemeProvider } = await vite.ssrLoadModule('/src/lib/themeContext.jsx');
const { FranjaCabinaVista } = await vite.ssrLoadModule('/src/modules/general/cabina/FranjaCabina.jsx');
const pintar = (props) => renderToString(React.createElement(ThemeProvider, null, React.createElement(FranjaCabinaVista, props))).replace(/<!-- -->/g, '');

test('FranjaCabinaVista: las ocho tarjetas, la marca de voltear y las dos caras', () => {
  const cabina = armarCabina(base);
  const mes = pintar({ cabina });
  for (const t of ['Facturación · dic', 'Por facturar · en surtido', 'En camino', 'Inventario actual', 'Sell out · nov', 'Devoluciones · dic', 'Bonificaciones · dic', 'Margen · dic']) assert.ok(mes.includes(t), t);
  assert.equal((mes.match(/data-voltea="anio"/g) || []).length, 4, 'las cuatro de período avisan que se voltean');
  assert.ok(mes.includes('falta conectar las órdenes de surtido'));
  assert.ok(mes.includes('de la cuota de')); assert.ok(mes.includes('dic lleva')); assert.ok(mes.includes('llega en dic'));
  const anio = pintar({ cabina, caras: { facturacion: true, sellOut: true, devoluciones: true } });
  assert.ok(anio.includes('Facturación · 2026 a hoy')); assert.ok(anio.includes('Sell out · 2026 a hoy'));
  assert.equal((anio.match(/data-voltea="mes"/g) || []).length, 3); assert.ok(anio.includes('Devoluciones · 2026 a hoy'));
  assert.ok(!/1px solid/.test(mes), 'estilo v5: sin líneas');
  assert.equal(pintar({ cabina: null }), '');
});
