// Motor del Sell out de Dicotech v5: sucursales, físico vs en línea, vendedores, clientes finales y desglose del SKU.
import test from 'node:test';
import assert from 'node:assert/strict';
import { metaSucursal, claveCliente, canalDeCliente, unirVendedores, mesDeReferencia, fisicoVsLinea, listaSucursales, rankingVendedores, rankingClientes, skuPorSucursal } from '../src/modules/comercial/sellout/dicotech.js';

const f = (anio, mes, sucursal, vendedor_nombre, cliente_nombre, importe, tx = 1, cantidad = 1) => ({ anio, mes, sucursal, vendedor_nombre, cliente_nombre, importe, tx, cantidad });
const DIM = [
  f(2026, 6, 'LEON2', 'Ricardo Antonio Alvarez Ojeda', 'Garduza Rodriguez Jorge Luis', 1000, 2),
  f(2026, 10, 'LEON2', 'Ricardo Antonio', 'Jorge Luis Garduza Rodriguez', 800, 1),
  f(2026, 11, 'LEON2', 'Ricardo Antonio', 'Jorge Luis Garduza Rodriguez', 400, 1),
  f(2026, 10, 'ZACATECAS', 'Claudia Guadalupe', 'Inocente', 100, 1),
  f(2026, 11, 'ZACATECAS', 'Claudia Guadalupe', 'Gilberto', 3000, 3),
  f(2026, 10, 'GDL', 'Mario', 'Ventas De Mostrador', 200, 4),
  f(2026, 11, 'AMAZON', 'Logistica amazon', 'Amazon', 600, 6),
  f(2026, 12, 'GDL', 'Mario', 'Ventas De Mostrador', null, 2, 5),
];

test('sucursales: llave sin importar mayúsculas, y físicas contra en línea', () => {
  assert.deepEqual(metaSucursal('dicoags2'), { key: 'DICOAGS2', label: 'Aguascalientes', tipo: 'fisica' });
  assert.equal(metaSucursal('santafe').label, 'Santa Fe');
  assert.equal(metaSucursal('Internet').tipo, 'linea');
  const r = fisicoVsLinea(DIM, 2026);
  assert.equal(r.fisico, 5500); assert.equal(r.linea, 600);
  assert.deepEqual(r.canales, [{ label: 'Amazon', monto: 600 }]);
});

test('el mismo cliente con las palabras en otro orden es uno solo; los canales no son clientes nuevos', () => {
  assert.equal(claveCliente('Garduza Rodriguez Jorge Luis'), claveCliente('Jorge Luis Garduza Rodríguez'));
  assert.equal(canalDeCliente('Ventas De Mostrador'), 'mostrador');
  assert.equal(canalDeCliente('Cyberpuerta'), 'en línea');
  assert.equal(canalDeCliente('Gilberto'), null);
});

test('vendedores: el nombre corto se une con su único nombre largo de la misma sucursal', () => {
  const v = unirVendedores(DIM);
  assert.equal(v.de('Ricardo Antonio Alvarez Ojeda').clave, v.de('Ricardo Antonio').clave);
  assert.equal(v.de('Ricardo Antonio Alvarez Ojeda').nombre, 'Ricardo Antonio');
  // Dos largos que empiezan igual en la misma sucursal: no se une ninguno.
  const dos = unirVendedores([f(2026, 5, 'GDL', 'Ana Lopez Ruiz', 'x', 1), f(2026, 5, 'GDL', 'Ana Lopez Soto', 'x', 1), f(2026, 9, 'GDL', 'Ana Lopez', 'x', 1)]);
  assert.notEqual(dos.de('Ana Lopez Ruiz').clave, dos.de('Ana Lopez').clave);
  // Mismo principio en otra sucursal: tampoco.
  const otra = unirVendedores([f(2026, 5, 'GDL', 'Adriana De Lira', 'x', 1), f(2026, 9, 'LEON2', 'Adriana', 'x', 1)]);
  assert.notEqual(otra.de('Adriana De Lira').clave, otra.de('Adriana').clave);
});

test('el mes de referencia es el último con importe (diciembre sólo trae piezas)', () => {
  assert.equal(mesDeReferencia(DIM, 2026, new Date(2026, 11, 17)), 11);
  // Si el último mes con importe es el mes en curso, se usa el anterior.
  assert.equal(mesDeReferencia(DIM, 2026, new Date(2026, 10, 20)), 10);
});

test('lista de sucursales: año, tira de meses, cambio contra el mes anterior e inventario en dinero', () => {
  const l = listaSucursales(DIM, 2026, 11, [{ sucursal: 'leon2', stock: 10, valor: 2500 }, { sucursal: 'santafe', stock: 4, valor: 900 }]);
  const leon = l.find((s) => s.key === 'LEON2');
  assert.equal(leon.anio, 2200); assert.equal(leon.mes, 400); assert.equal(leon.antes, 800); assert.equal(Math.round(leon.cambio), -50);
  assert.equal(leon.meses[5], 1000); assert.equal(leon.invValor, 2500); assert.equal(leon.vendedores, 1);
  assert.equal(Math.round(leon.ticket), 550);
  // Santa Fe no vendió pero tiene inventario: sale en la lista.
  assert.equal(l.find((s) => s.key === 'SANTAFE').invPz, 4);
  assert.equal(l[0].key, 'ZACATECAS');
});

test('ranking de vendedores del mes y del año, y quién dejó de vender', () => {
  const mes = rankingVendedores(DIM, { anio: 2026, mesRef: 11 });
  assert.equal(mes.filas[0].nombre, 'Claudia Guadalupe'); assert.equal(mes.filas[0].monto, 3000); assert.equal(Math.round(mes.filas[0].cambio), 2900);
  assert.equal(mes.activos, 3); assert.equal(mes.dejaron, 1); // Mario vendió en octubre y no en noviembre
  assert.equal(Math.round(mes.top3Pct), 100);
  const anio = rankingVendedores(DIM, { anio: 2026, mesRef: 11, modo: 'anio' });
  assert.equal(anio.filas.find((x) => x.nombre === 'Ricardo Antonio').monto, 2200); // junta el nombre largo y el corto
  const zac = rankingVendedores(DIM, { anio: 2026, mesRef: 11, sucursal: 'ZACATECAS' });
  assert.equal(zac.filas.length, 1);
});

test('clientes finales: nuevos, recurrentes, canal y sus últimos seis meses', () => {
  const r = rankingClientes(DIM, { anio: 2026, mesRef: 11 });
  assert.equal(r.filas[0].nombre, 'Gilberto'); assert.equal(r.filas[0].tipo, 'nuevo'); assert.equal(r.filas[0].ticket, 1000);
  const g = r.filas.find((x) => x.nombre.startsWith('Jorge'));
  assert.equal(g.tipo, 'recurrente'); assert.deepEqual(g.puntos, [true, false, false, false, true, true]);
  assert.equal(r.canal.monto, 600); assert.equal(r.nuevos.n, 1); assert.equal(r.recurrentes.monto, 400);
  assert.equal(rankingClientes([], { anio: 2026, mesRef: null }).filas.length, 0);
});

test('desglose del SKU: dónde se vende, a qué precio, cuánto tiene cada sucursal y dónde está parado', () => {
  const det = [
    { sucursal: 'ZACATECAS', cantidad: 70, importe: 30660, cliente_nombre: 'Gilberto', vendedor_nombre: 'Claudia Guadalupe' },
    { sucursal: 'GDL', cantidad: 13, importe: 5564, cliente_nombre: 'Ana', vendedor_nombre: 'Mario' },
    { sucursal: 'INTERNET', cantidad: 2, importe: 932, cliente_nombre: 'Luis', vendedor_nombre: 'Internet' },
  ];
  const inv = [{ sucursal: 'ZACATECAS', stock: 15, valor: 6480 }, { sucursal: 'GDL', stock: 20, valor: 8640 }, { sucursal: 'santafe', stock: 50, valor: 21600 }];
  const r = skuPorSucursal(det, inv, 91);
  assert.equal(r.filas[0].key, 'ZACATECAS'); assert.equal(Math.round(r.filas[0].pct), 82); assert.equal(r.filas[0].precio, 438);
  assert.equal(r.filas[0].dias, 20); // 15 pz ÷ (70 pz en 91 días)
  assert.equal(r.filas.find((x) => x.key === 'INTERNET').estado, 'agotado');
  assert.equal(r.parado.key, 'SANTAFE'); assert.equal(r.parado.valor, 21600);
  assert.equal(r.clientes, 3); assert.equal(r.vendedores, 3); assert.equal(r.topVendedores[0].nombre, 'Claudia Guadalupe');
  assert.equal(r.precioMin, 428); assert.equal(r.precioMax, 466);
});
