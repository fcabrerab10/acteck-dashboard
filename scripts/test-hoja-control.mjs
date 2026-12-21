// Hoja de control de pagos (lector por encabezados + resumen) y búsqueda de varios SKUs a la vez.
import test from 'node:test';
import assert from 'node:assert/strict';
import { leerHojaControl, resumenHoja, eventosPlanos, anioDeHoja, formatoColumna, etiquetaColumna } from '../src/modules/comercial/pagosv3/hojaControl.js';
import { interpretarBusqueda, coincideSku, skusNoEncontrados, posicionEnLista, indiceSku } from '../src/lib/buscarSku.js';

const _ = null;
const hoja = [
  [],
  ['NOMBRE KAM / KAE', 'FERNANDO'], ['EMPRESA', 'CLIENTE X'],
  [_, _, _, _, _, _, _, _, _, _, _, _, 'CONDICIONES VENDOR'],
  ['MES', 'CUOTAS', 'FACTURACIÓN NETA DEL PERIODO', 'TOTAL A DESCONTAR DE FACTURACIÓN NETA', 'TOTAL BASE PARA CÁLCULO DE FONDOS', '%', _, 'FONDO DE MKT (%)', 'FONDO DE MKT($)', _, _, _, 'LÍMITE INFERIOR (ALCANCE)', 'LÍMITE SUPERIOR (ALCANCE)', 'FONDO DE MKT'],
  ['ENERO', 100, 150, 10, 140, 1.4, _, 0.015, 2.1, _, _, _, 1.2, 'EN ADELANTE', 0.015],
  ['FEBRERO', 100, 50, _, 50, 0.5, _, 0, 0, _, _, _, 1, 1.1999, 0.01],
  ['TOTAL', 200, 200, 10, 190, 0.95, _, _, 2.1],
  ['TOTAL EJERCICIO 2026', 200, 200, _, 190, 1, _, _, 2.1],
  [],
  ['FONDO DE GENERACION SELL OUT', _, _, _, _, _, _, 'FONDO DE MARKETING'],
  ['MES', 'SALDO A INICIO DE MES', 'FONDO SELL OUT ($)', 'APOYO (REVKO A CLIENTE)', 'SALDO FINAL', _, _, 'MES', 'SALDO A INICIO DE MES', 'FONDO MKT ($)', 'APOYO (REVKO A CLIENTE)', 'SALDO FINAL'],
  ['REBATE Q1', 0, 30, 30, 0, _, _, 'ENERO', -100, 2.1, 0, -90],            // la hoja no cierra (−100 + 2.1 ≠ −90): manda la hoja
  ['REBATE Q2', 0, 0, 0, 0, _, _, 'FEBRERO', -90, 0, 20, -110],
  [],
  ['FONDO DE GENERACION SELL OUT', _, _, _, _, _, _, 'ADMINISTRACION FONDO MKT'],
  ['NOMBRE DEL EVENTO', 'COSTO TOTAL', 'NUMERO DE PAGOS', 'FECHA DE PAGO', 'FOLIO', _, _, 'NOMBRE DEL EVENTO', 'COSTO TOTAL', 'NUMERO DE PAGOS', 'FECHA DE PAGO', 'FOLIO'],
  ['REBATE Q1', 30, 1, new Date(Date.UTC(2026, 3, 26)), 13339, _, _, 'PLAN MKT FEB', 20, 1, 'mayo - jun 26', '13429 - 13512'],
  ['REBATE Q2', 0, 1, _, _, _, _, _, _, _, _, _],
  ['*UTILICE EL ESPACIO'],
];

test('lee la hoja por sus encabezados: año, condiciones, fondos y eventos', () => {
  const d = leerHojaControl(hoja);
  assert.equal(d.empresa, 'CLIENTE X');
  assert.deepEqual(d.meses.filas.map((f) => f.tipo), ['mes', 'mes', 'q', 'anio']);
  assert.equal(d.meses.cols.length, 8);                     // sin las columnas de condiciones
  assert.equal(d.condiciones.length, 1); assert.equal(d.condiciones[0].filas.length, 2);
  assert.deepEqual(d.fondos.map((f) => f.titulo), ['FONDO DE GENERACION SELL OUT', 'FONDO DE MARKETING']);
  assert.equal(d.eventos.length, 2);
  assert.equal(d.eventos[0].filas.length, 1);               // el rebate en $0 y sin folio no es un evento pagado
  assert.equal(d.eventos[0].filas[0][3], '2026-04');        // «Apr-26» es mes y año
});

test('el resumen respeta los saldos de la hoja aunque no cierren', () => {
  const r = resumenHoja(leerHojaControl(hoja));
  assert.equal(r.cuota, 200); assert.equal(r.facturado, 200); assert.equal(r.alcance, 1);
  assert.equal(r.fondos[1].saldo, -110); assert.equal(r.saldo, -110);
  assert.equal(r.dado, 50); assert.equal(r.eventos, 2); assert.equal(r.pagadoEventos, 50);
  const ev = eventosPlanos(leerHojaControl(hoja));
  assert.equal(ev[1].folio, '13429 - 13512'); assert.equal(ev[0].folio, '13339');
});

test('formato y etiquetas de las columnas', () => {
  assert.equal(anioDeHoja('HOJA CONTROL 2026 '), 2026); assert.equal(anioDeHoja('Hoja 2'), null);
  assert.equal(formatoColumna('FONDO DE MKT (%)'), 'pct'); assert.equal(formatoColumna('FONDO DE MKT($)'), 'dinero');
  assert.equal(formatoColumna('%'), 'pct'); assert.equal(formatoColumna('FOLIO'), 'texto'); assert.equal(formatoColumna('LÍMITE INFERIOR (ALCANCE)'), 'pct');
  assert.equal(etiquetaColumna('FACT. NETA DEL PERIODO'), 'Facturación neta'); assert.equal(etiquetaColumna('APOYO (REVKO A CLIENTE)'), 'Se le dio');
});

test('varios SKUs en el buscador: salen todos; lo demás se sigue cumpliendo completo', () => {
  const filas = [
    { sku: 'AC-935777', descripcion: 'Gabinete Performance', marca: 'Acteck', categoria: 'Gabinetes' },
    { sku: 'BR-932691', descripcion: 'Teclado Dominate', marca: 'Balam Rush', categoria: 'Teclados' },
    { sku: 'AC-939409', descripcion: 'Monitor 19.5', marca: 'Acteck', categoria: 'Monitores' },
  ].map((r) => ({ ...r, indice: indiceSku(r) }));
  const i = interpretarBusqueda('BR-932691 AC935777 AC-999999');
  assert.deepEqual(filas.filter((r) => coincideSku(r, i, r.indice)).map((r) => r.sku), ['AC-935777', 'BR-932691']);
  assert.deepEqual(skusNoEncontrados(filas, i).map((c) => c.label), ['SKU AC-999999']);
  assert.ok(posicionEnLista(filas[1], i) < posicionEnLista(filas[0], i));      // como se pegaron
  const j = interpretarBusqueda('AC-935777 BR-932691 acteck');
  assert.deepEqual(filas.filter((r) => coincideSku(r, j, r.indice)).map((r) => r.sku), ['AC-935777']);   // la marca sigue filtrando
  assert.equal(filas.filter((r) => coincideSku(r, interpretarBusqueda('monitor'), r.indice)).length, 1);
});
