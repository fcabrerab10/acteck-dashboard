// Submayoreo · motor puro (lista, página del distribuidor, rebate).
import test from 'node:test';
import assert from 'node:assert/strict';
import { armarLista, armarPagina, totales, porEjecutivo, rebateTrimestre, yoyDe } from '../src/modules/comercial/submayoreo/calculo.js';

const D = [{ id: 'a', nombre: 'A', ejecutivo: 'Monica', rebate: [1, 1.25, 1.5] }, { id: 'b', nombre: 'B', ejecutivo: 'Monica' }, { id: 'c', nombre: 'C', ejecutivo: 'Karen' }, { id: 'd', nombre: 'D', ejecutivo: 'Karen' }];
const f = (distribuidor_id, idcliente, anio, mes, sku, piezas, importe) => ({ distribuidor_id, idcliente, anio, mes, sku, piezas, importe, ultima: `${anio}-${String(mes).padStart(2, '0')}-10` });
const filas = [
  f('a', 183, 2026, 1, 'AC-100001', 10, 1000), f('a', 417, 2026, 1, 'AC-100001', 5, 600), f('a', 183, 2026, 12, 'AC-100002', 2, 400),
  f('a', 183, 2025, 3, 'AC-100003', 4, 800), f('a', 183, 2026, 2, 'AC-100004', 1, 100),
  f('b', 183, 2026, 5, 'AC-100009', 1, 50), f('c', 183, 2026, 5, 'AC-100009', 1, 70), f('d', 183, 2026, 6, 'AC-100009', 2, 90),
];
const cuotas = Array.from({ length: 12 }, (_, i) => ({ distribuidor_id: 'a', anio: 2026, mes: i + 1, cuota: 100 }));
const roadmap = [{ sku: 'AC-100001', categoria: 'Monitores', marca: 'Acteck', descripcion: 'Monitor' }, { sku: 'AC-100002', categoria: 'Sillas', marca: 'Acteck' }, { sku: 'AC-100009', categoria: 'Audio', marca: 'Acteck' }];
const mayoristas = [{ idcliente: 183, nombre: 'CT' }, { idcliente: 417, nombre: 'CVA' }];

test('lista: compra del año, cuota, mayoristas y SKUs', () => {
  const l = armarLista({ distribuidores: D, filas, cuotas, roadmap, anio: 2026, mes: 12, hoy: new Date('2026-12-17T12:00:00') });
  const a = l.find((r) => r.id === 'a');
  assert.equal(a.ytd, 2100); assert.equal(a.mesV, 400); assert.equal(a.cuotaYtd, 1200); assert.equal(Math.round(a.pctCuota), 175);
  assert.equal(a.mayoristas, 2); assert.equal(a.skus, 3); assert.equal(a.dias, 7);
  const t = totales(l, 12); assert.equal(t.ytd, 2310); assert.equal(t.activos, 1); assert.equal(t.enCuota, 1);
  assert.equal(porEjecutivo(l, 12)[0].nombre, 'Monica');
});

test('página: porcentajes por mayorista, oportunidades y lo que dejó de comprar', () => {
  const p = armarPagina({ id: 'a', filas, cuotas, roadmap, mayoristas, distribuidores: D, anio: 2026, mes: 12 });
  assert.equal(p.total, 2100);
  assert.equal(p.mayoristas[0].nombre, 'CT'); assert.equal(Math.round(p.mayoristas[0].pct), 71);
  assert.equal(Math.round(p.categorias.reduce((s, c) => s + c.pct, 0)), 100);
  assert.deepEqual(p.oportunidades.map((o) => o.sku), ['AC-100009']); assert.equal(p.oportunidades[0].compradores, 3);
  const s1 = p.skus.find((r) => r.sku === 'AC-100001'); assert.equal(s1.dejo, true); assert.equal(s1.mayLista.length, 2); assert.equal(s1.precio, 1600 / 15);
  assert.equal(p.skus.find((r) => r.sku === 'AC-100002').dejo, false);
  const soloCva = armarPagina({ id: 'a', filas, cuotas, roadmap, mayoristas, distribuidores: D, anio: 2026, mes: 12, mayorista: 417 });
  assert.deepEqual(soloCva.skus.map((r) => r.sku), ['AC-100001']); assert.equal(soloCva.skus[0].anioImp, 600);
});

test('rebate por tramos y comparación contra un año casi vacío', () => {
  const r = rebateTrimestre({ ventas: [0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 100, 160], cuotas: Array(12).fill(100), mes: 12, tramos: [1, 1.25, 1.5] });
  assert.equal(r.q, 4); assert.equal(Math.round(r.pct), 120); assert.equal(r.tasa, 1.25); assert.equal(r.monto, 4.5);
  assert.equal(yoyDe(1000, 10), null); assert.equal(yoyDe(1000, 500), 100);
});
