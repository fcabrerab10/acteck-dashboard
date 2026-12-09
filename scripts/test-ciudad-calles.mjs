// Pruebas de src/modules/ciudad/pintado/calles.js con el grafo real de la zona Acteck.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { armarGrafo, paseo, camino, nodoCercano, trazo, enTrazo, movil } from '../src/modules/ciudad/pintado/calles.js';
const datos = JSON.parse(readFileSync(new URL('../public/ciudad/mapas/acteck-calles.json', import.meta.url)));
const g = armarGrafo(datos), gp = armarGrafo(datos, { peatonal: true });
assert.ok(g.n.length > 300 && g.ady.some((a) => a.length > 2), 'grafo con cruces');
// paseo: no da vuelta en U salvo callejón y es determinista
const r1 = paseo(g, 7, { pasos: 80 }), r2 = paseo(g, 7, { pasos: 80 });
assert.deepEqual(r1, r2);
for (let k = 2; k < r1.length; k++) if (r1[k][0] === r1[k - 2][0]) assert.equal(g.ady[r1[k - 1][0]].filter((e) => e.a !== r1[k - 2][0]).length, 0, 'U sólo en callejón');
// cada paso del paseo es una arista real del grafo (respeta sentido)
for (let k = 1; k < r1.length; k++) assert.ok(g.ady[r1[k - 1][0]].some((e) => e.a === r1[k][0]), 'arista real');
// camino más corto entre dos nodos conectados
const a = nodoCercano(g, 2100, 2050), b = r1[r1.length - 1][0];
const cm = camino(g, a, b); assert.ok(cm.length >= 2 && cm[0][0] === a && cm[cm.length - 1][0] === b);
// trazo desplazado al carril derecho: misma cantidad de puntos y largo positivo; enTrazo dentro de límites
const tr = trazo(g, r1); assert.equal(tr.p.length, r1.length); assert.ok(tr.largo > 100);
const q = enTrazo(tr, tr.largo / 2); assert.ok(Number.isFinite(q.x) && Number.isFinite(q.ang));
assert.equal(enTrazo(tr, -5).f, 0); assert.equal(enTrazo(tr, tr.largo * 2).f, 1);
const m = movil(tr, 3, 40); assert.ok(m && m.op >= 0 && m.op <= 1);
assert.equal(movil(null, 1, 40), null);
// derecha: yendo hacia la derecha de la pantalla (x creciente, sin y), el carril queda abajo (y mayor)
const gl = armarGrafo({ n: [[0, 0], [100, 0]], v: [[4, 0, [0, 1]]] }); const tl = trazo(gl, [[0, 4], [1, 4]]);
assert.ok(tl.p[0][1] > 0, 'se maneja por la derecha');
if (process.argv[2]) { // vista previa: trazos de carros (c), camiones (k) y gente (p)
  const sal = { c: [], p: [] };
  for (let i = 0; i < 24; i++) sal.c.push(trazo(g, paseo(g, 100 + i, { pasos: 50 }))?.p);
  for (let i = 0; i < 30; i++) sal.p.push(trazo(gp, paseo(gp, 500 + i, { pasos: 25 }), { banqueta: true, lado: i % 2 ? 1 : -1 })?.p);
  writeFileSync(process.argv[2], JSON.stringify(sal));
}
console.log('calles: ok');
{ // camión del andén a la autopista: hay salida alcanzable en el sentido correcto
  const { alcanzables } = await import('../src/modules/ciudad/pintado/calles.js');
  const ini = nodoCercano(g, 2120, 2075), fin = alcanzables(g, ini, (i) => !g.ady[i].length && g.ady.some((a) => a.some((e) => e.a === i && e.c === 0)));
  assert.ok(fin.length >= 1, 'salida por autopista'); assert.ok(camino(g, ini, fin[0]).length > 2);
  console.log('salidas autopista:', fin.length);
}
