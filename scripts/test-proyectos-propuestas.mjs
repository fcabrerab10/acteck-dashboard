// Proyectos v5: las propuestas cuentan como ventas por cerrar y el S&OP considera lo que falta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { propuestasComoProyectos, calcular, faltantesPorSku, conFaltantesDeProyectos, esPropuesta } from '../src/modules/comercial/proyectos/calculo.js';

const hoy = new Date(2026, 11, 14);
const propuestas = [
  { id: 'a', folio: 'PRP-2701-001', cliente_key: 'pcel', estado: 'borrador', anio: 2027, mes: 1, proyecto_mes: '2027-01', lineas: [{ sku: 'AC-1', piezas: 100, precio: 10 }, { sku: 'AC-2', piezas: 0, precio: 5 }] },
  { id: 'b', folio: 'PRP-2612-006', cliente_key: 'digitalife', estado: 'cerrada', anio: 2026, mes: 12, proyecto_mes: '2026-12', lineas: [{ sku: 'AC-1', piezas: 50, precio: 10 }] },
  { id: 'c', cliente_key: 'digitalife', estado: 'borrador', anio: 2026, mes: 9, proyecto_mes: '2026-09', lineas: [{ sku: 'AC-1', piezas: 999, precio: 10 }] },
];

test('propuestas: borrador y enviada cuentan como probable, cerrada ya no pide inventario, las viejas no entran', () => {
  const { proyectos, lineas } = propuestasComoProyectos(propuestas, hoy);
  assert.equal(proyectos.length, 2);
  assert.equal(proyectos.find((p) => p.propuestaId === 'a').probabilidad, 'probable');
  assert.equal(proyectos.find((p) => p.propuestaId === 'b').probabilidad, 'entregado');
  assert.ok(proyectos.every(esPropuesta));
  assert.equal(lineas.length, 2); // la línea de 0 piezas no entra
  // Sin «Mandar a Proyectos» no aparece.
  assert.equal(propuestasComoProyectos([{ ...propuestas[0], proyecto_mes: null }], hoy).proyectos.length, 0);
});

test('si no alcanza el inventario, el faltante sale y el sugerido del S&OP lo considera', () => {
  const d = propuestasComoProyectos(propuestas, hoy);
  const res = calcular({ ...d, inventario: [{ sku: 'AC-1', disponible: 30 }], transito: [], hoy });
  assert.equal(res.resumen.monto, 1000);
  const f = faltantesPorSku(res);
  assert.equal(f.get('AC-1').falta, 70);
  const filas = conFaltantesDeProyectos([
    { sku: 'AC-1', sugerido: 20, piezasPorContenedor: 50, contenedoresSugeridos: 1 },
    { sku: 'AC-9', sugerido: 5 },
  ], f);
  assert.equal(filas[0].sugerido, 70);
  assert.equal(filas[0].sugeridoMotor, 20);
  assert.equal(filas[0].contenedoresSugeridos, 2);
  assert.equal(filas[1].sugerido, 5);
  // Si el motor ya pide más, no cambia, sólo se anota.
  const g = conFaltantesDeProyectos([{ sku: 'AC-1', sugerido: 200 }], f);
  assert.equal(g[0].sugerido, 200);
  assert.equal(g[0].faltaProyecto.falta, 70);
});
