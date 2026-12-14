// Armar — vista one-page del armador: Hero de contexto (cuota, facturado, total, días; pills de datos faltantes con
// enlace al importador) · catálogo con buscador, pills de filtro con conteo y TablaCompacta (orden por columna, fila
// seleccionable, piezas/precio editables, memoria "última vez propuesto") · tarjeta Mi propuesta a la derecha.
// Sin sugeridos automáticos (2026-11-30): cada fila enseña venta mes a mes, inventario del cliente con sus días contra
// el objetivo (referencia.js) y, en gris, las piezas que le faltan para llegar; Fernando decide y marca.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ExternalLink, RefreshCw } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Panel, Pill, Boton, TablaCompacta, Monto } from '../../../components/kit';
import { Recuadro, Cifras } from '../../../components/kit/EstiloV5';
import { money, moneyCompact, int, fechaCorta } from '../../../lib/format';
import BuscadorEntiende from '../sellin/BuscadorEntiende';
import { interpretarBusqueda } from '../../../lib/buscarSku';
import Filtros from '../sellin/Filtros';
import { roadmapTone } from '../sellin/textos';
import { MES_ACTUAL, MES_LABEL, MES_FULL, clienteColor, listaShort } from './constantes';
import { FILTROS_VACIOS, tokens as aTokens, pasaTodos, facetas as calcFacetas, nActivos } from './filtros';
import { diasObjetivo, referenciaDe, diasCon, tonoDias } from './referencia';
import CeldaMes from './CeldaMes';
import CampoNumero from './CampoNumero';
import PrecioPicker from './PrecioPicker';
import MiPropuesta from './MiPropuesta';
import { useDispositivo } from '../../../lib/dispositivo';

const N = (v) => Number(v) || 0;
const LIMITE = 2000;   // en orden del roadmap un tope de 300 dejaba fuera el final del roadmap; la tabla sólo monta las filas visibles
const irAlImportador = (pagina = 'actualizacion') => window.dispatchEvent(new CustomEvent('acteck:navegar', { detail: { pagina } }));

/** Pill sobre el Hero (fondo inverso): vidrio claro + punto de color según severidad; clic → importador. */
function PillHero({ tipo, children, onClick, title }) {
  const { theme } = useTheme();
  const dot = tipo === 'error' ? (theme.red || '#FF3B30') : tipo === 'warn' ? (theme.orange || '#FF9500') : (theme.accent || '#007AFF');
  const text = theme.textOnInverse || '#F5F5F7';
  const bg = theme.mode === 'dark' ? 'rgba(29,29,31,0.10)' : 'rgba(245,245,247,0.14)';
  return (
    <Pill size="xs" onClick={onClick} title={title} style={{ background: bg, color: text, gap: 6 }}>
      <span style={{ width: 6, height: 6, borderRadius: 999, background: dot, display: 'inline-block', flexShrink: 0 }} />
      {children}
      {onClick && <ExternalLink size={10} style={{ opacity: 0.7 }} />}
    </Pill>
  );
}

export default function Armar({ cliente, contexto, skus, propuesta, setPropuesta, nombre, setNombre, folio, memoria, sensible, autosave, onBack, onGuardar, onRevisar, onActualizar, proyectoMes = null, mesSugerido = null, onMandarProyectos = null }) {
  const { theme } = useTheme();
  const cliCol = clienteColor(theme, cliente.key);
  const accent = theme.accent || '#007AFF';
  const [busqueda, setBusqueda] = useState('');
  // Piezas capturadas en el catálogo ANTES de marcar/aceptar (2026-09-24, Fernando: «quiero modificar la
  // cantidad antes de que se pase a mi propuesta»): sku → piezas; se usan al marcar o al aceptar el sugerido.
  const [piezasPrevias, setPiezasPrevias] = useState({});
  // Lista de precios para TODA la propuesta (2026-09-24, Fernando: «se me complica elegir lista producto por
  // producto»): al elegirla se aplica a las líneas que la tengan y queda como default de las nuevas.
  const [listaGlobal, setListaGlobal] = useState('');
  const listasDisponibles = useMemo(() => { const c = new Map(); for (const r of skus) for (const k of Object.keys(r.precios || {})) c.set(k, (c.get(k) || 0) + 1); return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k); }, [skus]);
  const aplicarLista = (lista) => {
    setListaGlobal(lista);
    if (!lista) return;
    setPropuesta((prev) => { const next = { ...prev }; let n = 0; for (const sku of Object.keys(next)) { const meta = skus.find((r) => r.sku === sku); const p = meta?.precios?.[lista]; if (p != null) { next[sku] = { ...next[sku], listaSel: lista, precio: p }; n++; } } return n ? next : prev; });
  };
  const [f, setF] = useState(() => ({ ...FILTROS_VACIOS(), soloStock: true }));
  const [orden, setOrden] = useState({ col: null, dir: 'desc' });   // sin columna = orden del roadmap

  // Referencia por SKU (no sugiere ni marca nada): ritmo que pesa lo reciente, días que le quedan y piezas para el objetivo.
  const objetivo = diasObjetivo(cliente.key);
  const refOpts = useMemo(() => ({ mesesKeys: contexto?.mesesKeys || [], mesActualKey: contexto?.mesActualKey || '', fraccionMes: contexto?.fraccionMes || 0, objetivo }), [contexto, objetivo]);
  const refs = useMemo(() => { const m = new Map(); for (const r of skus) m.set(r.sku, referenciaDe(r, refOpts)); return m; }, [skus, refOpts]);

  const categorias = useMemo(() => [...new Set(skus.map((r) => r.categoria || r.familia).filter(Boolean))], [skus]);
  const filtro = useMemo(() => ({ ...f, tokens: aTokens(busqueda), interp: interpretarBusqueda(busqueda, { categorias }) }), [f, busqueda, categorias]);
  const facetas = useMemo(() => calcFacetas(skus, filtro), [skus, filtro]);
  const filtrados = useMemo(() => {
    const arr = skus.filter((r) => pasaTodos(r, filtro));
    if (orden.col) {
      const mult = orden.dir === 'asc' ? 1 : -1;
      const esTexto = ['sku', 'descripcion', 'familia'].includes(orden.col);
      arr.sort((a, b) => {
        if (orden.col === 'prom') return (N(refs.get(a.sku)?.prom) - N(refs.get(b.sku)?.prom)) * mult;
        if (orden.col === 'invCliente') return ((refs.get(a.sku)?.dias ?? 1e9) - (refs.get(b.sku)?.dias ?? 1e9)) * mult;
        if (esTexto) return String(a[orden.col] || '').localeCompare(String(b[orden.col] || ''), 'es') * mult;
        return (N(a[orden.col]) - N(b[orden.col])) * mult;
      });
    }
    return arr;
  }, [skus, filtro, orden, refs]);

  const onSort = (col) => setOrden((prev) => (prev.col !== col ? { col, dir: col === 'sku' || col === 'descripcion' || col === 'familia' ? 'asc' : 'desc' } : { col, dir: prev.dir === 'desc' ? 'asc' : 'desc' }));
  const toggleGrupo = (g, id) => setF((prev) => { const s = new Set(prev[g]); s.has(id) ? s.delete(id) : s.add(id); return { ...prev, [g]: s }; });
  const toggleFlag = (id) => setF((prev) => ({ ...prev, [id]: !prev[id] }));
  const limpiar = () => { setF(FILTROS_VACIOS()); setBusqueda(''); };

  const mesesKeys = contexto?.mesesKeys || [];
  const mesActualKey = contexto?.mesActualKey || '';
  const mesLbl = (k) => { const [, m] = String(k).split('-').map(Number); return MES_LABEL[(m || 1) - 1]; };

  const lineaNueva = (meta, piezas) => {
    const listaDefault = meta ? ((listaGlobal && meta.precios?.[listaGlobal] != null) ? listaGlobal : Object.keys(meta.precios)[0] || '') : '';
    return { piezas, precio: meta ? meta.precios[listaDefault] || 0 : 0, listaSel: listaDefault };
  };
  const toggleSku = (sku) => {
    setPropuesta((prev) => {
      const next = { ...prev };
      if (sku in next) { delete next[sku]; return next; }
      const meta = skus.find((r) => r.sku === sku);
      const previas = Number(piezasPrevias[sku]);
      next[sku] = lineaNueva(meta, previas > 0 ? previas : Math.max(5, refs.get(sku)?.faltan || 0));
      return next;
    });
  };
  const quitarSku = (sku) => setPropuesta((prev) => { if (!(sku in prev)) return prev; const next = { ...prev }; delete next[sku]; return next; });
  const vaciar = () => setPropuesta({});
  const editarSku = (sku, cambios) => setPropuesta((prev) => (sku in prev ? { ...prev, [sku]: { ...prev[sku], ...cambios } } : prev));

  const propuestaLista = useMemo(() => Object.entries(propuesta).map(([sku, val]) => ({ ...skus.find((r) => r.sku === sku), ...val })).filter((r) => r.sku), [propuesta, skus]);
  const totalPropuesta = propuestaLista.reduce((s, r) => s + N(r.piezas) * N(r.precio), 0);
  const piezasTotal = propuestaLista.reduce((s, r) => s + N(r.piezas), 0);
  const spiffTotal = propuestaLista.reduce((s, r) => s + N(r.piezas) * N(r.spiff), 0);
  const spiffSkusCount = propuestaLista.filter((r) => N(r.spiff) > 0 && N(r.piezas) > 0).length;
  const spiffDisponiblesCount = skus.filter((r) => N(r.spiff) > 0).length;
  const margenProm = useMemo(() => {
    let num = 0, den = 0;
    for (const r of propuestaLista) { const px = N(r.precio), tot = px * N(r.piezas); if (r.costo > 0 && px > 0) { num += ((px - r.costo) / px) * tot; den += tot; } }
    return den > 0 ? (num / den) * 100 : null;
  }, [propuestaLista]);

  const cuotaPct = contexto?.cuota > 0 ? Math.min(100, Math.round((contexto.facturado / contexto.cuota) * 100)) : 0;
  // Regla de ancho: en laptops (Karolina, 2026-09-28) la tabla se cortaba a la derecha. Se mide el panel y, si no
  // cabe, se ocultan columnas de apoyo (SPIFF y familia; los meses sueltos se quedan siempre: Fernando 2026-11-30); ⌀ 3m, inventarios, Llega,
  // piezas y precio siempre se quedan. Las ocultas siguen en el tooltip del SKU.
  const catalogoRef = useRef(null);
  const [anchoCat, setAnchoCat] = useState(0);
  useEffect(() => {
    const el = catalogoRef.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const medir = () => setAnchoCat(el.clientWidth); medir();
    const ro = new ResizeObserver(medir); ro.observe(el); return () => ro.disconnect();
  }, []);
  const gridRef = useRef(null);
  const [anchoGrid, setAnchoGrid] = useState(0);
  useEffect(() => {
    const el = gridRef.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const medir = () => setAnchoGrid(el.clientWidth); medir();
    const ro = new ResizeObserver(medir); ro.observe(el); return () => ro.disconnect();
  }, []);
  // Nivel 3 (2026-12-07 · iPhone Duo abierto, < 900 px): además se recorta la descripción y sale la columna Total
  // (el total de la propuesta vive en la franja «Mi propuesta»), para que Piezas y Precio queden a la vista.
  // Desde 2026-12-07 (tarde) en nivel 3 el apoyo de cada dato va DEBAJO y no al lado (inventario bajo la venta del mes,
  // días bajo las piezas, disponible bajo el total): las columnas piden la mitad de ancho y toda la fila cabe sin
  // desplazarse de lado. En laptop sigue el renglón de una sola línea.
  // iPhone Duo abierto (Fernando, 2026-12-07: «en la práctica es muy tedioso tener que estarse moviendo para llenar la
  // propuesta… sólo en el Duo, deja la información más relevante»): renglón propio que CABE sin deslizar de lado, en
  // horizontal y en vertical — ver `columnasDuo`. `duoAngosto` = Duo en vertical (caja < 640 px).
  const { modo } = useDispositivo();
  const duo = modo === 'plegable';
  const duoAngosto = duo && anchoCat > 0 && anchoCat < 640;
  // Los cortes de laptop se midieron con la tabla real (2026-12-07): con familia hacen falta ≈ 1,180 px para que la
  // descripción se lea, y sin ella ≈ 975.
  const nivelCompacto = anchoCat === 0 ? 0 : duo || anchoCat < 975 ? 3 : anchoCat < 1180 ? 2 : anchoCat < 1320 ? 1 : 0;
  const mono = { fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums' };
  const muted = (v) => (v ? int(v) : <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>);
  // Renglón de una sola línea (Fernando, 2026-12-01: «más compacta»): dato y, pegado en chico, su apoyo.
  const apilar = nivelCompacto >= 3;
  const enLinea = (a, b, title, apilable = false) => (apilar && apilable
    ? <span title={title} style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.15, whiteSpace: 'nowrap' }}>{a}{b ? <span style={{ fontSize: 9.5, ...mono }}>{b}</span> : null}</span>
    : <span title={title} style={{ display: 'inline-flex', alignItems: 'baseline', gap: 4, whiteSpace: 'nowrap' }}>{a}{b ? <span style={{ fontSize: 9.5, ...mono }}>{b}</span> : null}</span>);
  const rojo = theme.red || '#FF3B30', naranja = theme.orange || '#FF9500';
  const celda = (r, key, actual) => <CeldaMes venta={r.selloutMes?.[key]} inv={r.invMes?.[key]} ritmo={refs.get(r.sku)?.ritmo} actual={actual} apilada={apilar} />;
  const fmtArribo = (a) => (a?.fecha ? `${fechaCorta(a.fecha)} · ${int(a.piezas)}${apilar ? '' : ' pz'}` : '—');

  const columnas = [
    { key: 'sku', label: 'SKU', align: 'left', width: 96, sort: true, mono: true, render: (r) => <span style={{ ...mono, fontWeight: 600, color: r.sku in propuesta ? accent : theme.text }}>{r.sku}</span> },
    { key: 'descripcion', label: 'Descripción', align: 'left', maxWidth: nivelCompacto >= 3 ? 112 : nivelCompacto ? 170 : 260, sort: true, render: (r) => <span title={r.descripcion}>{r.descripcion || '—'}</span> },
    { key: 'familia', label: 'Familia', align: 'left', width: 100, sort: true, render: (r) => <span style={{ color: theme.textMuted, fontSize: 10.5 }}>{r.familia || '—'}{r.rdmp ? <Pill tone={roadmapTone(r.rdmp)} size="xs" style={{ marginLeft: 5 }}>{r.rdmp}</Pill> : null}</span> },
    { key: 'invCliente', label: 'Inv cli', width: apilar ? 52 : 70, sort: true, render: (r) => {
      // Piezas en el cliente y, pegado, los días que le duran contra su objetivo (60 d; Digitalife 90): rojo < la mitad · naranja < objetivo.
      const x = refs.get(r.sku); const t = tonoDias(x?.dias, objetivo);
      const col = t === 'red' ? rojo : t === 'orange' ? naranja : theme.textMuted;
      return enLinea(<span style={{ color: t === 'red' ? col : theme.text, fontWeight: t === 'red' ? 600 : 400 }}>{x?.dias != null || r.invCliente ? int(N(r.invCliente)) : '—'}</span>,
        x?.dias != null ? <span style={{ color: col }}>{x.dias > 999 ? '+999 d' : `${int(x.dias)} d`}</span> : null, `${x?.porQue || ''} · objetivo ${objetivo} d`, true);
    } },
    ...[2, 1, 0].map((idx) => ({ key: `m${idx}`, label: mesLbl(mesesKeys[idx]), width: apilar ? 42 : 58, render: (r) => celda(r, mesesKeys[idx], false) })),
    ...(mesActualKey ? [{ key: 'mAct', label: `${mesLbl(mesActualKey)}·`, width: apilar ? 42 : 58, render: (r) => celda(r, mesActualKey, true) }] : []),
    // Promedio mensual: 3 meses cerrados + el mes corriente (Fernando, 2026-12-08: «me ayuda mucho a elegir»). Ordenable.
    { key: 'prom', label: '⌀ mes', title: 'Promedio mensual de sell out: los 3 meses cerrados + el mes corriente, entre los meses que han corrido (el mes en curso cuenta por la parte ya cargada)', width: apilar ? 40 : 52, sort: true, bold: true,
      render: (r) => { const v = Math.round(N(refs.get(r.sku)?.prom)); return v > 0 ? <span style={{ ...mono, fontWeight: 600 }}>{int(v)}</span> : <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>; } },
    { key: 'invActeck', label: nivelCompacto >= 2 ? 'Inv Ack' : 'Inv Ack · disp', title: 'Inventario en almacenes comerciales y, en chico, lo disponible para vender', width: apilar ? 58 : 92, sort: true, render: (r) => enLinea(muted(r.invActeck),
      r.invActeck || r.dispActeck ? <span style={{ color: N(r.dispActeck) > 0 ? theme.textMuted : rojo }}>{int(N(r.dispActeck))}</span> : null,
      `${int(N(r.invActeck))} pz en almacenes comerciales · ${int(N(r.dispActeck))} disponibles para vender`, true) },
    { key: 'arribo', label: 'Llega', width: apilar ? 82 : 96, render: (r) => (r.arribo?.fecha ? <span title={`${r.arribo.po ? `${r.arribo.po} · ` : ''}${r.arribo.estatus ? String(r.arribo.estatus).toLowerCase() + ' · ' : ''}${int(r.arribo.total)} pz en camino en total`} style={{ ...mono, fontSize: 10.5, color: theme.textMuted, whiteSpace: 'nowrap' }}>{fmtArribo(r.arribo)}</span> : <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>) },
    { key: 'spiff', label: 'SPIFF', width: 60, sort: true, render: (r) => (r.spiff > 0 ? <Pill tone="yellow" size="xs">${r.spiff}/pz</Pill> : <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>) },
    { key: 'piezas', label: 'Piezas', width: 104, render: (r) => (r.sku in propuesta ? (() => {
      // Pegado al campo, en chico, en cuántos días queda el cliente con estas piezas (referencia discreta).
      const d = diasCon(r, propuesta[r.sku].piezas, refOpts);
      return enLinea(<CampoNumero alto={20} ancho={54} value={propuesta[r.sku].piezas} onChange={(n) => editarSku(r.sku, { piezas: n ?? 0 })} acento invalido={!(Number(propuesta[r.sku].piezas) > 0)} ariaLabel={`Piezas de ${r.sku}`} />,
        d != null ? <span style={{ color: theme.textMuted }}>→ {d > 999 ? '+999' : int(d)} d</span> : null, d != null ? `Con estas piezas el cliente queda en ${int(d)} días (objetivo ${objetivo})` : undefined);
    })() : (
      <CampoNumero alto={20} ancho={54} value={piezasPrevias[r.sku] ?? null} placeholder={refs.get(r.sku)?.faltan ? String(int(refs.get(r.sku).faltan)) : ''}
        onChange={(n) => setPiezasPrevias((prev) => ({ ...prev, [r.sku]: n }))}
        onEnter={() => toggleSku(r.sku)}
        title="Piezas a proponer: escribe la cantidad y marca la fila (Enter también la agrega). En gris, lo que le falta para su objetivo de días." ariaLabel={`Piezas a proponer de ${r.sku}`} />
    )) },
    { key: 'precio', label: 'Precio', align: 'left', width: nivelCompacto >= 3 ? 138 : nivelCompacto ? 150 : 168, render: (r) => {
      if (r.sku in propuesta) return <PrecioPicker r={r} val={propuesta[r.sku]} onChange={(patch) => editarSku(r.sku, patch)} />;
      // Sin marcar: el porqué de la cuenta, en una línea (vende · tiene · le faltan).
      const x = refs.get(r.sku);
      return <span title={x?.porQue} style={{ fontSize: 10, color: x?.faltan > 0 ? theme.text : (theme.textSubtle || theme.textMuted), whiteSpace: 'nowrap' }}>{x?.mini || x?.porQue || 'Marcar para editar'}</span>;
    } },
    { key: 'total', label: 'Total', width: 88, bold: true, render: (r) => (r.sku in propuesta ? money(N(propuesta[r.sku].piezas) * N(propuesta[r.sku].precio)) : <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>) },
    { key: 'sel', label: '', align: 'center', width: 36, render: (r) => {
      const sel = r.sku in propuesta;
      return <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, borderRadius: 999, background: sel ? accent : 'transparent', border: `1.5px solid ${sel ? accent : (theme.borderStrong || theme.border)}`, color: '#FFF' }}>{sel && <Check size={11} strokeWidth={3} />}</span>;
    } },
  ];

  // ── Renglón del Duo ── lo que hace falta para decidir y capturar, sin moverse de lado:
  //   Producto (SKU y, debajo, la descripción) · Inv cli (piezas y días) · venta de cada mes con su inventario ·
  //   Inv Ack (total y disponible; en vertical, si no hay disponible, cuándo llega) · Llega (sólo en horizontal) ·
  //   Piezas (y en cuántos días queda) · Precio (y su lista) · Total (sólo en horizontal) · ✓.
  // Fuera: familia, roadmap y SPIFF (siguen en los filtros y en Revisar).
  const porKey = Object.fromEntries(columnas.map((c) => [c.key, c]));
  const tenue = theme.textSubtle || theme.textMuted;
  const columnasDuo = !duo ? null : [
    { key: 'sku', label: 'Producto', align: 'left', maxWidth: duoAngosto ? 150 : 250, sort: true, render: (r) => (
      <span style={{ display: 'block', lineHeight: 1.2 }}>
        <span style={{ display: 'block', ...mono, fontWeight: 600, color: r.sku in propuesta ? accent : theme.text }}>{r.sku}</span>
        <span style={{ display: 'block', fontFamily: TYPO.fontText, fontSize: 10, color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.descripcion || '—'}</span>
      </span>
    ) },
    porKey.invCliente,
    ...['m2', 'm1', 'm0', 'mAct', 'prom'].map((k) => porKey[k]).filter(Boolean),
    { ...porKey.invActeck, render: (r) => {
      const sinDisp = !(N(r.dispActeck) > 0);
      const llega = duoAngosto && sinDisp && r.arribo?.fecha;
      return enLinea(muted(r.invActeck),
        llega ? <span style={{ color: naranja }}>llega {fechaCorta(r.arribo.fecha)}</span>
          : r.invActeck || r.dispActeck ? <span style={{ color: sinDisp ? rojo : theme.textMuted }}>{int(N(r.dispActeck))}</span> : null,
        `${int(N(r.invActeck))} pz en almacenes comerciales · ${int(N(r.dispActeck))} disponibles para vender${r.arribo?.fecha ? ` · llega ${fmtArribo(r.arribo)}` : ''}`, true);
    } },
    ...(duoAngosto ? [] : [porKey.arribo]),
    { key: 'piezas', label: 'Piezas', width: 64, render: (r) => {
      if (r.sku in propuesta) {
        const d = diasCon(r, propuesta[r.sku].piezas, refOpts);
        return enLinea(<CampoNumero alto={28} ancho={56} value={propuesta[r.sku].piezas} onChange={(n) => editarSku(r.sku, { piezas: n ?? 0 })} acento invalido={!(Number(propuesta[r.sku].piezas) > 0)} ariaLabel={`Piezas de ${r.sku}`} />,
          d != null ? <span style={{ color: theme.textMuted }}>→ {d > 999 ? '+999' : int(d)} d</span> : null, undefined, true);
      }
      return <CampoNumero alto={28} ancho={56} value={piezasPrevias[r.sku] ?? null} placeholder={refs.get(r.sku)?.faltan ? String(int(refs.get(r.sku).faltan)) : ''}
        onChange={(n) => setPiezasPrevias((prev) => ({ ...prev, [r.sku]: n }))} onEnter={() => toggleSku(r.sku)} ariaLabel={`Piezas a proponer de ${r.sku}`} />;
    } },
    { key: 'precio', label: 'Precio', align: 'left', width: 74, render: (r) => {
      if (r.sku in propuesta) return <PrecioPicker apilado r={r} val={propuesta[r.sku]} onChange={(patch) => editarSku(r.sku, patch)} />;
      // Sin marcar: a qué ritmo vende y cuánto le falta para su objetivo (lo mismo que sale en gris en Piezas).
      const x = refs.get(r.sku);
      if (!(x?.ritmo > 0)) return <span style={{ fontSize: 10, color: tenue }}>sin venta</span>;
      return (
        <span style={{ display: 'inline-flex', flexDirection: 'column', lineHeight: 1.2, whiteSpace: 'nowrap', fontSize: 10 }}>
          <span style={{ color: theme.text }}>{int(Math.round(x.ritmo))}/mes</span>
          <span style={{ color: x.faltan > 0 ? theme.textMuted : tenue }}>{x.faltan > 0 ? `faltan ${int(x.faltan)}` : 'ya cubre'}</span>
        </span>
      );
    } },
    // Anchos al ras de lo que ocupan: lo que sobre es para la descripción.
    // Sin «Total» en el Duo desde que entró «⌀ mes» (2026-12-08): no cabían las dos; el total por línea está en «Ver líneas».
    { ...porKey.sel, width: 30 },
  ];

  const grupos = [
    { id: 'marca', label: 'Marca', opciones: facetas.marca.filter((o) => o.n > 0 || f.marca.has(o.id)).slice(0, 10), sel: f.marca },
    { id: 'familia', label: 'Familia', opciones: facetas.familia.filter((o) => o.n > 0 || f.familia.has(o.id)).slice(0, 14), sel: f.familia },
    { id: 'roadmap', label: 'Roadmap', opciones: facetas.roadmap.filter((o) => o.n > 0 || f.roadmap.has(o.id)).map((o) => ({ ...o, tone: roadmapTone(o.id) })), sel: f.roadmap },
  ];
  const toggles = [
    { id: 'soloStock', label: 'Con stock', on: f.soloStock, n: facetas.stock },
    { id: 'soloSellout', label: 'Con sell-out reciente', on: f.soloSellout, n: facetas.sellout },
    { id: 'soloSpiff', label: 'Con SPIFF', on: f.soloSpiff, n: facetas.spiff },
  ];
  const warnings = contexto?.warnings || [];

  return (
    <div data-stagger style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Boton icon={ArrowLeft} onClick={onBack} title="Guarda el borrador y regresa a Propuestas">Propuestas</Boton>
        {onActualizar && <Boton icon={RefreshCw} onClick={onActualizar} title="Vuelve a traer sell out, inventario del cliente, precios e inventario de Acteck (por si acabas de cargar un reporte)">Actualizar datos</Boton>}
        <span style={{ width: 26, height: 26, borderRadius: 8, background: cliCol, color: '#FFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: TYPO.fontDisplay, fontWeight: 600, fontSize: 11 }}>{cliente.iniciales}</span>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 14, fontWeight: 600, letterSpacing: '-0.02em', color: theme.text }}>Propuesta {cliente.label} ·</span>
        <input type="text" value={nombre || ''} onChange={(e) => setNombre?.(e.target.value)} placeholder="Nombre de la propuesta (obligatorio para enviar)" aria-label="Nombre de la propuesta"
          style={{ height: 28, background: 'rgba(120,120,128,0.18)', border: 0, borderRadius: 9, padding: '0 10px', fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.01em', color: accent, minWidth: 260, maxWidth: 340, outline: 'none' }} />
        {folio && <Pill tone="gray" size="xs" title="Folio automático (referencia)">{folio}</Pill>}
      </div>

      <Cifras cols={5} cifras={[
        { pro: true, eti: `Armador · ${int(skus.length)} SKUs disponibles · ${propuestaLista.length} en la propuesta`, v: <Monto v={totalPropuesta > 0 ? totalPropuesta : 0} />, sub: `${propuestaLista.length} SKUs · ${int(piezasTotal)} pz`,
          nota: `Nada se marca solo. Ves la venta mes a mes, lo que tiene el cliente y los días que le duran contra su objetivo de ${objetivo} días; en gris, las piezas que le faltan para llegar.`,
          extra: warnings.length > 0 ? (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              {warnings.map((w, i) => <PillHero key={i} tipo={w.tipo} title={`${w.msg} · Ir a Actualización de datos`} onClick={w.pagina ? () => irAlImportador(w.pagina) : undefined}>{w.titulo}</PillHero>)}
            </div>
          ) : null },
        ...(contexto ? [
          { eti: `Cuota ${MES_LABEL[MES_ACTUAL.mes - 1]}`, v: <Monto v={contexto.cuota} />, sub: contexto.cuota > 0 ? 'meta del mes' : 'sin capturar' },
          { eti: 'Facturado', v: <Monto v={contexto.facturado} />, sub: `${cuotaPct}% de la cuota` },
          { eti: 'Días', v: `${contexto.diasRestantes}d`, sub: 'hasta corte' },
        ] : []),
      ]} />

      {/* Catálogo a todo lo ancho y más alto; «Mi propuesta» es una franja de una línea arriba (2026-12-01). */}
      <MiPropuesta compacta cliente={cliente} propuestaLista={propuestaLista} totalPropuesta={totalPropuesta} piezasTotal={piezasTotal}
          spiffTotal={spiffTotal} spiffSkusCount={spiffSkusCount} spiffDisponiblesCount={spiffDisponiblesCount}
          margenProm={margenProm} gap={contexto?.gap} cuota={contexto?.cuota} sensible={sensible} autosave={autosave} onGuardar={onGuardar} onRevisar={onRevisar} onQuitar={quitarSku} onVaciar={vaciar} onEditar={editarSku}
          proyectoMes={proyectoMes} mesSugerido={mesSugerido} onMandarProyectos={onMandarProyectos} />
      <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10, alignItems: 'start' }}>
        <div ref={catalogoRef} style={{ minWidth: 0 }}>
        <Panel padding="0" titulo="Catálogo" meta={`${int(filtrados.length)} de ${int(skus.length)} SKUs · ${propuestaLista.length} seleccionados`}
          acciones={<BuscadorEntiende value={busqueda} onChange={setBusqueda} resultados={int(filtrados.length)} categorias={categorias} placeholder={'Buscar: AC-93, monitor 27", balam, mouse inalámbrico…'} width={380} />}>
          <div style={{ padding: '8px 12px', borderBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Filtros grupos={grupos} toggles={toggles} onToggle={toggleGrupo} onToggleFlag={toggleFlag} onLimpiar={limpiar} activos={nActivos(f) + (busqueda ? 1 : 0)} />
              {listasDisponibles.length > 0 && (
                <label style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: TYPO.fontDisplay, fontSize: 11, color: theme.textMuted }} title="Se aplica a todas las líneas de la propuesta y a las que agregues después; cada línea puede seguir cambiándola">
                  Lista para toda la propuesta
                  <select value={listaGlobal} onChange={(e) => aplicarLista(e.target.value)} style={{ height: 26, borderRadius: 8, border: `1px solid ${listaGlobal ? accent : theme.border}`, background: theme.bg, color: theme.text, fontFamily: TYPO.fontDisplay, fontSize: 11, padding: '0 8px' }}>
                    <option value="">Por SKU (primera lista)</option>
                    {listasDisponibles.map((k) => <option key={k} value={k}>{listaShort(k)} · {k}</option>)}
                  </select>
                </label>
              )}
            </div>
          </div>
          <div style={{ padding: 0 }}>
            {/* `key`: al girar el Duo cambian las columnas; la tabla se vuelve a medir desde cero (si no, el recorte de la descripción se quedaba con la medida del giro). */}
            <TablaCompacta key={duo ? (duoAngosto ? 'duo-v' : 'duo-h') : 'web'} dense columnas={columnasDuo || columnas.filter((c) => nivelCompacto === 0 || !(c.key === 'spiff' || (nivelCompacto >= 2 && c.key === 'familia') || (nivelCompacto >= 3 && c.key === 'total')))} filas={filtrados.slice(0, LIMITE)} rowKey={(r) => r.sku} orden={orden} onSort={onSort}
              onRowClick={(r) => toggleSku(r.sku)} maxHeight="calc(100vh - 250px)" vacio="Ningún SKU coincide con la búsqueda y los filtros."
              rowStyle={(r) => (r.sku in propuesta ? { background: `${accent}${theme.mode === 'dark' ? '1F' : '0D'}` } : null)} />
            {filtrados.length > LIMITE && <div style={{ padding: 10, textAlign: 'center', fontSize: 11, color: theme.textMuted }}>Mostrando {LIMITE} de {int(filtrados.length)} · afina la búsqueda o los filtros</div>}
          </div>
        </Panel>
        </div>
      </div>
    </div>
  );
}
