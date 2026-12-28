// Submayoreo · motor puro (lista, página del distribuidor, rebate).
import test from 'node:test';
import assert from 'node:assert/strict';
import { armarLista, armarPagina, totales, porEjecutivo, rebateTrimestre, yoyDe, rangoPeriodo, columnasQueCaben } from '../src/modules/comercial/submayoreo/calculo.js';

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

test('página por trimestre: las cifras, los mayoristas y el detalle quedan en ese Q; cada SKU trae los 12 meses del año', () => {
  assert.deepEqual(rangoPeriodo(12, null), { q: null, desde: 1, hasta: 12, vacio: false });
  assert.deepEqual(rangoPeriodo(11, 4), { q: 4, desde: 10, hasta: 11, vacio: false }); // el Q en curso llega al corte
  assert.equal(rangoPeriodo(5, 3).vacio, true);                                         // un Q que todavía no empieza
  const base = { id: 'a', filas, cuotas, roadmap, mayoristas, distribuidores: D, anio: 2026 };
  const anio = armarPagina({ ...base, mes: 12 });
  // Meses de calendario por SKU (enero a diciembre), además de la ventana corrida.
  const s1 = anio.skus.find((r) => r.sku === 'AC-100001');
  assert.equal(s1.cal[0], 1600); assert.equal(s1.calPz[0], 15); assert.equal(s1.cal.slice(1).every((v) => v === 0), true);
  assert.equal(anio.skus.find((r) => r.sku === 'AC-100002').cal[11], 400);
  assert.equal(anio.periodo.q, null); assert.equal(anio.mesRef, 12);

  const q1 = armarPagina({ ...base, mes: 12, trimestre: 1 });
  assert.equal(q1.ytd, 1700); assert.equal(q1.total, 1700); assert.equal(q1.cuotaYtd, 300); assert.equal(Math.round(q1.pctCuota), 567);
  assert.equal(q1.ytdAnt, 800);                       // mismo Q del año anterior
  assert.equal(q1.mesRef, 3); assert.equal(q1.mesV, 0); assert.equal(q1.mesAnt, 100);
  assert.equal(q1.rebate.q, 1); assert.equal(q1.rebate.venta, 1700);
  assert.deepEqual(q1.mayoristas.map((m) => [m.nombre, m.importe]), [['CT', 1100], ['CVA', 600]]);
  assert.equal(q1.skusAnio, 2);                       // AC-100001 y AC-100004; el de diciembre no es del Q
  assert.equal(q1.skus.find((r) => r.sku === 'AC-100002').anioImp, 0);
  assert.equal(q1.skus.find((r) => r.sku === 'AC-100001').mayLista.length, 2);

  const q4 = armarPagina({ ...base, mes: 12, trimestre: 4 });
  assert.equal(q4.ytd, 400); assert.equal(q4.rebate.q, 4); assert.equal(q4.mesRef, 12); assert.equal(q4.mesV, 400);
  assert.deepEqual(q4.mayoristas.map((m) => m.nombre), ['CT']);
  assert.equal(q4.skus.find((r) => r.sku === 'AC-100001').anioImp, 0);
  assert.equal(q4.skus.find((r) => r.sku === 'AC-100001').dejo, true); // «dejó de comprar» no depende del Q
  // Al corte de noviembre, Q4 sólo abarca octubre y noviembre.
  const q4nov = armarPagina({ ...base, mes: 11, trimestre: 4 });
  assert.equal(q4nov.ytd, 0); assert.equal(q4nov.cuotaYtd, 200); assert.equal(q4nov.mesRef, 11);
});

test('las columnas de la tabla entran por prioridad mientras quepan', () => {
  const cols = [{ k: 'sku', pri: 0, w: 100 }, { k: 'desc', pri: 9, w: 150 }, { k: 'm1', pri: 2, w: 50 }, { k: 'm2', pri: 1, w: 50 }, { k: 'tot', pri: 0, w: 70 }];
  assert.deepEqual(columnasQueCaben(cols, 500).map((c) => c.k), ['sku', 'desc', 'm1', 'm2', 'tot']);
  assert.deepEqual(columnasQueCaben(cols, 300).map((c) => c.k), ['sku', 'm1', 'm2', 'tot']);
  assert.deepEqual(columnasQueCaben(cols, 240).map((c) => c.k), ['sku', 'm2', 'tot']);
  assert.deepEqual(columnasQueCaben(cols, 0).map((c) => c.k), ['sku', 'desc', 'm1', 'm2', 'tot']);
});

test('rebate por tramos y comparación contra un año casi vacío', () => {
  const r = rebateTrimestre({ ventas: [0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 100, 160], cuotas: Array(12).fill(100), mes: 12, tramos: [1, 1.25, 1.5] });
  assert.equal(r.q, 4); assert.equal(Math.round(r.pct), 120); assert.equal(r.tasa, 1.25); assert.equal(r.monto, 4.5);
  assert.equal(yoyDe(1000, 10), null); assert.equal(yoyDe(1000, 500), 100);
});

// ── Seguimiento: lo que se escribe «como se habla» se vuelve pendientes y juntas de la Agenda ──
import { interpretarSeguimiento, armarSeguimiento, renglones, fechaJunta, claveDist, claveKam } from '../src/modules/comercial/submayoreo/seguimientoCalc.js';
import { nombreClienteAgenda } from '../src/modules/agenda5/base/etiquetas.js';

const DS = [{ id: '1', nombre: 'GECTECH', ejecutivo: 'Fernando Cabrera' }, { id: '2', nombre: 'ALMACENES SANTACLARA JB', ejecutivo: 'Monica Gomez' }, { id: '3', nombre: 'CONSORCIO COMERCIAL ADUSE', ejecutivo: 'Ramiro Romo' }, { id: '4', nombre: 'COMERCIALIZADORA TENKO', ejecutivo: 'Monica Gomez' }];
const HOY = new Date('2026-12-17T12:00:00');

test('seguimiento: cada renglón se asigna a su distribuidor y a su ejecutivo', () => {
  const a = interpretarSeguimiento('Monica: revisar cuota de Santaclara el viernes', { distribuidores: DS, hoy: HOY });
  assert.equal(a.titulo, 'Revisar cuota de Santaclara'); assert.equal(a.junta, false); assert.equal(a.fecha, '2026-12-18');
  assert.deepEqual(a.clientes, ['sub:ALMACENES SANTACLARA JB', 'kam:Monica Gomez']);
  const b = interpretarSeguimiento('Junta de seguimiento con Ramiro el martes 10am', { distribuidores: DS, hoy: HOY });
  assert.equal(b.junta, true); assert.equal(b.cliente_key, 'kam:Ramiro Romo'); assert.equal(b.fecha, '2026-12-22'); assert.equal(new Date(fechaJunta(b)).getHours(), 10);
  const c = interpretarSeguimiento('la siguiente semana junta de seguimiento con Aduse', { distribuidores: DS, hoy: HOY });
  assert.equal(c.junta, true); assert.equal(c.fecha, '2026-12-21'); assert.equal(c.ejecutivo, 'Ramiro Romo');
  // Sin fecha, una junta queda como pendiente; en la página de un distribuidor todo queda con él.
  assert.equal(interpretarSeguimiento('Junta con Monica', { distribuidores: DS, hoy: HOY }).junta, false);
  assert.equal(interpretarSeguimiento('pedir forecast', { distribuidores: DS, fijo: DS[0], hoy: HOY }).cliente_key, 'sub:GECTECH');
  assert.equal(renglones('uno\n\n dos \n').length, 2);
  assert.equal(nombreClienteAgenda('sub:GECTECH'), 'GECTECH'); assert.equal(nombreClienteAgenda('kam:Monica Gomez'), 'Monica Gomez'); assert.equal(nombreClienteAgenda('pcel'), 'PCEL');
});

test('seguimiento: agrupado por ejecutivo y por distribuidor', () => {
  const items = [
    { id: 'i1', tipo: 'tarea', estado: 'abierta', cliente_key: claveDist(DS[1]), clientes: [claveKam('Monica Gomez')], cuando: '2026-12-10', titulo: 'a' },
    { id: 'i2', tipo: 'tarea', estado: 'abierta', cliente_key: claveKam('Ramiro Romo'), fecha_limite: '2026-12-20', titulo: 'b' },
    { id: 'i3', tipo: 'punto', estado: 'hecha', reunion_id: 'r1', cliente_key: claveKam('Monica Gomez'), titulo: 'c' },
    { id: 'i4', tipo: 'punto', estado: 'abierta', reunion_id: 'r1', cliente_key: claveDist(DS[3]), titulo: 'd' },
    { id: 'i5', tipo: 'tarea', estado: 'abierta', cliente_key: 'pcel', titulo: 'no es de submayoreo' },
  ];
  const reuniones = [{ id: 'r1', tipo: 'reunion', estado: 'programada', cliente_key: claveKam('Monica Gomez'), fecha: '2026-12-22T16:00:00Z', titulo: 'Junta Monica' }, { id: 'r2', tipo: 'reunion', cliente_key: 'pcel', fecha: '2026-12-22T16:00:00Z' }];
  const s = armarSeguimiento({ items, reuniones, distribuidores: DS, hoyIso: '2026-12-17' });
  assert.equal(s.abiertos, 3); assert.equal(s.vencidos, 1);
  const m = s.ejecutivos[0]; assert.equal(m.nombre, 'Monica Gomez'); assert.equal(m.abiertos.length, 2); assert.equal(m.distribuidores, 2);
  assert.equal(m.proxima.id, 'r1'); assert.equal(m.juntas[0].total, 2); assert.equal(m.juntas[0].hechos, 1);
  assert.equal(s.porDistribuidor.get('2').abiertos.length, 1); assert.equal(s.porDistribuidor.get('4').abiertos.length, 1); assert.equal(s.porDistribuidor.has('1'), false);
  assert.equal(s.ejecutivos.length, 3);
});

// ── Render de Seguimiento (pantalla completa y bloque del distribuidor) con datos sembrados, sin red ──
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createServer } from 'vite';

test('seguimiento: la pantalla y el bloque del distribuidor se pintan con lo que hay en la Agenda', async () => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
  try {
    const { ThemeContext } = await vite.ssrLoadModule('/src/lib/themeContext.jsx');
    const { getTheme } = await vite.ssrLoadModule('/src/lib/themeTokens.js');
    const { PerfilContext } = await vite.ssrLoadModule('/src/lib/perfilContext.js');
    const { KEY_AGENDA, KEY_PERSONAS } = await vite.ssrLoadModule('/src/modules/agenda5/base/datos.js');
    const Seg = (await vite.ssrLoadModule('/src/modules/comercial/submayoreo/Seguimiento.jsx')).default;
    const hoy = new Date(); const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const man = new Date(hoy.getTime() + 3 * 864e5);
    const qc = new QueryClient();
    qc.setQueryData(KEY_PERSONAS, [{ user_id: 'u1', nombre: 'Fernando Cabrera', email: 'f@x' }]);
    qc.setQueryData(KEY_AGENDA, {
      items: [
        { id: 'i1', tipo: 'tarea', estado: 'abierta', titulo: 'Revisar cuota de Santaclara', cliente_key: 'sub:ALMACENES SANTACLARA JB', clientes: ['kam:Monica Gomez'], cuando: '2026-01-05', responsables: ['u1'], propietario: 'u1' },
        { id: 'i2', tipo: 'punto', estado: 'abierta', titulo: 'Tenko sube su cuota', reunion_id: 'r1', cliente_key: 'kam:Monica Gomez', responsables: ['u1'], orden: 0 },
      ],
      reuniones: [{ id: 'r1', tipo: 'reunion', estado: 'programada', titulo: 'Junta de seguimiento con Monica', cliente_key: 'kam:Monica Gomez', fecha: `${iso(man)}T16:00:00.000Z` }],
    });
    const theme = getTheme('midnight');
    const h = (props) => renderToString(React.createElement(QueryClientProvider, { client: qc }, React.createElement(ThemeContext.Provider, { value: { theme, setThemeKey() {} } },
      React.createElement(PerfilContext.Provider, { value: { user_id: 'u1', es_super_admin: true, nombre: 'Fernando Cabrera' } }, React.createElement(Seg, props))))).replace(/<!-- -->/g, '');
    const a = h({ data: { distribuidores: DS } });
    for (const t of ['Escribe como hablas', 'Monica Gomez', 'Ramiro Romo', 'Próxima junta', 'Agendar junta', '2 distribuidores', '1 vencido']) assert.ok(a.includes(t), `falta «${t}»`);
    const b = h({ data: { distribuidores: DS }, distribuidor: DS[1] });
    for (const t of ['Seguimiento', 'Revisar cuota de Santaclara', 'ALMACENES SANTACLARA JB']) assert.ok(b.includes(t), `falta «${t}» en el bloque`);
    const c = h({ data: { distribuidores: DS }, distribuidor: DS[0] });
    assert.ok(c.includes('lo que escribas queda con GECTECH') && !c.includes('Revisar cuota de Santaclara'));
  } finally { await vite.close(); }
});

test('memorias USB: cuentan para la cuota y se separan del negocio normal', async () => {
  const { armarLista, totales, armarPagina, repartoMemorias } = await import('../src/modules/comercial/submayoreo/calculo.js');
  const roadmap = [{ sku: 'AC-946193', familia: 'Memorias USB', categoria: 'Almacenamiento' }, { sku: 'AC-900001', familia: 'Teclados', categoria: 'Accesorios' }];
  const distribuidores = [{ id: 1, nombre: 'Uno' }];
  const filas = [
    { distribuidor_id: 1, idcliente: 417, anio: 2026, mes: 12, sku: 'AC-946193', piezas: 100, importe: 400 },
    { distribuidor_id: 1, idcliente: 417, anio: 2026, mes: 12, sku: 'USMETACT946216', piezas: 1, importe: 50 },
    { distribuidor_id: 1, idcliente: 417, anio: 2026, mes: 11, sku: 'AC-900001', piezas: 2, importe: 550 },
  ];
  const cuotas = Array.from({ length: 12 }, (_, i) => ({ distribuidor_id: 1, anio: 2026, mes: i + 1, cuota: 100 }));
  const lista = armarLista({ distribuidores, filas, cuotas, roadmap, anio: 2026, mes: 12 });
  assert.equal(lista[0].ytd, 1000); assert.equal(lista[0].memYtd, 450); assert.equal(lista[0].memMes, 450);
  assert.equal(Math.round(lista[0].pctCuota), 83); // la cuota se mide con todo
  const T = totales(lista, 12); assert.equal(T.memYtd, 450);
  const r = repartoMemorias({ ytd: T.ytd, memYtd: T.memYtd, mesV: T.mesV, memMes: T.memMes, cuotaYtd: T.cuotaYtd });
  assert.equal(r.normalYtd, 550); assert.equal(r.pctMem, 45); assert.equal(r.normalMes, 0);
  const P = armarPagina({ id: 1, filas, cuotas, roadmap, distribuidores, anio: 2026, mes: 12 });
  assert.equal(P.memYtd, 450); assert.equal(P.ytd, 1000);
});

test('ritmo de compra y potenciales', async () => {
  const { ritmoDe, armarPotenciales } = await import('../src/modules/comercial/submayoreo/calculo.js');
  const d = (a) => a;
  assert.equal(ritmoDe(Array(12).fill(0), null), null);
  assert.equal(ritmoDe(d([0, 0, 0, 0, 0, 0, 10, 10, 10, 20, 20, 20]), 5).t, 'sube');
  assert.equal(Math.round(ritmoDe(d([0, 0, 0, 0, 0, 0, 10, 10, 10, 20, 20, 20]), 5).pct), 100);
  assert.equal(ritmoDe(d([0, 0, 0, 0, 0, 0, 20, 20, 20, 10, 10, 10]), 5).t, 'baja');
  assert.equal(ritmoDe(d([0, 0, 0, 0, 0, 0, 10, 10, 10, 10, 10, 10.5]), 5).t, 'igual');
  assert.equal(ritmoDe(d([0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5]), 3).t, 'nuevo');
  assert.equal(ritmoDe(d([0, 0, 0, 0, 0, 0, 20, 20, 20, 10, 0, 0]), 62).t, 'sin');
  // mes en curso sin terminar: compara meses cerrados (sep–nov contra jun–ago) y el mes a medias no cuenta
  assert.equal(ritmoDe(d([0, 0, 0, 0, 0, 10, 10, 10, 20, 20, 20, 1]), 4, true).t, 'sube');
  const p = armarPotenciales([
    { idcliente: 417, cliente_codigo: '1', nombre: 'TIENDA X', rfc: 'AAA010101AAA', estado: 'JALISCO', importe: 200000, piezas: 10, skus: 30, ultima: '2026-12-01', m: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100000, 100000] },
    { idcliente: 335, cliente_codigo: '9', nombre: 'TIENDA X SA', rfc: 'aaa010101aaa', estado: null, importe: 50000, piezas: 2, skus: 5, ultima: '2026-10-01', m: [0, 0, 0, 0, 0, 0, 0, 0, 0, 50000, 0, 0] },
    { idcliente: 183, cliente_codigo: 'GDL1', nombre: null, rfc: null, estado: null, importe: 900000, piezas: 99, skus: 80, ultima: '2026-12-10', m: Array(12).fill(75000) },
  ]);
  assert.equal(p.length, 2);
  assert.equal(p[0].nombre, 'sin nombre · GDL1'); assert.equal(p[0].sinNombre, true); assert.equal(p[0].meses, 12);
  assert.equal(p[1].nombre, 'TIENDA X'); assert.equal(p[1].importe, 250000); assert.equal(p[1].meses, 3);
  assert.deepEqual(p[1].mayIds, [417, 335]); assert.equal(p[1].numeros.length, 2); assert.equal(p[1].ultima, '2026-12-01');
});
