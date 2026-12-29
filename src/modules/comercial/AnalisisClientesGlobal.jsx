// Análisis por Cliente (web, V3) · todos los clientes del ERP con las medidas del director
// por cliente (código ERP) y mes: Hero + 4 KPIs · tabla ordenable con drill-down por fila ·
// Pareto 80 % · comparador de periodos por cliente. Datos: v_analisis_cliente_mes (MV) vía
// analisis/useAnalisisData; cálculo puro en analisis/calc.js.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import SinAcceso from '../../components/SinAcceso';
import { usePerfil } from '../../lib/perfilContext';
import { puedeVerPestanaGlobal, puedeVerSensible } from '../../lib/permisos';
import { useAlertas } from '../../lib/alertas';
import ExportMenu from '../../components/ExportMenu';
import { Hero, KpiCard, Pill, DeltaPill, Segmented, TablaCompacta, Panel, Cargando, ListaDetalle, Boton, AccionesCabecera, ControlesCabecera, useEnCabecera, Monto } from '../../components/kit';
import { usePrefsDispositivo } from '../../lib/dispositivo';
import { resumenLista } from './analisis/calculoLista'; // mismo motor que el celular (en riesgo · nuevos del año)
import { moneyCompact } from '../../lib/format';
import { tooltip } from '../../lib/medidas';
import { useAniosDisponibles, useAnalisisClientes, useCuotasClientes } from './analisis/useAnalisisData';
import { MESES, PROPIOS, OTROS_KEY, OCASIONAL, agregarClientes, filaOtros, aplanar, ultimoMesConVenta, totalesMensuales, idxMes, yoyDe, mcDe, margenDe, ajustesDe, sumarPeriodo, pctDe, vacio, mapaCuotas, cuotaPeriodo, alcanceCuota } from './analisis/calc';
import { money, moneyFull, int, pct, signo, toneDe, toneCanal, labelCanal } from './analisis/formato';
import DrillCliente from './analisis/DrillCliente';
import PaginaCliente from './analisis/PaginaCliente';
import { useMensual } from './sellout/datos';
import { usePendienteFacturar, etiquetaCorte } from '../../lib/pendienteFacturar';
import { useAncho } from '../../lib/useAncho';

const MODOS = [{ id: 'mes', label: 'Mes' }, { id: 'ytd', label: 'YTD' }];
const ORIGENES = [{ id: 'todos', label: 'Todos' }, { id: 'propios', label: 'Propios' }, { id: 'erp', label: 'ERP' }];

// `inicial.clienteNombre` (⌘K y búsqueda, 2026-10-04): abre directo la página completa de ese cliente del ERP.
export default function AnalisisClientesGlobal({ inicial = null }) {
  const perfil = usePerfil();
  const { theme } = useTheme();
  const enCabecera = useEnCabecera(); // con cabecera común, período y Exportar suben ahí
  const verSensible = puedeVerSensible(perfil);
  const rootRef = useRef(null);
  const hoy = new Date();
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [modo, setModo] = useState('mes');
  const [mesSel, setMesSel] = useState(null); // mes elegido a mano (2026-10-01, Fernando); null = último mes con venta
  const [busqueda, setBusqueda] = useState('');
  const [canalFiltro, setCanalFiltro] = useState('TODOS');
  const [origen, setOrigen] = useState('todos');
  const [orden, setOrden] = useState({ col: 'fact_neta', dir: 'desc' });
  const [abierto, setAbierto] = useState(null);
  const prefsDisp = usePrefsDispositivo(); // vista dividida (diseño B · 2026-11-11)
  const [paginaCliente, setPaginaCliente] = useState(null); // código ERP del cliente abierto en página completa (2026-10-01)

  const { data: anios = [] } = useAniosDisponibles();
  const { data: rows, isLoading } = useAnalisisClientes(anio);
  const { data: alertas = [] } = useAlertas({ enabled: true });
  const { data: cuotasRows = [] } = useCuotasClientes(anio);
  const cuotas = useMemo(() => mapaCuotas(cuotasRows), [cuotasRows]);
  const pf = usePendienteFacturar();   // órdenes de surtido abiertas (pendiente por facturar); sin foto del puente no pinta nada
  const [refTabla, anchoTabla] = useAncho();

  useEffect(() => { if (anios.length && !anios.includes(anio)) setAnio(anios[0]); }, [anios, anio]);
  useEffect(() => {
    const nombre = inicial?.clienteNombre; if (!nombre || !rows?.length) return;
    const n = String(nombre).toUpperCase();
    const r = rows.find((x) => String(x.cliente_nombre || '').toUpperCase() === n) || rows.find((x) => String(x.cliente_nombre || '').toUpperCase().includes(n));
    if (r?.cliente) setPaginaCliente(r.cliente);
  }, [inicial, rows]);
  useEffect(() => { setMesSel(null); }, [anio]);
  useEffect(() => { setAbierto(null); }, [anio, modo, canalFiltro, origen, busqueda]);

  const mesAuto = useMemo(() => ultimoMesConVenta(rows || [], anio) || (anio === hoy.getFullYear() ? hoy.getMonth() + 1 : 12), [rows, anio]);
  const mesMax = mesSel && mesSel <= mesAuto ? mesSel : mesAuto;
  const agg = useMemo(() => agregarClientes(rows || [], anio, mesMax, modo), [rows, anio, mesMax, modo]);
  // Sell out ÷ sell in de las cuentas que reportan (v5 · 2026-12-08): en Mes, el último mes con sell out ≤ el elegido.
  const { data: mensualSO = [] } = useMensual(anio);
  const soSi = useMemo(() => {
    // El mes en curso trae pocas cuentas cargadas: en Mes se usa el último mes cerrado.
    const topeMes = modo === 'mes' && anio === hoy.getFullYear() && mesMax === hoy.getMonth() + 1 ? mesMax - 1 : mesMax;
    const del = mensualSO.filter((r) => Number(r.anio) === anio && Number(r.mes) <= topeMes && Number(r.importe) > 0);
    const ult = del.reduce((m, r) => Math.max(m, Number(r.mes)), 0);
    const usa = modo === 'mes' ? del.filter((r) => Number(r.mes) === ult) : del;
    const con = usa.filter((r) => Number(r.sell_in) > 0);
    const so = con.reduce((t, r) => t + Number(r.importe), 0), si = con.reduce((t, r) => t + Number(r.sell_in), 0);
    return { razon: si > 0 ? so / si : null, so, cuentas: new Set(con.map((r) => r.cuenta)).size, etiqueta: !ult ? 'sin datos' : modo === 'mes' ? MESES[ult - 1] : `ene–${MESES[ult - 1].toLowerCase()}` };
  }, [mensualSO, anio, mesMax, modo]);
  const global = useMemo(() => {
    const r = rows || [];
    const tm = totalesMensuales(r);
    const mes = tm.get(idxMes(anio, mesMax)) || vacio();
    const mesPrev = tm.get(idxMes(anio - 1, mesMax)) || vacio();
    const ytd = sumarPeriodo(r, anio, mesMax, 'ytd'), ytdPrev = sumarPeriodo(r, anio - 1, mesMax, 'ytd');
    return { mes, mesPrev, ytd, ytdPrev, yoyMes: yoyDe(mes.fact_neta, mesPrev.fact_neta), yoyYtd: yoyDe(ytd.fact_neta, ytdPrev.fact_neta), mcYtd: mcDe(ytd), mcYtdPrev: mcDe(ytdPrev), margenYtd: margenDe(ytd), margenYtdPrev: margenDe(ytdPrev), ajustesMes: ajustesDe(mes), ajustesMesPrev: ajustesDe(mesPrev) };
  }, [rows, anio, mesMax]);

  const canales = useMemo(() => Array.from(new Set(agg.clientes.map((c) => c.canal).filter(Boolean))).sort(), [agg]);

  // Filtros → filas planas; los ocasionales se agrupan en una sola fila (siempre al final).
  const { filas, ocasionales, totales } = useMemo(() => {
    const q = busqueda.trim().toUpperCase();
    const filtrar = (arr) => {
      let l = arr;
      if (canalFiltro !== 'TODOS') l = l.filter((c) => c.canal === canalFiltro);
      if (origen === 'propios') l = l.filter((c) => c.propio);
      if (origen === 'erp') l = l.filter((c) => !c.propio);
      if (q) l = l.filter((c) => c.nombre.toUpperCase().includes(q) || String(c.cliente).toUpperCase().includes(q));
      return l;
    };
    const lista = filtrar(agg.clientes);
    const perdidos = filtrar(agg.soloPrev); // sólo compraron el año anterior: cuentan en el YoY del total
    // Cuota del periodo (mes o YTD) por código de cliente; los que no tienen van en null → "—".
    const conCuota = (f) => {
      const cuota = cuotaPeriodo(cuotas, f.cliente, anio, mesMax, modo);
      // Por facturar = órdenes de surtido abiertas del cliente (foto del ERP). «Otros» suma a sus hijos.
      const porFacturar = !pf.conectado ? null : f.esGrupo ? (f.hijos || []).reduce((s, h) => s + (h.porFacturar || 0), 0) : (pf.porCliente.get(String(f.cliente))?.monto || 0);
      return { ...f, cuota, pctCuota: cuota == null ? null : alcanceCuota(f.fact_neta, cuota), porFacturar };
    };
    const regulares = lista.filter((c) => !c.ocasional).map(aplanar).map(conCuota);
    const ocas = lista.filter((c) => c.ocasional).map(aplanar).map(conCuota);
    const dir = orden.dir === 'asc' ? 1 : -1;
    const col = orden.col;
    regulares.sort((a, b) => {
      const va = a[col], vb = b[col];
      if (typeof va === 'string' || typeof vb === 'string') return String(va ?? '').localeCompare(String(vb ?? '')) * dir;
      return ((va ?? -Infinity) - (vb ?? -Infinity)) * dir;
    });
    const filas = ocas.length ? [...regulares, conCuota(aplanar(filaOtros(ocas)))] : regulares;
    const tot = { cliente: `${lista.length} clientes`, nombre: null, fact_bruta: 0, devoluciones: 0, rmas: 0, bonificaciones: 0, fact_neta: 0, venta_neta: 0, piezas: 0, contribucion: 0, utilidad: 0, prevFn: 0, prevVn: 0, cuota: 0, vnConCuota: 0, clientesConCuota: 0, clientesEnCuota: 0 };
    for (const c of lista) { for (const k of ['fact_bruta', 'devoluciones', 'rmas', 'bonificaciones', 'fact_neta', 'venta_neta', 'contribucion']) tot[k] += c.cur[k]; tot.utilidad += c.cur.utilidad_comercial; tot.piezas += c.cur.piezas_venta_neta; tot.prevFn += c.prev.fact_neta; tot.prevVn += c.prev.venta_neta; }
    for (const c of perdidos) { tot.prevFn += c.prev.fact_neta; tot.prevVn += c.prev.venta_neta; }
    // El % de cuota del total se recalcula sobre los clientes CON cuota: los % nunca se suman.
    for (const f of [...regulares, ...ocas]) {
      if (f.cuota == null) continue;
      tot.cuota += f.cuota; tot.vnConCuota += f.fact_neta; tot.clientesConCuota += 1;
      if (f.pctCuota != null && f.pctCuota >= 100) tot.clientesEnCuota += 1;
    }
    tot.pctCuota = alcanceCuota(tot.vnConCuota, tot.cuota);
    tot.porFacturar = pf.conectado ? [...regulares, ...ocas].reduce((s, f) => s + (f.porFacturar || 0), 0) : null;
    // YoY y margen sobre la VENTA NETA (ya sin NC ni bonificaciones); el % de cuota también (2026-12-07, Fernando: «pásalo a venta neta»).
    tot.yoy = yoyDe(tot.fact_neta, tot.prevFn); tot.mc = pctDe(tot.contribucion, tot.fact_neta); tot.margen = pctDe(tot.utilidad, tot.venta_neta);
    return { filas, ocasionales: ocas, totales: tot };
  }, [agg, busqueda, canalFiltro, origen, orden, cuotas, anio, mesMax, modo, pf]);

  const onSort = (col) => setOrden((o) => (o.col === col ? { col, dir: o.dir === 'asc' ? 'desc' : 'asc' } : { col, dir: col === 'nombre' || col === 'cliente' || col === 'canal' ? 'asc' : 'desc' }));

  const cartera = useMemo(() => (rows ? resumenLista({ rows, cuotasRows, anio, mes: mesMax, modo, hoy }).kpis : null), [rows, cuotasRows, anio, mesMax, modo]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!puedeVerPestanaGlobal(perfil, 'analisis_clientes')) return <SinAcceso motivo="No tienes acceso a Análisis por Cliente." />;
  if (isLoading || !rows) return <Cargando pantalla="analisisClientes" minHeight={520} />;

  // Página completa de un cliente (vive dentro de esta pestaña; «‹ Análisis por cliente» regresa a la tabla).
  if (paginaCliente) {
    const c = filas.find((f) => f.cliente === paginaCliente) || agg.clientes.map(aplanar).find((f) => f.cliente === paginaCliente);
    const pagina = c && (
      <PaginaCliente cliente={c} anio={anio} mesMax={mesMax} modo={modo} verSensible={verSensible} alertas={alertas} cuotas={cuotas} onVolver={() => setPaginaCliente(null)}
        periodo={{ anios: anios.length ? anios : [anio], setAnio, mesAuto, setMes: setMesSel, setModo }} />
    );
    if (c && prefsDisp.dividida) {
      const items = filas.filter((f) => !f.esGrupo && f.cliente).map((f) => ({
        id: f.cliente, titulo: f.nombre, sub: moneyCompact(f.fact_neta),
        pill: f.pctCuota != null ? { l: `${Math.round(f.pctCuota)} %`, tone: f.pctCuota >= 100 ? 'green' : f.pctCuota >= 85 ? 'orange' : 'red' } : null,
      }));
      return (
        <ListaDetalle titulo="Clientes" items={items} activo={paginaCliente} onElegir={setPaginaCliente} accionLista={<Boton onClick={() => setPaginaCliente(null)}>Tabla</Boton>}>
          {pagina}
        </ListaDetalle>
      );
    }
    if (c) return pagina;
  }

  const mesLbl = MESES[mesMax - 1];
  const periodoLbl = modo === 'mes' ? `${mesLbl} ${anio}` : `YTD ene–${mesLbl.toLowerCase()} ${anio}`;
  const esParcial = anio === hoy.getFullYear() && mesMax === hoy.getMonth() + 1 && mesMax === mesAuto;
  const mono = { fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums' };
  const sel = { height: 30, padding: '0 10px', border: `1px solid ${theme.border}`, borderRadius: 8, fontSize: 12, background: theme.surface, color: theme.text, fontFamily: TYPO.fontText, cursor: 'pointer' };
  const sensibleTip = 'Sólo visible con permiso de información sensible';

  // Columnas compactas (regla de ancho): el Nº de cliente va dentro del nombre, no hay columna vacía de sell-out
  // (para eso está la pestaña Sell Out) y las cabeceras son cortas para que la tabla quepa en la tarjeta.
  const columnas = [
    { key: 'nombre', label: 'Cliente', align: 'left', maxWidth: 220, sort: true, render: (r) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: r.esGrupo || r.propio ? 600 : 500 }}>{r.nombre}</span>
        {!r.esGrupo && r.cliente && <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 9.5, color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}>{r.cliente}</span>}
        {r.propio && <Pill tone="inverse" size="xs">propio</Pill>}
      </span>
    ) },
    { key: 'canal', label: 'Canal', align: 'left', width: 84, sort: true, render: (r) => (r.esGrupo ? <span style={{ color: theme.textMuted, fontSize: 10.5 }}>varios</span> : <Pill tone={toneCanal(r.canal)} size="xs">{labelCanal(r.canal)}</Pill>) },
    ...(pf.conectado && anchoTabla > 0 && anchoTabla < 1180 ? [] : [{ key: 'fact_bruta', fmt: moneyFull, desde: 900, label: 'Bruta', sort: true, sum: true, render: (r) => moneyFull(r.fact_bruta) }]),   // con «Por facturar» en pantalla sólo cabe en cajas anchas (sigue en el Excel y en el desglose)
    { key: 'devoluciones', fmt: moneyFull, desde: 900, label: 'Devol.', sort: true, sum: true, render: (r) => <span style={{ color: r.devoluciones < 0 ? theme.red : theme.textMuted }}>{moneyFull(r.devoluciones)}</span> },
    { key: 'fact_neta', fmt: moneyFull, label: 'Facturación', title: 'Fact Neta = bruta − devoluciones. Es la misma cifra de la página de cada cliente y la que se mide contra la cuota.', sort: true, sum: true, bold: true, render: (r) => moneyFull(r.fact_neta) },
    { key: 'rmas', fmt: moneyFull, desde: 900, label: 'NC', sort: true, sum: true, render: (r) => <span style={{ color: r.rmas < 0 ? theme.red : theme.textMuted }}>{moneyFull(r.rmas)}</span> },
    { key: 'bonificaciones', fmt: moneyFull, desde: 900, label: 'Bonif.', sort: true, sum: true, render: (r) => <span style={{ color: r.bonificaciones < 0 ? theme.orange : theme.textMuted }}>{moneyFull(r.bonificaciones)}</span> },
    // 2026-12-07 (Fernando): la neta de la tabla ya resta notas de crédito y bonificaciones = [Venta Neta] del director.
    { key: 'venta_neta', fmt: moneyFull, label: 'Venta neta', envolver: true, title: 'Facturación − notas de crédito − bonificaciones. Sobre ella va el margen real.', sort: true, sum: true, desde: 1100, render: (r) => <span style={{ opacity: 0.75 }}>{moneyFull(r.venta_neta)}</span> },
    ...(pf.conectado ? [{ key: 'porFacturar', fmt: moneyFull, label: 'Por facturar', envolver: true, title: `Órdenes de surtido abiertas que todavía no se facturan · ${etiquetaCorte(pf.corteAt) || 'foto del ERP'}`, sort: true, sum: true, desde: 1000,
      render: (r) => (r.porFacturar ? <span style={{ color: theme.accent }}>{moneyFull(r.porFacturar)}</span> : <span style={{ color: theme.textMuted }}>—</span>) }] : []),
    { key: 'piezas', fmt: int, label: 'Pz', sort: true, sum: true, render: (r) => int(r.piezas) },
    { key: 'yoy', label: 'YoY', width: 64, sort: true, render: (r) => <DeltaPill value={r.yoy} />, renderTotal: (v) => <DeltaPill value={v} /> },
    // Cuota de RevkoBi por cliente (v_cuota_erp_mes): % de alcance del mes o del YTD según el modo.
    // 2026-10-02 (Fernando): la cuota se ve en MONTO y en % de alcance, con barra que se llena y cambia de color.
    { key: 'pctCuota', label: 'Cuota de venta', title: 'Alcance = facturación (Fact Neta) ÷ cuota de venta · igual que en Cabina, Sell in, Sell out y la página de cada cliente', width: 128, sort: true, align: 'left', render: (r) => (r.pctCuota == null
      ? <span style={{ color: theme.textMuted }} title="Este cliente no tiene cuota cargada">—</span>
      : <span><CuotaCelda cuota={r.cuota} pct={r.pctCuota} periodo={periodoLbl} /></span>),
      renderTotal: (v) => (v == null ? '—' : <CuotaCelda cuota={totales.cuota} pct={v} periodo={periodoLbl} />) },
    ...(verSensible ? [{ key: 'utilidad', fmt: moneyFull, label: 'UC', title: 'Utilidad comercial del cliente = venta neta − costo de la venta neta (medida [Utilidad Comercial]). El Margen de al lado es su % sobre la venta neta.', sort: true, sum: true, desde: 1000, render: (r) => <span style={{ color: r.utilidad < 0 ? theme.red : theme.text }}>{moneyFull(r.utilidad)}</span> }] : []),
    ...(verSensible ? [{ key: 'margen', label: 'Margen', title: `Margen real = utilidad comercial ÷ venta neta (${tooltip('pct_muc')}). Antes de notas de crédito y bonificaciones es el % MC.`, width: 62, sort: true, render: (r) => <span title={r.mc == null ? undefined : `antes de NC y bonificaciones: ${pct(r.mc)}`} style={{ color: r.margen == null ? theme.textMuted : r.margen < 0 ? theme.red : theme.text }}>{pct(r.margen)}</span>, renderTotal: (v) => pct(v) }] : []),
  ];
  const totalesFila = { ...totales, margen: totales.margen, yoy: totales.yoy, pctCuota: totales.pctCuota };

  const excelClientes = () => {
    const todos = [...agg.clientes].filter((c) => (origen === 'propios' ? c.propio : origen === 'erp' ? !c.propio : true)).filter((c) => canalFiltro === 'TODOS' || c.canal === canalFiltro).map(aplanar).sort((a, b) => b.fact_neta - a.fact_neta);
    return {
      titulo: `Análisis por cliente ${anio}`, archivo: `Analisis por cliente ${periodoLbl}`,
      hojas: [{
        nombre: 'Clientes', subtitulo: `${periodoLbl}${canalFiltro !== 'TODOS' ? ` · ${canalFiltro}` : ''} · ${todos.length} clientes`,
        columnas: [
          { label: 'Nº cliente', key: 'cliente', tipo: 'texto', ancho: 10 }, { label: 'Cliente', key: 'nombre', tipo: 'texto', ancho: 34 }, { label: 'Canal', key: 'canal', tipo: 'texto', ancho: 16 },
          { label: 'Propio', key: 'propioTxt', tipo: 'texto', ancho: 8 }, { label: 'Compra ocasional', key: 'ocasTxt', tipo: 'texto', ancho: 10 },
          // En orden de lectura: bruta − devoluciones = FACTURACIÓN (la de la página de cada cliente) − NC − bonificaciones = venta neta.
          { label: 'Fact. bruta', key: 'fact_bruta', tipo: 'moneda', ancho: 15 }, { label: 'Devoluciones', key: 'devoluciones', tipo: 'moneda', ancho: 14 }, { label: 'Facturación (Fact Neta)', key: 'fact_neta', tipo: 'moneda', ancho: 18 },
          { label: 'Notas de crédito', key: 'rmas', tipo: 'moneda', ancho: 14 }, { label: 'Bonificaciones', key: 'bonificaciones', tipo: 'moneda', ancho: 14 }, { label: 'Venta neta', key: 'venta_neta', tipo: 'moneda', ancho: 15 },
          ...(pf.conectado ? [{ label: 'Por facturar (órdenes de surtido)', key: 'porFacturar', tipo: 'moneda', ancho: 16 }] : []),
          { label: 'Piezas', key: 'piezas', tipo: 'numero', ancho: 10 }, { label: `Facturación ${anio - 1}`, key: 'prevFn', tipo: 'moneda', ancho: 15 }, { label: 'Δ YoY', key: 'yoy', tipo: 'pct', ancho: 9 },
          { label: 'Cuota del periodo', key: 'cuota', tipo: 'moneda', ancho: 15 }, { label: '% de cuota (facturación)', key: 'pctCuota', tipo: 'pct', ancho: 12 },
          ...(verSensible ? [{ label: 'Utilidad comercial (UC)', key: 'utilidad', tipo: 'moneda', ancho: 16 }, { label: 'Margen real % (UC ÷ venta neta)', key: 'margen', tipo: 'pct', ancho: 12 }, { label: 'MC % (antes de NC y bonif.)', key: 'mc', tipo: 'pct', ancho: 12 }] : []),
        ],
        filas: todos.map((c) => {
          const cuota = cuotaPeriodo(cuotas, c.cliente, anio, mesMax, modo);
          return { ...c, propioTxt: c.propio ? 'Sí' : '', ocasTxt: c.ocasional ? 'Sí' : '', cuota, pctCuota: cuota == null ? null : alcanceCuota(c.fact_neta, cuota), porFacturar: pf.conectado ? (pf.porCliente.get(String(c.cliente))?.monto || 0) : null };
        }),
        totales: { nombre: 'TOTAL', cuota: totales.cuota, pctCuota: totales.pctCuota, fact_bruta: totales.fact_bruta, devoluciones: totales.devoluciones, rmas: totales.rmas, bonificaciones: totales.bonificaciones, fact_neta: totales.fact_neta, venta_neta: totales.venta_neta, piezas: totales.piezas, prevFn: totales.prevFn, porFacturar: totales.porFacturar, yoy: totales.yoy, ...(verSensible ? { utilidad: totales.utilidad, margen: totales.margen, mc: totales.mc } : {}) },
      }],
    };
  };


  return (
    <div ref={rootRef} data-stagger style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 10, background: theme.bg, color: theme.text, fontFamily: TYPO.fontText, minHeight: '100%' }}>
      <div style={enCabecera ? { display: 'none' } : { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <ControlesCabecera>
          <Segmented options={MODOS} value={modo} onChange={setModo} />
          <select value={anio} onChange={(e) => setAnio(Number(e.target.value))} style={sel} title="Año (comparativo contra el anterior)">
            {(anios.length ? anios : [anio]).map((y) => <option key={y} value={y}>{y} vs {y - 1}</option>)}
          </select>
          <select value={mesMax} onChange={(e) => setMesSel(Number(e.target.value))} style={sel} title={modo === 'mes' ? 'Mes a ver' : 'Acumulado hasta este mes'}>
            {Array.from({ length: mesAuto }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{modo === 'mes' ? MESES[m - 1] : `ene–${MESES[m - 1].toLowerCase()}`}{m === mesAuto ? ' · último' : ''}</option>)}
          </select>
          <span style={{ fontSize: 10.5, color: theme.textMuted }}>{modo === 'mes' ? `Mes · ${mesLbl} ${anio}` : `Acumulado · enero a ${mesLbl.toLowerCase()} ${anio}`}{esParcial ? ' · mes en curso' : ''}</span>
          </ControlesCabecera>
        </div>
        <AccionesCabecera><ExportMenu titulo="Análisis por cliente" subtitulo={periodoLbl} excel={excelClientes} pdf={{ ref: rootRef }} /></AccionesCabecera>
      </div>

      <Hero eyebrow={`Dirección Comercial · Análisis por cliente · ${periodoLbl}`} dot={false}
        titulo={`${money(modo === 'mes' ? global.mes.fact_neta : global.ytd.fact_neta)} facturados a ${int(agg.clientes.filter((c) => c.cur.fact_neta > 0).length)} clientes${pf.conectado && anio === new Date().getFullYear() ? ` · ${money(pf.total.monto)} por facturar` : ''}.`}
        sub={`Los 10 primeros concentran el ${pct(agg.concentracion10, 0)} · ${int(agg.clientes.filter((c) => c.ocasional).length)} clientes de compra ocasional (< ${OCASIONAL.MIN_MESES} meses con compra en ${OCASIONAL.VENTANA} o < ${(OCASIONAL.PCT_MIN * 100).toFixed(1)} % del YTD) van agrupados en "Otros".`}
        stats={[
          { k: `Facturación ${mesLbl}`, medida: tooltip('fact_neta', mesLbl), monto: global.mes.fact_neta, sub: global.yoyMes != null ? `${signo(global.yoyMes)} vs ${anio - 1}` : `sin ${anio - 1}` },
          { k: `YTD ${anio}`, medida: tooltip('fact_neta', `YTD ${anio}`), monto: global.ytd.fact_neta, sub: global.yoyYtd != null ? `${signo(global.yoyYtd)} vs ${anio - 1}` : `sin ${anio - 1}` },
          { k: `Clientes activos ${mesLbl}`, v: int(agg.activosMes), sub: `de ${int(agg.clientes.length)} en el año` },
          { k: 'Clientes en cuota', v: `${int(totales.clientesEnCuota)} de ${int(totales.clientesConCuota)}`,
            sub: totales.pctCuota == null ? 'sin cuota cargada' : `${pct(totales.pctCuota, 0)} de su cuota · ${periodoLbl}` },
        ]} />

      {/* Seis tarjetas: en una fila si caben a 210 px (contenido ≥ 1300 px); si no, tres por fila (antes 5 + 1 huérfana en la laptop). */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(210px, min(calc(33.33% - 6px), calc((1300px - 100%) * 999))), 1fr))', gap: 8 }}>
        <KpiCard medida={tooltip('fact_neta')} eyebrow={`Facturación · ${mesLbl} ${anio}`} badge={global.yoyMes != null ? { l: `${signo(global.yoyMes)} YoY`, tone: toneDe(global.yoyMes) } : undefined}
          monto={global.mes.fact_neta} bigSmall={<>vs <Monto v={global.mesPrev.fact_neta} chico /></>} sub={<>{mesLbl} {anio - 1} · venta neta (tras NC y bonif.) <Monto v={global.mes.venta_neta} /></>} />
        <KpiCard medida={tooltip('fact_neta', 'YTD')} eyebrow={`Facturación · YTD ene–${mesLbl.toLowerCase()}`} badge={global.yoyYtd != null ? { l: `${signo(global.yoyYtd)} YoY`, tone: toneDe(global.yoyYtd) } : undefined}
          monto={global.ytd.fact_neta} bigSmall={<>vs <Monto v={global.ytdPrev.fact_neta} chico /></>} sub={<>mismo periodo {anio - 1} · venta neta (tras NC y bonif.) <Monto v={global.ytd.venta_neta} /></>} />
        <KpiCard medida={`${tooltip('devoluciones')} · ${tooltip('rmas')} · ${tooltip('bonificaciones')}`} eyebrow={`Dev + RMA's + bonif · ${mesLbl}`} badge={global.ajustesMes != null && global.ajustesMesPrev != null ? { l: `${signo(global.ajustesMes - global.ajustesMesPrev)} pp`, tone: global.ajustesMes - global.ajustesMesPrev <= 0 ? 'green' : 'red' } : undefined}
          big={pct(global.ajustesMes)} bigSmall="de la fact. bruta" bigColor={global.ajustesMes > 5 ? theme.red : undefined}
          sub={<>dev <Monto v={global.mes.devoluciones} /> · NC <Monto v={global.mes.rmas} /> · bonif <Monto v={global.mes.bonificaciones} /></>} />
        {verSensible
          ? <KpiCard medida={tooltip('pct_muc')} eyebrow={`Margen real · YTD ${anio}`} badge={global.margenYtd != null && global.margenYtdPrev != null ? { l: `${signo(global.margenYtd - global.margenYtdPrev)} pp`, tone: toneDe(global.margenYtd - global.margenYtdPrev) } : undefined}
              big={pct(global.margenYtd)} bigSmall={<>utilidad <Monto v={global.ytd.utilidad_comercial} chico /></>} sub={`${anio - 1}: ${pct(global.margenYtdPrev)} · antes de NC y bonif. ${pct(global.mcYtd)}`} />
          : <KpiCard eyebrow="Margen · YTD" big="—" bigSmall="sensible" sub={sensibleTip} />}
        <KpiCard eyebrow={`Cuota de la cartera · ${periodoLbl}`} big={totales.pctCuota == null ? '—' : pct(totales.pctCuota, 0)}
          bigColor={totales.pctCuota == null ? undefined : totales.pctCuota >= 100 ? theme.green : totales.pctCuota >= 85 ? theme.orange : theme.red}
          sub={`${int(totales.clientesEnCuota)} de ${int(totales.clientesConCuota)} clientes en cuota`} />
        <KpiCard eyebrow={`Sell out ÷ sell in · ${soSi.etiqueta}`} big={soSi.razon == null ? '—' : soSi.razon.toFixed(2)} bigSmall={soSi.razon == null ? undefined : 'veces'}
          sub={soSi.cuentas ? <>{int(soSi.cuentas)} cuentas reportan · vendieron <Monto v={soSi.so} /></> : 'sin sell out cargado'} />
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 999, height: 30 }}>
          <Search size={13} style={{ color: theme.textMuted, flexShrink: 0 }} />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre o Nº de cliente…" style={{ flex: 1, outline: 'none', fontSize: 12, background: 'transparent', border: 'none', color: theme.text, fontFamily: 'inherit' }} />
          {busqueda && <button onClick={() => setBusqueda('')} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: theme.textMuted, padding: 2, display: 'inline-flex' }}><X size={13} /></button>}
        </div>
        <select value={canalFiltro} onChange={(e) => setCanalFiltro(e.target.value)} style={sel}>
          <option value="TODOS">Todos los canales</option>
          {canales.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <Segmented options={ORIGENES} value={origen} onChange={setOrigen} />
        <span style={{ fontSize: 10.5, color: theme.textMuted, ...mono }}>{filas.length - (ocasionales.length ? 1 : 0)} recurrentes · {ocasionales.length} ocasionales</span>
      </div>

      <div ref={refTabla} style={{ minWidth: 0 }}>
      <TablaCompacta columnas={columnas} filas={filas} rowKey={(r) => r.cliente} orden={orden} onSort={onSort} totales={totalesFila} maxHeight="max(640px, calc(100dvh - 440px))" dividir={false}
        vacio="Ningún cliente coincide con el filtro."
        onRowClick={(r) => setAbierto((k) => (k === r.cliente ? null : r.cliente))}
        expandidoKey={abierto}
        renderExpandido={(r) => (r.esGrupo
          ? (
            <div style={{ padding: 10, background: theme.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.015)' }}>
              <div style={{ fontSize: 10.5, color: theme.textMuted, marginBottom: 6 }}>Clientes de compra ocasional en el filtro actual · ordenados por facturación del periodo.</div>
              <TablaCompacta dense maxHeight={320} rowKey={(h) => h.cliente} filas={[...r.hijos].sort((a, b) => b.fact_neta - a.fact_neta)}
                columnas={[
                  { key: 'cliente', label: 'Nº', align: 'left', width: 70, mono: true },
                  { key: 'nombre', label: 'Cliente', align: 'left', maxWidth: 260 },
                  { key: 'canal', label: 'Canal', align: 'left', width: 90, render: (h) => <Pill tone={toneCanal(h.canal)} size="xs">{labelCanal(h.canal)}</Pill> },
                  { key: 'fact_neta', label: 'Facturación', render: (h) => moneyFull(h.fact_neta) },
                  { key: 'piezas', label: 'Piezas', render: (h) => int(h.piezas) },
                  { key: 'mesesCompra12', label: 'Meses c/compra (12)', width: 110 },
                  { key: 'ultima', label: 'Última compra', width: 90, render: (h) => (h.ultimaCompra ? `${MESES[h.ultimaCompra.mes - 1]} ${h.ultimaCompra.anio}` : '—') },
                  { key: 'yoy', label: 'Δ YoY', width: 78, render: (h) => <DeltaPill value={h.yoy} /> },
                ]} />
            </div>
          )
          : <DrillCliente cliente={r} anio={anio} mesMax={mesMax} modo={modo} verSensible={verSensible} alertas={alertas} vista="preview" cuotas={cuotas} onAbrir={(c) => setPaginaCliente(c.cliente)} />
        )} />
      </div>

    </div>
  );
}


/** Celda de cuota: monto + % con barra que se llena (rojo < 60 · naranja < 85 · azul < 100 · verde ≥ 100). */
function CuotaCelda({ cuota, pct: p, periodo }) {
  const { theme } = useTheme();
  const color = p >= 100 ? theme.green : p >= 85 ? theme.accent : p >= 60 ? theme.orange : theme.red;
  return (
    <div style={{ minWidth: 0 }} title={`Cuota ${periodo}: ${moneyFull(cuota)} · ${Math.round(p)}% alcanzado (Fact Neta ÷ Cuota Venta)`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 10.5, fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 }}>
        <span style={{ color: theme.textMuted }}>{money(cuota)}</span>
        <span style={{ fontFamily: TYPO.fontDisplay, fontWeight: 700, color }}>{Math.round(p)}%</span>
      </div>
      <div style={{ marginTop: 2, height: 4, borderRadius: 999, background: `${theme.text}12`, overflow: 'hidden' }}><div style={{ height: '100%', width: `${Math.min(100, Math.max(0, p))}%`, background: color, borderRadius: 999 }} /></div>
    </div>
  );
}
