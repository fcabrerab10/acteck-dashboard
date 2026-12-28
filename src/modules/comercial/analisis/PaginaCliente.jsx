// Página de UN cliente · v5 (2026-12-08), rehecha desde cero. Fernando: «no me gusta nada, no me muestra información…
// una tabla con los productos, qué piezas se le han vendido en qué mes, cuánto inventario tiene, el sell out, algo como lo
// que tenemos con los clientes propios pero todo metido en una misma tarjeta»; «una gráfica lineal con sell in y sell out
// cruzado junto con inventario, sólo la información completa»; «los renglones chiquitos, muy apretados».
// Un recuadro: las siete cifras del drill → el año mes a mes (le vendimos · vendió · su inventario) → productos.
// Sin pestañas ni líneas. La versión anterior (Resumen · Sell In · Sell Out) está en src/_archivo/pagina-cliente-v4/.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Search, X, Check, ChevronDown } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { elevation } from '../../../lib/elevation';
import { useRoadmap } from '../../../lib/queries';
import { compacto } from '../../../lib/format';
import { Pill, Boton, GraficaLineas, AccionesCabecera, ControlesCabecera, useEnCabecera } from '../../../components/kit';
import ExportMenu from '../../../components/ExportMenu';
import { useMensual, useDrillSkus, useDrillInventario, useDrillInventarioMes, CUENTA_POR_ERP } from '../sellout/datos';
import { useDetalleCliente } from './useAnalisisData';
import { MESES } from './calc';
import { money, int, toneCanal, labelCanal } from './formato';
import { libroCliente } from './excelCliente';
import { cifrasCliente, serieMesAMes, filasProductos, tonoInventario, tonoSellOut, shareCategorias, shareEstatus, estadoInventario } from './pagina';
import SieteCifras from './SieteCifras';
import { usePendienteFacturar, pendienteDe } from '../../../lib/pendienteFacturar';
import { comparadorRoadmap, indiceRoadmap } from '../../../lib/ordenRoadmap';

const RELLENO = 'rgba(120,120,128,0.12)';
const UNIDADES = [{ id: 'piezas', label: 'Piezas' }, { id: 'pesos', label: '$' }];
const VER = [{ id: 'ambos', label: 'Sell in y sell out' }, { id: 'si', label: 'Sell in' }, { id: 'so', label: 'Sell out' }];
const VENTANAS = [{ id: 6, label: '6 meses' }, { id: 12, label: '12 meses' }];

export default function PaginaCliente({ cliente, anio, mesMax, modo, verSensible, cuotas, onVolver, periodo = null }) {
  const { theme } = useTheme();
  const enCabecera = useEnCabecera();
  const rootRef = useRef(null);
  const cuenta = CUENTA_POR_ERP[cliente.cliente] || null;
  const { data: mensualSO = [] } = useMensual(anio);
  const { data: detalle = [], isLoading: cargandoSi } = useDetalleCliente(cliente.cliente, anio);
  const { data: skuSO = [] } = useDrillSkus(cuenta, anio, !!cuenta);
  const { data: inventario = [] } = useDrillInventario(cuenta, !!cuenta);
  const { data: invMes = [] } = useDrillInventarioMes(cuenta, !!cuenta);
  const { data: roadmap } = useRoadmap();
  const rd = useMemo(() => new Map((roadmap || []).map((r) => [r.sku, r])), [roadmap]);
  const excel = () => libroCliente({ cliente, anio, mesMax, verSensible, cuotas, detalleSku: detalle, skuSellOut: skuSO, roadmap });

  const hoy = new Date();
  // La gráfica llega hasta el mes elegido (el mes en curso a medias tiraba la línea a cero).
  const hastaMes = anio === hoy.getFullYear() ? Math.min(hoy.getMonth() + 1, mesMax) : anio > hoy.getFullYear() ? 0 : 12;
  const pf = usePendienteFacturar();
  const cifras = useMemo(() => cifrasCliente({ cliente, anio, mesMax, cuotas, mensualSO, cuenta, pendiente: pendienteDe(pf, { codigo: cliente.cliente }) }), [cliente, anio, mesMax, cuotas, mensualSO, cuenta, pf]);
  const serie = useMemo(() => serieMesAMes({ cliente, anio, hastaMes, mensualSO, cuenta, invMes }), [cliente, anio, hastaMes, mensualSO, cuenta, invMes]);
  const hayInv = serie.some((d) => d.inventario != null);
  const [categoria, setCategoria] = useState('');
  const share = useMemo(() => shareCategorias({ detalle, rd, anio, mesMax }), [detalle, rd, anio, mesMax]);
  const estatus = useMemo(() => shareEstatus({ skuSO, rd, anio, mesMax }), [skuSO, rd, anio, mesMax]);
  const sel = { height: 30, padding: '0 10px', border: 0, borderRadius: 999, fontSize: 12, background: RELLENO, color: theme.text, fontFamily: TYPO.fontText, cursor: 'pointer' };

  return (
    <div ref={rootRef} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10, background: theme.bg, color: theme.text, fontFamily: TYPO.fontText, minHeight: '100%' }}>
      <div style={enCabecera ? { display: 'none' } : { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <ControlesCabecera>
          <Boton icon={ArrowLeft} onClick={onVolver}>{enCabecera ? 'Todos los clientes' : 'Análisis por cliente'}</Boton>
          {periodo && (
            <>
              <select value={anio} onChange={(e) => periodo.setAnio(Number(e.target.value))} style={sel} title="Año">
                {periodo.anios.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <select value={mesMax} onChange={(e) => periodo.setMes(Number(e.target.value))} style={sel} title="Mes">
                {Array.from({ length: periodo.mesAuto || 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{MESES[m - 1]}{m === periodo.mesAuto ? ' · último' : ''}</option>)}
              </select>
            </>
          )}
          {!enCabecera && <span style={{ marginLeft: 'auto' }}><ExportMenu titulo={cliente.nombre} subtitulo={`Nº ${cliente.cliente} · ${anio}`} excel={excel} pdf={{ ref: rootRef }} /></span>}
        </ControlesCabecera>
        {enCabecera && <AccionesCabecera><ExportMenu titulo={cliente.nombre} subtitulo={`Nº ${cliente.cliente} · ${anio}`} excel={excel} pdf={{ ref: rootRef }} /></AccionesCabecera>}
      </div>

      <div style={{ background: theme.surface, borderRadius: 28, padding: 14, display: 'flex', flexDirection: 'column', gap: 10, boxShadow: elevation(theme, 'tarjeta'), minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', padding: '2px 6px 0' }}>
          <span style={{ fontFamily: TYPO.fontRounded, fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>{cliente.nombre}</span>
          <span style={{ fontSize: 12, color: theme.textMuted }}>Nº {cliente.cliente}</span>
          <Pill tone={toneCanal(cliente.canal)} size="xs">{labelCanal(cliente.canal)}</Pill>
          {cliente.propio && <Pill tone="inverse" size="xs">propio</Pill>}
        </div>

        <SieteCifras cifras={cifras} anio={anio} verSensible={verSensible} />

        <div className="rej-2-1" style={{ display: 'grid', gap: 10, minWidth: 0 }}>
        <div style={{ background: RELLENO, borderRadius: 22, padding: '10px 10px 6px', minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', padding: '0 6px 4px', fontSize: 12, color: theme.textMuted }}>
            <b style={{ fontSize: 14, color: theme.text }}>Sell in vs sell out · {anio}</b>
            <Leyenda color={theme.accent} texto="Sell in" />
            {cuenta ? <Leyenda color={theme.green} texto="Sell out" /> : <span>no reporta sell out</span>}
            {hayInv ? <Leyenda color={theme.textMuted} texto="Inventario" /> : cuenta ? <span>no reporta inventario</span> : null}
          </div>
          <GraficaLineas alto={165} formato={money}
            datos={serie.map((d) => ({ x: d.x, sellIn: d.sellIn, sellOut: d.sellOut, inventario: d.inventario }))}
            series={[
              { key: 'sellIn', label: 'Sell in', tipo: 'principal' },
              ...(cuenta ? [{ key: 'sellOut', label: 'Sell out', tipo: 'linea', color: theme.green }] : []),
              ...(hayInv ? [{ key: 'inventario', label: 'Inventario', tipo: 'linea', color: theme.textMuted, dash: '5 5' }] : []),
            ]} />
          {estatus.length > 0 && <EstatusRoadmap estatus={estatus} />}
        </div>
        <PayCategorias share={share} anio={anio} activa={categoria} onElegir={(c) => setCategoria((x) => (x === c ? '' : c))} />
        </div>

        <Productos detalle={detalle} skuSO={skuSO} inventario={inventario} rd={rd} anio={anio} mesMax={mesMax} cuenta={cuenta} cargando={cargandoSi} categoria={categoria} onCategoria={setCategoria} />
      </div>
    </div>
  );
}

// Sell out del año por estatus del roadmap, en chico (5.0.92): una barra fina y sus % debajo de la gráfica.
const COLOR_ESTATUS = { RMI: '#0A84FF', RML: '#30D158', OUT: '#FF9F0A', Fuera: '#8E8E93' };
function EstatusRoadmap({ estatus }) {
  const { theme } = useTheme();
  const color = (e, i) => COLOR_ESTATUS[e] || ['#BF5AF2', '#64D2FF', '#FF375F'][i % 3];
  return (
    <div style={{ padding: '4px 6px 2px', fontSize: 11.5, color: theme.textMuted }}>
      <div style={{ display: 'flex', height: 5, borderRadius: 99, overflow: 'hidden', gap: 2, marginBottom: 5 }}>
        {estatus.map((e, i) => <span key={e.estatus} style={{ width: `${e.pct}%`, background: color(e.estatus, i), borderRadius: 99, minWidth: e.pct > 0.5 ? 3 : 0 }} />)}
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontVariantNumeric: 'tabular-nums' }}>
        <span>Sell out por estatus del roadmap</span>
        {estatus.map((e, i) => <span key={e.estatus} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}><span style={{ width: 7, height: 7, borderRadius: 99, background: color(e.estatus, i) }} />{e.estatus === 'Fuera' ? 'fuera del roadmap' : e.estatus} <b style={{ color: theme.text, fontWeight: 600 }}>{e.pct.toFixed(0)} %</b></span>)}
      </div>
    </div>
  );
}

const Leyenda = ({ color, texto }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 999, background: color }} />{texto}</span>
);

/** Productos: en cada mes, en negrita lo que le vendimos y en chico lo que vendió; al final el total y su inventario. */
export function Productos({ detalle, skuSO, inventario, rd, anio, mesMax, cuenta, cargando = false, categoria = '', onCategoria = () => {} }) {
  const { theme } = useTheme();
  const [unidad, setUnidad] = useState('piezas');
  const [nMeses, setNMeses] = useState(6);
  const setCategoria = onCategoria;
  const [busca, setBusca] = useState('');
  const [estInv, setEstInv] = useState('');   // filtro de un toque: quiebre · oportunidad · exceso (5.0.92)
  const [orden, setOrden] = useState('roadmap'); // roadmap (por defecto) · totSi · totSo · inv
  const porRoadmap = useMemo(() => comparadorRoadmap(indiceRoadmap([...rd.values()])), [rd]);
  // Qué se ve en cada mes: los dos (sell in arriba, sell out abajo en chico, como en Propuestas), o uno solo.
  const [verSel, setVer] = useState('ambos');
  const ver = cuenta ? verSel : 'si';
  const [tope, setTope] = useState(400);
  const { meses, filas, total, categorias } = useMemo(() => filasProductos({ detalle, skuSO, inventario, rd, anio, mesMax, nMeses, unidad }), [detalle, skuSO, inventario, rd, anio, mesMax, nMeses, unidad]);
  const vistas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return filas.filter((f) => (!categoria || f.categoria === categoria) && (!estInv || estadoInventario(f) === estInv) && (!q || `${f.sku} ${f.descripcion} ${f.categoria}`.toLowerCase().includes(q)))
      .sort((a, b) => (orden === 'roadmap' ? porRoadmap(a, b) : (Number(b[orden]) || 0) - (Number(a[orden]) || 0)));
  }, [filas, categoria, busca, orden, porRoadmap, estInv]);
  const nEst = useMemo(() => { const n = { quiebre: 0, oportunidad: 0, exceso: 0 }; for (const f of filas) { const e = estadoInventario(f); if (e) n[e] += 1; } return n; }, [filas]);
  const fmt = unidad === 'pesos' ? (n) => (n ? compacto(n) : '—') : (n) => (n ? int(n) : '—');
  const cols = `minmax(150px, 2.2fr) repeat(${meses.length + 1}, minmax(52px, 1fr))${total.hayInv ? ' minmax(96px, 1fr)' : ''}`;
  const fila = { display: 'grid', gridTemplateColumns: cols, columnGap: 4, alignItems: 'center', padding: '0 8px', fontSize: 11.5, lineHeight: '20px', fontVariantNumeric: 'tabular-nums' };
  const num = { textAlign: 'right', whiteSpace: 'nowrap', overflow: 'hidden' };
  const par = { display: 'block', padding: '0 4px' };
  // Sell in normal; el sell out se pinta según la regla de 60 días (vender al menos la mitad de lo que compra en el mes).
  const cSo = (si, so) => { const t = tonoSellOut(si, so); return t === 'rojo' ? theme.red : t === 'naranja' ? theme.orange : t === 'verde' ? theme.green : theme.textMuted; };
  const Par = ({ si, so }) => (ver === 'ambos' ? (
    <span style={{ ...par, padding: '2px 4px' }}>
      <span style={{ ...num, display: 'block', fontWeight: 600, lineHeight: '15px', color: si ? theme.text : theme.textMuted }}>{fmt(si)}</span>
      <span style={{ ...num, display: 'block', fontSize: 10, lineHeight: '12px', fontWeight: 600, color: cSo(si, so) }}>{fmt(so)}</span>
    </span>
  ) : <span style={{ ...par, ...num, fontWeight: 600, color: ver === 'so' ? (so ? cSo(si, so) : theme.textMuted) : si ? theme.text : theme.textMuted }}>{fmt(ver === 'so' ? so : si)}</span>);
  const Punto = ({ color, children }) => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}><span style={{ width: 7, height: 7, borderRadius: 999, background: color }} />{children}</span>;
  const colorInv = (f) => { const t = tonoInventario(f); return t === 'rojo' ? theme.red : t === 'naranja' ? theme.orange : theme.text; };
  const sel = { height: 28, padding: '0 10px', border: 0, borderRadius: 999, fontSize: 12, background: theme.surface, color: theme.text, fontFamily: TYPO.fontText, cursor: 'pointer' };

  return (
    <div style={{ background: RELLENO, borderRadius: 22, padding: '12px 6px 8px', minWidth: 0 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '0 8px 8px' }}>
        <b style={{ fontSize: 14 }}>Productos</b>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: theme.surface, borderRadius: 999, height: 28, padding: '0 10px', width: 190, boxSizing: 'border-box' }}>
          <Search size={12} style={{ color: theme.textMuted }} />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar producto" style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', background: 'transparent', fontSize: 12, color: theme.text, fontFamily: 'inherit' }} />
          {busca && <button type="button" onClick={() => setBusca('')} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: theme.textMuted, display: 'inline-flex' }}><X size={12} /></button>}
        </span>
        {cuenta && <MenuFiltro titulo="Mostrar" opciones={VER} valor={verSel} onElegir={(v) => { setVer(v); setOrden((o) => (/^tot/.test(o) ? (v === 'so' ? 'totSo' : 'totSi') : o)); }} />}
        <MenuFiltro titulo="Ver en" opciones={UNIDADES} valor={unidad} onElegir={setUnidad} />
        <MenuFiltro titulo="Meses" opciones={VENTANAS} valor={nMeses} onElegir={setNMeses} />
        {total.hayInv && <MenuFiltro titulo="Inventario" valor={estInv} onElegir={setEstInv} opciones={[
          { id: '', label: 'Todo el inventario' },
          { id: 'quiebre', label: `En quiebre · ${nEst.quiebre}` },
          { id: 'oportunidad', label: `Oportunidad · ${nEst.oportunidad}` },
          { id: 'exceso', label: `Exceso · ${nEst.exceso}` },
        ]} />}
        {categorias.length > 1 && <MenuFiltro titulo="Categoría" opciones={[{ id: '', label: 'Todas las categorías' }, ...categorias.map((c) => ({ id: c, label: c }))]} valor={categoria} onElegir={setCategoria} />}
        {ver !== 'si' && (
          <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 8, alignItems: 'center', fontSize: 11, color: theme.textMuted }}>
            SO/SI <Punto color={theme.green}>≥ 50%</Punto><Punto color={theme.orange}>&lt; 50%</Punto><Punto color={theme.red}>&lt; 25%</Punto>
          </span>
        )}
      </div>
      <div style={{ overflow: 'auto', maxHeight: 'min(430px, calc(100dvh - 220px))', borderRadius: 12, WebkitOverflowScrolling: 'touch' }}>
        <div style={{ minWidth: 56 * (meses.length + 1) + 270 }}>
          <div style={{ ...fila, fontSize: 10.5, color: theme.textMuted, lineHeight: '24px', position: 'sticky', top: 0, zIndex: 2, background: theme.surface, borderRadius: 8 }}>
            <button type="button" onClick={() => setOrden('roadmap')} title="Orden del roadmap" style={{ textAlign: 'left', background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit', color: orden === 'roadmap' ? theme.text : theme.textMuted, fontWeight: orden === 'roadmap' ? 700 : 500 }}>Producto · {int(vistas.length)}</button>
            {meses.map((m) => <span key={m.k} style={{ ...par, ...num }}>{m.etiqueta}</span>)}
            <button type="button" onClick={() => setOrden(ver === 'so' ? 'totSo' : 'totSi')} title="Ordenar por total" style={{ ...par, ...num, background: 'none', border: 0, cursor: 'pointer', font: 'inherit', color: /^tot/.test(orden) ? theme.text : theme.textMuted, fontWeight: /^tot/.test(orden) ? 700 : 500 }}>Total</button>
            {total.hayInv && <button type="button" onClick={() => setOrden('inv')} title="Ordenar por inventario" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 6, padding: '0 4px', background: 'none', border: 0, cursor: 'pointer', font: 'inherit', color: orden === 'inv' ? theme.text : theme.textMuted, fontWeight: orden === 'inv' ? 700 : 500 }}><span style={num}>Inv.</span><span style={num}>Sem.</span></button>}
          </div>
          {vistas.slice(0, tope).map((f, i) => (
            <div key={f.sku} style={{ ...fila, background: 'transparent' }} title={`${f.sku} · ${f.descripcion}`}>
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><b style={{ fontWeight: 600 }}>{f.sku}</b><span style={{ color: theme.textMuted, marginLeft: 6, fontSize: 11 }}>{f.descripcion}</span></span>
              {meses.map((m, j) => <Par key={m.k} si={f.si[j]} so={f.so[j]} />)}
              <Par si={f.totSi} so={f.totSo} />
              {total.hayInv && <span style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 6, padding: '0 4px' }}>
                <span style={{ ...num, fontWeight: 600, color: f.inv == null ? theme.textMuted : colorInv(f) }}>{f.inv == null ? '—' : f.inv > 0 ? (unidad === 'pesos' && f.invValor != null ? compacto(f.invValor) : int(f.inv)) : '0'}</span>
                <span style={{ ...num, color: theme.textMuted }}>{f.semanas == null ? '—' : f.semanas >= 100 ? '99+' : f.semanas.toFixed(0)}</span>
              </span>}
            </div>
          ))}
          {vistas.length > 0 && (
            <div style={{ ...fila, fontWeight: 600, background: theme.surface, lineHeight: '22px', position: 'sticky', bottom: 0, zIndex: 2, borderRadius: 8 }}>
              <span>Total{categoria ? ` · ${categoria}` : ' del cliente'}</span>
              {meses.map((m, j) => <Par key={m.k} si={vistas.reduce((s, f) => s + f.si[j], 0)} so={vistas.reduce((s, f) => s + f.so[j], 0)} />)}
              <Par si={vistas.reduce((s, f) => s + f.totSi, 0)} so={vistas.reduce((s, f) => s + f.totSo, 0)} />
              {total.hayInv && <span style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 6, padding: '0 4px' }}><span style={num}>{total.hayInv ? (unidad === 'pesos' ? compacto(vistas.reduce((s, f) => s + (f.invValor || 0), 0)) : int(vistas.reduce((s, f) => s + (f.inv || 0), 0))) : '—'}</span><span /></span>}
            </div>
          )}
        </div>
      </div>
      {vistas.length > tope && <div style={{ textAlign: 'center', paddingTop: 8 }}><Boton onClick={() => setTope((t) => t + 300)}>Mostrar {int(Math.min(300, vistas.length - tope))} más</Boton></div>}
      {!vistas.length && <div style={{ padding: '18px 10px', fontSize: 12, color: theme.textMuted, textAlign: 'center' }}>{cargando ? 'Cargando productos…' : 'Sin productos en estos meses.'}</div>}
      {!cuenta && <div style={{ padding: '8px 10px 0', fontSize: 11, color: theme.textMuted }}>Este cliente no reporta sell out ni inventario.</div>}
    </div>
  );
}

const COLORES = ['#0A84FF', '#34C759', '#FF9F0A', '#AF52DE', '#FF375F', '#64D2FF', '#8E8E93'];

/** Pay de categorías: cuánto pesa cada una en lo que le vendimos en el año. Tocar una filtra la tabla de productos. */
export function PayCategorias({ share, anio, activa, onElegir }) {
  const { theme } = useTheme();
  const R = 52, G = 20, C = 2 * Math.PI * R;
  let acum = 0;
  return (
    <div style={{ background: RELLENO, borderRadius: 22, padding: '10px 14px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <b style={{ fontSize: 14 }}>Categorías · {anio}</b>
      {!share.length ? <span style={{ fontSize: 12, color: theme.textMuted }}>Sin ventas en el año.</span> : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', flex: 1 }}>
          <svg viewBox="0 0 150 150" width="104" height="104" role="img" aria-label="Participación por categoría" style={{ flex: '0 0 auto' }}>
            <g transform="rotate(-90 75 75)">
              {share.map((c, i) => {
                const largo = (c.pct / 100) * C, off = -acum; acum += largo;
                const on = !activa || activa === c.nombre;
                return <circle key={c.nombre} cx="75" cy="75" r={R} fill="none" stroke={COLORES[i % COLORES.length]} strokeWidth={activa === c.nombre ? G + 6 : G} strokeDasharray={`${Math.max(0, largo - 1.5)} ${C}`} strokeDashoffset={off} opacity={on ? 1 : 0.3}
                  style={{ cursor: c.otros ? 'default' : 'pointer', transition: 'opacity 160ms, stroke-width 160ms' }} onClick={() => !c.otros && onElegir(c.nombre)}><title>{c.nombre} · {c.pct.toFixed(0)} %</title></circle>;
              })}
            </g>
            <text x="75" y="72" textAnchor="middle" fontSize="19" fontWeight="700" fill={theme.text} fontFamily={TYPO.fontRounded}>{(activa ? share.find((c) => c.nombre === activa)?.pct ?? 0 : 100).toFixed(0)}%</text>
            <text x="75" y="88" textAnchor="middle" fontSize="9.5" fill={theme.textMuted}>{activa ? 'de lo que compra' : 'del año'}</text>
          </svg>
          <div style={{ flex: '1 1 130px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
            {share.map((c, i) => (
              <button key={c.nombre} type="button" disabled={c.otros} title={`${c.nombre} · ${money(c.monto)}`} onClick={() => onElegir(c.nombre)}
                style={{ display: 'grid', gridTemplateColumns: '10px minmax(0,1fr) auto', gap: 6, alignItems: 'center', padding: '2px 6px', border: 0, borderRadius: 8, cursor: c.otros ? 'default' : 'pointer', textAlign: 'left', font: 'inherit', fontSize: 11.5, lineHeight: '17px', color: theme.text, background: activa === c.nombre ? theme.surface : 'transparent', opacity: !activa || activa === c.nombre ? 1 : 0.55, fontVariantNumeric: 'tabular-nums' }}>
                <span style={{ width: 8, height: 8, borderRadius: 999, background: COLORES[i % COLORES.length] }} />
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.nombre}</span>
                <b style={{ fontWeight: 600, minWidth: 30, textAlign: 'right' }}>{c.pct.toFixed(0)}%</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Un botón por tipo de filtro (dice lo elegido): despliega su lista con el mismo menú flotante del dashboard (como Exportar). */
function MenuFiltro({ titulo, opciones, valor, onElegir }) {
  const { theme } = useTheme();
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  useEffect(() => {
    if (!pos) return undefined;
    const cerrar = (e) => { if (!e.target.closest?.('[data-menu-filtros]')) setPos(null); };
    const fuera = () => setPos(null);
    document.addEventListener('pointerdown', cerrar); window.addEventListener('resize', fuera);
    return () => { document.removeEventListener('pointerdown', cerrar); window.removeEventListener('resize', fuera); };
  }, [pos]);
  const abrir = () => {
    if (pos) return setPos(null);
    const r = ref.current.getBoundingClientRect();
    return setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 248)), max: Math.max(200, window.innerHeight - r.bottom - 20) });
  };
  return (
    <>
      <button ref={ref} type="button" data-menu-filtros onClick={abrir}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 12px', border: 0, borderRadius: 999, background: theme.surface, color: theme.text, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
        {opciones.find((o) => o.id === valor)?.label || titulo} <ChevronDown size={12} style={{ color: theme.textMuted }} />
      </button>
      {pos && typeof document !== 'undefined' && createPortal(
        <div data-menu-filtros style={{ position: 'fixed', top: pos.top, left: pos.left, width: 240, maxHeight: pos.max, overflowY: 'auto', zIndex: 4000, padding: 6, background: theme.surface, borderRadius: 12, boxShadow: elevation(theme, 'flotante'), fontFamily: TYPO.fontText, color: theme.text }}>
          <div style={{ padding: '6px 10px 2px', fontSize: 11, color: theme.textMuted }}>{titulo}</div>
          {opciones.map((o) => (
            <button key={String(o.id)} type="button" onClick={() => { onElegir(o.id); setPos(null); }}
              style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '7px 10px', border: 0, borderRadius: 8, background: valor === o.id ? (theme.surfaceHover || RELLENO) : 'transparent', color: theme.text, fontSize: 12.5, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}>
              <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.label}</span>
              {valor === o.id && <Check size={13} style={{ color: theme.accent }} />}
            </button>
          ))}
        </div>, document.body)}
    </>
  );
}
