// Pruebas de src/modules/ciudad/pintado/oficina.js con el JSON real de la oficina (Etapa 11).
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { AREAS_OFICINA, areasTocables, tagArea, sentarPersonas, dentro, centroDe, areasVisibles } from '../src/modules/ciudad/pintado/oficina.js';
import { tarjetaDe } from '../src/modules/ciudad/modelo.js';
const datos = JSON.parse(readFileSync(new URL('../public/ciudad/mapas/oficina.json', import.meta.url)));
const areas = areasTocables(datos);
// todas las secciones del mapa tienen su área en el render, con polígono y etiqueta dentro de la imagen
for (const id of Object.keys(AREAS_OFICINA)) assert.ok(areas.some((a) => a.id === id), `falta el área ${id}`);
for (const a of areas) {
  assert.ok(a.poligono.every(([x, y]) => x >= 0 && y >= 0 && x <= datos.ancho && y <= datos.alto), `${a.id} fuera de la imagen`);
  assert.ok(dentro(centroDe(a.poligono), a.poligono), `${a.id}: su centro cae dentro`);
}
// las áreas tocables no se enciman (el centro de cada una sólo cae en la suya)
for (const a of areas) assert.equal(areas.filter((b) => dentro(centroDe(a.poligono), b.poligono)).length, 1, `${a.id} se encima`);
// cada tag abre su sección y tarjetaDe no truena con modelo vacío ni con datos
for (const a of areas) { const tg = tagArea(a); assert.ok(tg.pagina && tg.titulo); const tj = tarjetaDe(tg, {}); assert.ok(tj && Array.isArray(tj.numeros)); }
assert.equal(tagArea({ id: 'noExiste' }), null);
// permisos: sólo las secciones que el perfil puede abrir
assert.deepEqual(areasVisibles(areas, (p) => p === 'sellIn').map((a) => a.id), ['sellIn']);
// personas: cada quien en un escritorio distinto; reunión → sala de juntas; más personas que puestos no truena
const P = [{ id: 1, nombre: 'Ana', rol: 'direccion' }, { id: 2, nombre: 'Beto', rol: 'finanzas' }, { id: 3, nombre: 'Caro', rol: 'comercial', presencia: { estado: 'reunion' } }, { id: 4, nombre: 'Dani', rol: 'comercial', presencia: { estado: 'viaje' } }];
const s = sentarPersonas(P, datos);
assert.equal(s.length, 4);
assert.equal(s.find((x) => x.persona.id === 1).area, 'direccionGeneral');
assert.ok(['cobranzaGlobal', 'pagos'].includes(s.find((x) => x.persona.id === 2).area));
const sala = areas.find((a) => a.id === 'salaJuntas');
assert.ok(dentro([s.find((x) => x.persona.id === 3).x, s.find((x) => x.persona.id === 3).y], sala.poligono), 'en reunión → sala de juntas');
const muchos = sentarPersonas(Array.from({ length: 200 }, (_, i) => ({ id: i, nombre: `P${i}`, rol: 'comercial' })), datos);
assert.equal(new Set(muchos.map((x) => `${x.x},${x.y}`)).size, muchos.length, 'sin dos en el mismo escritorio');
assert.deepEqual(sentarPersonas(null, datos), []); assert.deepEqual(sentarPersonas(P, null).length, 0);
console.log('oficina: ok ·', areas.length, 'áreas ·', datos.puestos.length, 'puestos');
{ // CEDIS por dentro: sus seis zonas existen, no se enciman y abren su sección
  const { AREAS_CEDIS, almacenistas } = await import('../src/modules/ciudad/pintado/oficina.js');
  const dc = JSON.parse(readFileSync(new URL('../public/ciudad/mapas/cedis.json', import.meta.url)));
  const ac = areasTocables(dc, AREAS_CEDIS);
  for (const id of Object.keys(AREAS_CEDIS)) assert.ok(ac.some((a) => a.id === id), `CEDIS: falta ${id}`);
  for (const a of ac) assert.equal(ac.filter((b) => dentro(centroDe(a.poligono), b.poligono)).length, 1, `CEDIS: ${a.id} se encima`);
  for (const a of ac) { const tg = tagArea(a, AREAS_CEDIS); assert.ok(tg.pagina); assert.ok(Array.isArray(tarjetaDe(tg, {}).numeros)); }
  assert.equal(tagArea(ac.find((a) => a.id === 'andenes'), AREAS_CEDIS).area, 'tracking');
  assert.ok(almacenistas(dc).length >= 6 && almacenistas(null).length === 0);
  console.log('cedis: ok ·', ac.length, 'zonas');
}
{ // Agentes de la Oficina (2026-12-28): una sola lista, un escritorio por agente y nunca el de una persona
  const { AGENTES, ESTADOS, agentesValidos, conteoEstados, actividadDe, colocarAgentes, haceCuanto } = await import('../src/modules/ciudad/oficina/agentes.js');
  assert.equal(agentesValidos(AGENTES).length, AGENTES.length, 'todo agente publicado está completo y en un área real');
  assert.equal(AGENTES.length, 6);
  const { existsSync } = await import('node:fs');
  for (const a of AGENTES) { for (const f of [a.muneco, `${a.muneco}-cara`]) assert.ok(existsSync(new URL(`../public/ciudad/agentes/${f}.webp`, import.meta.url)), `falta el muñeco ${f}`); assert.equal(a.estado, 'porProgramar', 'nadie dice que trabaja sin trabajar'); }
  assert.deepEqual(colocarAgentes(AGENTES, datos).map((c) => [c.x, c.y]).sort(), AGENTES.map((a) => a.lugar).sort(), 'cada muñeco en su lugar');
  assert.deepEqual(agentesValidos([{ id: 9, nombre: 'X', seccion: { pagina: 'submayoreo' } }]), [], 'sin área y sin lugar no se puede dibujar');
  const ag = (id, area, estado, extra = {}) => ({ id, nombre: `A${id}`, area, estado, ...extra });
  assert.deepEqual(agentesValidos([ag(1, 'noExiste', 'trabajando'), null, { id: 2 }]), []);
  assert.deepEqual(agentesValidos(null), []);
  const orden = agentesValidos([ag(1, 'sellIn', 'terminado'), ag(2, 'sellIn', 'trabajando'), ag(3, 'sellIn', 'esperando'), ag(4, 'sellIn', 'rarísimo')]);
  assert.deepEqual(orden.map((a) => a.id), [3, 2, 1, 4], 'lo que espera a Fernando va primero; estado desconocido = en pausa');
  const n = conteoEstados(orden); assert.equal(n.pausado, 1); assert.equal(Object.values(n).reduce((a, b) => a + b, 0), 4); assert.equal(Object.keys(n).length, Object.keys(ESTADOS).length);
  const gente = sentarPersonas(P, datos);
  const muchosA = Object.keys(AREAS_OFICINA).flatMap((area, i) => Array.from({ length: 6 }, (_, k) => ag(i * 10 + k, area, 'trabajando')));
  const c = colocarAgentes(muchosA, datos, gente);
  assert.equal(c.length, muchosA.length, 'todos caben aunque no haya escritorio');
  assert.equal(new Set([...c, ...gente].map((x) => `${x.x},${x.y}`)).size, c.length + gente.length, 'nadie encima de nadie');
  assert.deepEqual(colocarAgentes(muchosA, null, gente), []);
  const act = actividadDe([ag(1, 'sellIn', 'trabajando', { actividad: [{ cuando: '2026-01-01T10:00:00Z', texto: 'a' }, { cuando: 'x', texto: 'mala' }, { cuando: '2026-01-02T10:00:00Z', texto: 'b' }] })]);
  assert.deepEqual(act.map((x) => x.texto), ['b', 'a']);
  assert.equal(haceCuanto(0, 5 * 60000), 'hace 5 min'); assert.equal(haceCuanto(0, 90 * 60000), 'hace 1 h'); assert.equal(haceCuanto(null), '—'); assert.equal(haceCuanto(0, 86400000), 'hace 1 día');
  console.log('agentes: ok ·', AGENTES.length, 'publicados');
}
