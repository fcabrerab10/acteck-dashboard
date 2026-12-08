// Acteck PCs · cotizaciones con DECME: números (IVA y margen), lectura del Sheet, deducción por componente.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  numerosCot, etapaCot, vigenciaCot, leerCaracteristicas, importesDeCelda, parsearHojaCotizaciones, planImportacion,
  observaciones, deducirComponentes, movimientos, estimar, textoCliente, armarCotizaciones, fraseCotizaciones,
} from '../src/modules/comercial/pcs/cotizaciones.js';

const cerca = (a, b, t = 0.01) => assert.ok(Math.abs(a - b) <= t, `${a} ≈ ${b}`);

test('DECME cotiza con IVA: se le quita, el margen se saca del precio de DECME sin IVA y arranca en 0', () => {
  const sin = numerosCot({ precio_decme_iva: 17899, equipos: 2 });
  cerca(sin.costo, 15430.17); cerca(sin.precio, 15430.17); assert.equal(sin.margen, 0); cerca(sin.utilidad, 0);
  const con = numerosCot({ precio_decme_iva: 17899, margen_pct: 10, equipos: 2 });
  cerca(con.precio, 16973.19); cerca(con.utilidadTotal, 1543.02 * 2, 0.05);
  const lic = numerosCot({ precio_decme_iva: 20199, licencia_iva: 1899 });
  cerca(lic.costoLicencia, 1637.07); cerca(lic.costo, (20199 + 1899) / 1.16);
  assert.equal(numerosCot({}).precio, null);
});

test('etapas y vigencia', () => {
  assert.equal(etapaCot({}), 'solicitada');
  assert.equal(etapaCot({ precio_decme_iva: 100 }), 'cotizada');
  assert.equal(etapaCot({ precio_decme_iva: 100, estado: 'enviada' }), 'enviada');
  assert.equal(etapaCot({ oc: 'OC 1' }), 'ganada');
  assert.equal(etapaCot({ precio_decme_iva: 100, estado: 'perdida' }), 'perdida');
  assert.equal(vigenciaCot({ fecha: '2026-11-04', precio_decme_iva: 1 }, '2026-12-07').vencida, true);
  assert.equal(vigenciaCot({ fecha: '2026-12-01', precio_decme_iva: 1 }, '2026-12-07').texto, 'Vigente · 24 d');
  assert.equal(vigenciaCot({ fecha: '2026-11-06' }, '2026-12-07').texto, 'Sin precio · 31 d');
});

test('características de un texto libre', () => {
  assert.deepEqual(leerCaracteristicas('Computadora Escritorio ACTECK AMD Ryzen 5 3400G 16GB DDR4 3200Mhz SSD 500GB Sata A520 WIFI W11 Home Rex Pro Black'),
    { procesador: 'Ryzen 5 3400G', memoria: '16 GB DDR4', almacenamiento: 'SSD 500 GB', tarjeta: 'A520', licencia: 'Home', gabinete: 'Rex Pro' });
  const g = leerCaracteristicas('Intel Core i7 14700 32GB DDR4 SSD 2TB H610 RTX A1000 8GB Tank Core Pro');
  assert.equal(g.procesador, 'Core i7-14700'); assert.equal(g.memoria, '32 GB DDR4'); assert.equal(g.almacenamiento, 'SSD 2 TB'); assert.equal(g.grafica, 'RTX A1000 8 GB');
});

test('celda de precio: el segundo importe es la licencia', () => {
  assert.deepEqual(importesDeCelda('$20199\n$1899'), [20199, 1899]);
  assert.deepEqual(importesDeCelda('39899+1999'), [39899, 1999]);
  assert.deepEqual(importesDeCelda(5499), [5499, null]);
  assert.deepEqual(importesDeCelda(''), [null, null]);
});

const HOJA = [
  ['Folio', 'Producto', 'Precio cotización', 'Fecha de cotización', 'Días de vigencia', 'Vencimiento', 'Días restantes', 'Estatus', 'Orden de compra', 'Estatus de la cotización', 'Estado de fabricación', 'Guía', 'Notas', 'Vendedor'],
  ['003', 'AC-817584 CPU INTEL N100 16GB 240 W11H', 4999, 46336, 30, null, null, null, 'OC-1', 'Cerrada', 'Enviado', 'G1', '5 piezas', 'Ana'],
  ['009', 'Intel Core i7 14700 32GB DDR4 SSD 2TB H610 RTX A1000 8GB', '$36999\n$1899', '25/11/2026', 30, null, null, null, null, null, null, null, '98 equipos', 'Ana'],
  ['012', 'Core i5 12400 32GB SSD 500GB W11 Home', null, 46359, null, null, null, null, null, null, null, null, '41 piezas', null],
  [null, null, null],
];

test('lectura de la hoja «Cotizaciones» y plan de importación', () => {
  const r = parsearHojaCotizaciones(HOJA);
  assert.equal(r.length, 3);
  assert.equal(r[0].sku_modelo, 'AC-817584'); assert.equal(r[0].equipos, 5); assert.equal(r[0].fecha, '2026-11-10'); assert.equal(r[0].cerrada, true);
  assert.deepEqual([r[1].precio_decme_iva, r[1].licencia_iva, r[1].fecha, r[1].equipos], [36999, 1899, '2026-11-25', 98]);
  assert.equal(r[2].precio_decme_iva, null);
  const p1 = planImportacion(r, []);
  assert.deepEqual(p1.altas.map((a) => a.estado), ['ganada', 'solicitada', 'solicitada']);
  assert.ok(p1.altas.every((a) => a.margen_pct === 0));
  // Segunda subida: llega el precio de la 012 y nada pisa cliente ni margen.
  const guardadas = p1.altas.map((a, i) => ({ ...a, id: `c${i}`, cliente: 'CVA', margen_pct: 12 }));
  const r2 = parsearHojaCotizaciones(HOJA.map((f, i) => (i === 3 ? [f[0], f[1], 10499, ...f.slice(3)] : f)));
  const p2 = planImportacion(r2, guardadas);
  assert.equal(p2.altas.length, 0);
  assert.deepEqual(p2.cambios, [{ id: 'c2', cambios: { precio_decme_iva: 10499 } }]);
  assert.deepEqual(p2.precios, [{ cotizacion_id: 'c2', precio_iva: 10499, licencia_iva: null }]);
});

const car = (procesador, licencia, extra = {}) => ({ procesador, memoria: '16 GB DDR4', almacenamiento: 'SSD 500 GB', tarjeta: 'A520', licencia, ...extra });
const LISTAS = [
  { sku: 'A', fecha: '2026-11-05', costo: 6999 / 1.16, car: car('Ryzen 3 3200G', 'Home') },
  { sku: 'B', fecha: '2026-11-05', costo: 7499 / 1.16, car: car('Ryzen 3 3200G', 'Pro') },
  { sku: 'C', fecha: '2026-11-05', costo: 7399 / 1.16, car: car('Ryzen 5 3400G', 'Home') },
  { sku: 'D', fecha: '2026-11-05', costo: 7899 / 1.16, car: car('Ryzen 5 3400G', 'Pro') },
];

test('lo que vale cada componente se deduce de pares que cambian en una característica', () => {
  const obs = observaciones([], LISTAS);
  const d = deducirComponentes(obs);
  const win = d.find((x) => x.tipo === 'Windows');
  cerca(win.delta, 500 / 1.16); assert.equal(win.n, 2); assert.equal(win.confianza, 'alta'); assert.equal(`${win.de} → ${win.a}`, 'Home → Pro');
  const proc = d.find((x) => x.tipo === 'Procesador');
  cerca(proc.delta, 400 / 1.16); assert.equal(`${proc.de} → ${proc.a}`, 'Ryzen 3 3200G → Ryzen 5 3400G');
  assert.equal(d.length, 2, 'los pares que cambian en dos cosas ya conocidas no se listan');
  // Estimado: Ryzen 5 con gráfica no se conoce; una igual a la lista sí.
  assert.equal(estimar(car('Ryzen 5 3400G', 'Pro'), obs, d).confianza, 'alta');
  assert.equal(estimar({ procesador: 'Ryzen 5' }, obs, d), null);
});

test('alzas y bajas: misma configuración en otra fecha y cambios de precio de una cotización', () => {
  const cots = [{ id: 'x', folio: '020', fecha: '2026-12-10', precio_decme_iva: 7199, car: car('Ryzen 3 3200G', 'Home') }];
  const obs = observaciones(cots, LISTAS);
  const m = movimientos(obs, [{ cotizacion_id: 'y', fecha: '2026-11-10', precio_iva: 11600 }, { cotizacion_id: 'y', fecha: '2026-12-01', precio_iva: 10440, etiqueta: 'Folio 030' }]);
  assert.equal(m.length, 2);
  cerca(m[0].delta, 200 / 1.16); assert.equal(m[0].origen, 'A → Folio 020');
  cerca(m[1].delta, -1000); cerca(m[1].pct, -0.1, 0.001); assert.equal(m[1].que, 'Folio 030');
});

test('texto para el cliente: precio sin IVA, nunca costo ni margen', () => {
  const t = textoCliente({ folio: '009', descripcion: 'Core i7 32GB', equipos: 98, precio_decme_iva: 11600, margen_pct: 20, fecha: '2026-12-01' }, '2026-12-07');
  assert.ok(t.includes('Precio por equipo: $12,000 + IVA'), t);
  assert.ok(t.includes('Total: $1,176,000 + IVA'));
  assert.ok(!/margen|costo|10,000|11,600/i.test(t), t);
  assert.equal(textoCliente({ descripcion: 'x' }, '2026-12-07'), '');
});

test('armado completo para la pantalla', () => {
  const datos = {
    modelos: [{ sku: 'A', procesador: 'Ryzen 3 3200G', memoria: '16 GB DDR4', almacenamiento: 'SSD 500 GB', tarjeta: 'A520', licencia: 'Windows Home' }, { sku: 'B', procesador: 'Ryzen 3 3200G', memoria: '16 GB DDR4', almacenamiento: 'SSD 500 GB', tarjeta: 'A520', licencia: 'Windows Pro' }],
    costos: [{ sku_modelo: 'A', vigente_desde: '2026-11-05', costo: 6033.62 }, { sku_modelo: 'B', vigente_desde: '2026-11-05', costo: 6464.66 }],
    cotizaciones: [
      { id: '1', folio: '003', fecha: '2026-11-10', sku_modelo: 'A', caracteristicas: { memoria: '16 GB' }, precio_decme_iva: 6999, oc: 'OC-1', equipos: 10, estado: 'ganada' },
      { id: '2', folio: '013', fecha: '2026-12-04', sku_modelo: 'B', caracteristicas: {}, equipos: 45, estado: 'solicitada' },
      { id: '3', folio: '009', fecha: '2026-11-25', caracteristicas: { procesador: 'Core i7-14700', memoria: '32 GB DDR4', almacenamiento: 'SSD 2 TB' }, precio_decme_iva: 36999, licencia_iva: 1899, equipos: 98, estado: 'cotizada', margen_pct: 0 },
    ],
    cotPrecios: [],
  };
  const a = armarCotizaciones(datos, '2026-12-07');
  assert.equal(a.cots[0].car.memoria, '16 GB DDR4', 'lo leído del texto no pisa el dato más completo del modelo');
  assert.equal(a.cots[1].etapa, 'solicitada'); cerca(a.cots[1].estimado.costo, 6464.66);
  assert.equal(a.resumen.abiertas, 2); assert.equal(a.resumen.sinPrecio, 1); assert.equal(a.resumen.sinMargen, 1); assert.equal(a.resumen.equipos, 98);
  assert.equal(fraseCotizaciones(a.resumen), '2 cotizaciones abiertas · 1 sin precio de DECME · 1 con precio y sin margen.');
  assert.equal(a.obs.length, 3, 'la cotización igual al modelo de lista no se duplica');
});
