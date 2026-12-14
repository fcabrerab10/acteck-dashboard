// Inventario global · V3. Hero narrativo → 4 KpiCard → tabla de SKUs (buscador por
// palabras + pills de filtro facetadas, canasta para compartir, drill por SKU con el
// desglose por almacén) → Próximos arribos → Apartado por SKU → Fuera de venta →
// Tendencia (histórico diario) → secundario plegable (CEDIS / estatus / tipos).
// Regla de ancho: la tabla principal cabe en su tarjeta (9 columnas, marca dentro de la
// descripción, almacenes en el drill); nada de scroll horizontal.
// Datos: inventario/useInventarioDatos.js · filtros: inventario/filtros.js · compartir: inventario/compartir.js.
// Sensible (permisos.puedeVerSensible): sin él la pantalla se lee en piezas y días; nada de $ a costo.
import React, { useMemo, useRef, useState } from 'react';
import { ChevronRight, Share2, FileSpreadsheet, MessageCircle } from 'lucide-react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import SinAcceso from '../../components/SinAcceso';
import ExportMenu from '../../components/ExportMenu';
import FrescuraPill from '../../components/FrescuraPill';
import { usePerfil } from '../../lib/perfilContext';
import { puedeVerPestanaGlobal, puedeVerSensible } from '../../lib/permisos';
import { Pill, Segmented, TablaCompacta, Panel, Boton, Filtros, SkeletonPantalla, toast, elevation, AccionesCabecera, ControlesCabecera, useEnCabecera } from '../../components/kit';
import { SinLineasCtx } from '../../components/kit/Panel';
import { MontoAuto } from '../../components/kit/Monto';
import { EASE, DUR } from '../../lib/motion';
import { inventarioDesdeVista, tooltip } from '../../lib/medidas';
import useInventarioDatos from './inventario/useInventarioDatos';
import { agregarSkus } from './inventario/agregar';
import SkuDrillDown from './inventario/SkuDrillDown';
import ExcelClienteHoja from './inventario/ExcelClienteHoja';
import BuscadorEntiende from './sellin/BuscadorEntiende';
import { useQuery } from '@tanstack/react-query';
import { fetchAll } from '../../lib/queries';
import { mixesInventario } from './inventario/calculoEmpresa';
import { InventarioAnual, ComposicionPay, DistribucionCompacta } from './inventario/BloquesV5';
import { interpretarBusqueda } from '../../lib/buscarSku';
import CompartirHoja from './inventario/CompartirHoja';
import { FILTROS_VACIOS, ESTADOS, pasaTodos, facetas as calcularFacetas, nActivos as contarActivos } from './inventario/filtros';
import {
  CEDIS_CORTO, CEDIS_LISTA, ALMACENES_GRID, shortAlmacen, N,
  fmtCompact, fmtInt, fmtFechaCorta, tonoCobertura, tokensBusqueda,
} from './inventario/constantes';

const MAX_FILAS = 300;
const MAX_MENSAJE = 30; // SKUs que caben en un mensaje; más que eso se manda en Excel
// Detalle por SKU (v5): piezas por almacén comercial. Web = Mercado Libre + e-commerce; Otros = el resto.
const GRUPOS_ALM = [{ id: 'gdl', label: 'GDL', alms: [1] }, { id: 'mex', label: 'México', alms: [3] }, { id: 'col', label: 'Colotlán', alms: [2] }, { id: 'web', label: 'Web', alms: [9, 71] }];
const EN_GRUPO = new Set(GRUPOS_ALM.flatMap((g) => g.alms));
const pzGrupo = (r, id) => {
  if (id === 'otros') return Object.keys(r.byAlm).reduce((s, a) => (EN_GRUPO.has(Number(a)) ? s : s + (r.byAlm[a]?.pz || 0)), 0);
  return GRUPOS_ALM.find((g) => g.id === id).alms.reduce((s, a) => s + (r.byAlm[a]?.pz || 0), 0);
};

export default function InventarioGlobal() {
  const perfil = usePerfil();
  if (!puedeVerPestanaGlobal(perfil, 'inventario_global')) {
    return <SinAcceso motivo="No tienes acceso a Inventario." />;
  }
  return <InventarioGlobalPantalla sensible={puedeVerSensible(perfil)} />;
}

function InventarioGlobalPantalla({ sensible }) {
  const { theme } = useTheme();
  const enCabecera = useEnCabecera(); // con cabecera común, selectores y Exportar suben ahí
  const rootRef = useRef(null); // raíz para exportar PDF
  const { filas, loading, enriqueciendo, descripciones, transito, leadTime, demanda, medidas, cargarTodas, cargandoTodas } = useInventarioDatos();
  // Medidas oficiales del director: Inv Actual, Dias de Inv, Inv Total, Costo Promedio.
  // Mandan en el hero; el resto de la pantalla (facetas por CEDIS/almacén, cobertura
  // por SKU en piezas) sigue calculándose sobre el detalle, ya filtrado con la MISMA
  // regla (`en_inv_actual`), así que la suma cuadra al peso.
  const med = useMemo(() => inventarioDesdeVista(medidas), [medidas]);
  // Inventario al cierre por mes (foto diaria): completa el comparativo anual donde el libro de los consultores no llega.
  const { data: cvMes = [] } = useQuery({ queryKey: ['inventario', 'cv_mes', 'serie'], staleTime: 5 * 60 * 1000, queryFn: () => fetchAll('v_inventario_cv_mes', 'anio,mes,fecha_cierre,inv_cierre_mes,inv_cierre_mes_piezas,cv_ultimos_3_meses,costo_venta_neta,piezas_venta_neta', (q) => q.gte('anio', new Date().getFullYear() - 2)).catch(() => []) });

  // Alcance
  const [soloComerciales, setSoloComerciales] = useState(true);
  const [cedisFiltro, setCedisFiltro] = useState('TODOS');
  // Filtros de tabla (pills facetadas) + buscador
  const [busqueda, setBusqueda] = useState('');
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [orden, setOrden] = useState({ col: null, dir: 'asc' }); // sin columna = orden del roadmap
  const [skuAbierto, setSkuAbierto] = useState(null);
  const [exportando, setExportando] = useState(false);
  // Compartir inventario y tránsito: mensaje (lista de SKUs abierta en la hoja) o Excel para cliente con lo filtrado
  const [compartirSkus, setCompartirSkus] = useState(null);
  const [excelCliente, setExcelCliente] = useState(false);
  const [menuCompartir, setMenuCompartir] = useState(false);

  const categorias = useMemo(() => [...new Set(filas.map((r) => r.categoria).filter(Boolean))], [filas]);
  const f = useMemo(() => ({ ...filtros, tokens: tokensBusqueda(busqueda), interp: interpretarBusqueda(busqueda, { categorias }) }), [filtros, busqueda, categorias]);

  // ── Filas efectivas según alcance ──
  // `en_inv_actual` = regla de [Inv Actual] resuelta en Postgres. Antes esto era
  // un Set de 15 almacenes mantenido a mano en constantes.js que se desincronizaba
  // de almacenes_config y no aplicaba el filtro de Rama = PRODUCTO.
  const filasAlcance = useMemo(() => filas.filter((r) => r.cedis && (!soloComerciales || r.en_inv_actual === true)), [filas, soloComerciales]);
  const filasEfectivas = useMemo(() => (cedisFiltro === 'TODOS' ? filasAlcance : filasAlcance.filter((r) => r.cedis === cedisFiltro)), [filasAlcance, cedisFiltro]);

  // 2026-11-18 (del celular): composición por categoría · marca · almacén del alcance elegido (mismo motor).
  const mixes = useMemo(() => mixesInventario(filasEfectivas.map((r) => ({ ...r, almacen_nombre: r.almacen_nombre || shortAlmacen(Number(r.no_almacen)) })), descripciones, { sensible }), [filasEfectivas, descripciones, sensible]);

  const porCedis = useMemo(() => {
    const m = new Map();
    filasEfectivas.forEach((r) => {
      if (!m.has(r.cedis)) m.set(r.cedis, { cedis: r.cedis, valor: 0, piezas: 0, skus: new Set(), almacenes: new Set() });
      const it = m.get(r.cedis);
      it.valor += N(r.costoinventario); it.piezas += N(r.inventario);
      if (r.articulo) it.skus.add(r.articulo);
      it.almacenes.add(r.no_almacen);
    });
    const total = Array.from(m.values()).reduce((s, x) => s + (sensible ? x.valor : x.piezas), 0);
    return Array.from(m.values()).map((it) => ({ ...it, skus: it.skus.size, almacenes: it.almacenes.size, share: total > 0 ? ((sensible ? it.valor : it.piezas) / total) * 100 : 0 })).sort((a, b) => (sensible ? b.valor - a.valor : b.piezas - a.piezas));
  }, [filasEfectivas, sensible]);

  // ── SKU × almacén enriquecido: con el CEDIS elegido (pantalla) y sin él (conteo de la pill CEDIS) ──
  const ctx = useMemo(() => ({ descripciones, transito, leadTime, demanda }), [descripciones, transito, leadTime, demanda]);
  const skuRowsTodos = useMemo(() => agregarSkus(filasAlcance, ctx), [filasAlcance, ctx]);
  const skuRows = useMemo(() => (cedisFiltro === 'TODOS' ? skuRowsTodos : agregarSkus(filasEfectivas, ctx)), [skuRowsTodos, filasEfectivas, cedisFiltro, ctx]);

  // Universo = alcance + marca/familia/roadmap (hero y KPIs se calculan aquí; ignora búsqueda, estado, stock y tránsito)
  const fUniverso = useMemo(() => ({ ...f, tokens: [], estado: new Set(), soloStock: false, soloTransito: false }), [f]);
  const universo = useMemo(() => skuRows.filter((r) => pasaTodos(r, fUniverso, null)), [skuRows, fUniverso]);

  const resumen = useMemo(() => {
    const conStock = universo.filter((r) => r.tieneStock);
    const agotados = universo.filter((r) => r.agotado);
    const criticos = universo.filter((r) => r.critico);
    const sobre = universo.filter((r) => r.sobrestock);
    const enTransito = universo.filter((r) => r.transitoPz > 0);
    const riesgo = universo.filter((r) => r.riesgo);
    let pzCob = 0, demDia = 0;
    universo.forEach((r) => { if (r.demandaMes > 0) { pzCob += r.totalPz; demDia += r.demandaMes / 30; } });
    const cobertura = demDia > 0 ? pzCob / demDia : null;
    const transitoValor = enTransito.reduce((s, r) => s + r.transitoValor, 0);
    const transitoPz = enTransito.reduce((s, r) => s + r.transitoPz, 0);
    const transitoPos = new Set(enTransito.flatMap((r) => r.transito.pos.map((p) => p.po))).size;
    const transitoEta = enTransito.reduce((m, r) => (r.transitoEta && (!m || r.transitoEta < m) ? r.transitoEta : m), null);
    const valorSobre = sobre.reduce((s, r) => s + r.valor, 0);
    const piezasSobre = sobre.reduce((s, r) => s + r.totalPz, 0);
    const demandaPerdida = agotados.reduce((s, r) => s + r.demandaMes, 0);
    const conLt = universo.filter((r) => r.leadTime && r.leadTime.muestras > 0);
    const ltPond = conLt.reduce((s, r) => s + r.leadTime.dias * r.leadTime.muestras, 0) / (conLt.reduce((s, r) => s + r.leadTime.muestras, 0) || 1);
    const ltMin = conLt.length ? Math.min(...conLt.map((r) => r.leadTime.min)) : null;
    const ltMax = conLt.length ? Math.max(...conLt.map((r) => r.leadTime.max)) : null;
    const valor = universo.reduce((s, r) => s + r.valor, 0);
    const piezas = universo.reduce((s, r) => s + r.totalPz, 0);
    const reservado = universo.reduce((s, r) => s + r.totalRes, 0);
    const valorReservado = universo.reduce((s, r) => s + N(r.valorRes), 0);
    return {
      valor, piezas, nSkus: universo.length, conStock: conStock.length,
      agotados: agotados.length, criticos: criticos.length, sanos: universo.filter((r) => r.estado === 'Sana').length, sobrestock: sobre.length, enTransito: enTransito.length, riesgo: riesgo.length,
      cobertura, demDia, transitoValor, transitoPz, transitoPos, transitoEta, valorSobre, piezasSobre, demandaPerdida,
      leadTime: conLt.length ? ltPond : null, ltMin, ltMax, nLt: conLt.length,
      reservado, valorReservado, disponible: piezas - reservado, valorDisponible: Math.max(0, valor - valorReservado),
      pctReservado: piezas > 0 ? (reservado / piezas) * 100 : 0,
    };
  }, [universo]);

  // ── Tabla: todos los filtros + orden (el orden no cambia: valor desc por defecto) ──
  const filasTabla = useMemo(() => {
    const arr = skuRows.filter((r) => pasaTodos(r, f, null));
    const { col, dir } = orden;
    if (!col) {
      const pos = (r) => descripciones.get(r.sku)?.orden ?? 1e9;
      return [...arr].sort((a, b) => (pos(a) - pos(b)) || String(a.sku).localeCompare(String(b.sku)));
    }
    const sgn = dir === 'asc' ? 1 : -1;
    const get = (r) => {
      if (col.startsWith('g_')) return pzGrupo(r, col.slice(2));
      if (col === 'coberturaDias') return r.coberturaDias == null ? (r.tieneStock ? Infinity : -1) : r.coberturaDias;
      return r[col];
    };
    return [...arr].sort((a, b) => {
      const va = get(a), vb = get(b);
      if (typeof va === 'string' || typeof vb === 'string') return sgn * String(va || '').localeCompare(String(vb || ''), 'es');
      if (va === vb) return b.valor - a.valor;
      return sgn * ((va ?? -Infinity) - (vb ?? -Infinity));
    });
  }, [skuRows, f, orden, descripciones]);

  // Facetas (conteos con los demás filtros aplicados) y conteo por CEDIS (sobre todos los CEDIS)
  const facetas = useMemo(() => calcularFacetas(skuRows, f), [skuRows, f]);
  const cedisConteo = useMemo(() => {
    const m = new Map();
    skuRowsTodos.forEach((r) => { if (!pasaTodos(r, f, null)) return; r.cedisSet.forEach((c) => m.set(c, (m.get(c) || 0) + 1)); });
    return m;
  }, [skuRowsTodos, f]);

  const totales = useMemo(() => {
    const t = { totalPz: 0, totalDisp: 0, totalRes: 0, transitoPz: 0, valor: 0 };
    let pzCob = 0, demDia = 0;
    filasTabla.forEach((r) => {
      t.totalPz += r.totalPz; t.totalDisp += r.totalDisp; t.totalRes += r.totalRes; t.transitoPz += r.transitoPz; t.valor += r.valor;
      if (r.demandaMes > 0) { pzCob += r.totalPz; demDia += r.demandaMes / 30; }
    });
    t.coberturaDias = demDia > 0 ? pzCob / demDia : null;
    return t;
  }, [filasTabla]);

  // Grupos del componente de filtros del kit (un botón por grupo). CEDIS es de valor único
  // ('TODOS' = ninguno) y acota TODA la pantalla, no sólo la tabla.
  const gruposFiltro = useMemo(() => [
    { id: 'estado', label: 'Estado', seleccion: filtros.estado, opciones: ESTADOS.map((e) => ({ id: e.id, label: e.label, tone: e.tone, title: e.title, n: facetas.estado.get(e.id)?.n || 0 })) },
    { id: 'cedis', label: 'CEDIS', multiple: false, seleccion: cedisFiltro === 'TODOS' ? null : cedisFiltro, opciones: CEDIS_LISTA.map((c) => ({ id: c, label: CEDIS_CORTO[c] || c, n: cedisConteo.get(c) || 0, title: 'Acota toda la pantalla (hero, KPIs y tabla) a ese CEDIS' })) },
    { id: 'marca', label: 'Marca', seleccion: filtros.marca, opciones: facetas.marca },
    { id: 'familia', label: 'Familia', seleccion: filtros.familia, opciones: facetas.familia },
    { id: 'roadmap', label: 'Roadmap', seleccion: filtros.roadmap, opciones: facetas.roadmap },
  ], [filtros, facetas, cedisFiltro, cedisConteo]);
  const onToggleGrupo = (grupo, id) => (grupo === 'cedis' ? setCedisFiltro((c) => (c === id ? 'TODOS' : id)) : toggleFiltro(grupo, id));

  const nFiltrosActivos = contarActivos(filtros) + (cedisFiltro !== 'TODOS' ? 1 : 0);
  const limpiarFiltros = () => { setFiltros(FILTROS_VACIOS()); setCedisFiltro('TODOS'); setBusqueda(''); };
  const toggleFiltro = (grupo, id) => setFiltros((prev) => { const next = new Set(prev[grupo]); if (next.has(id)) next.delete(id); else next.add(id); return { ...prev, [grupo]: next }; });
  const soloEstado = (id) => setFiltros((prev) => ({ ...prev, estado: prev.estado.size === 1 && prev.estado.has(id) ? new Set() : new Set([id]) }));
  const onSort = (col) => setOrden((o) => (o.col === col ? { col, dir: o.dir === 'desc' ? 'asc' : 'desc' } : { col, dir: col === 'sku' || col === 'descripcion' || col === 'marca' ? 'asc' : 'desc' }));

  const porSku = useMemo(() => new Map(skuRowsTodos.map((r) => [r.sku, r])), [skuRowsTodos]);
  const filasCompartir = useMemo(() => (compartirSkus || []).map((s) => porSku.get(s)).filter(Boolean), [compartirSkus, porSku]);

  // ── Export Excel (respeta filtros y orden aplicados; sin $ si no hay permiso sensible) ──
  const handleExport = async () => {
    setExportando(true);
    try {
      const XLSX = await import('xlsx-js-style');
      const rows = filasTabla.map((r) => {
        const base = { Marca: r.marca || '', SKU: r.sku, Descripción: r.descripcion || '', Familia: r.familia || '', Categoría: r.categoria || '', Roadmap: r.rdmp || '' };
        for (const a of ALMACENES_GRID) base[shortAlmacen(a)] = Number(r.byAlm[a]?.pz || 0);
        base['Total pz'] = Number(r.totalPz || 0);
        base['Disponible'] = Number(r.totalDisp || 0);
        base['Reservado'] = Number(r.totalRes || 0);
        base['Tránsito pz'] = Number(r.transitoPz || 0);
        base['ETA tránsito'] = r.transitoEta || '';
        base['Demanda pz/mes'] = Math.round(r.demandaMes || 0);
        base['Cobertura días'] = r.coberturaDias == null ? '' : Math.round(r.coberturaDias);
        base['Estado'] = r.riesgo ? 'Riesgo' : r.estado || '';
        base['Lead time días'] = r.leadTime ? r.leadTime.dias : '';
        if (sensible) { base['Costo promedio'] = Number(r.costo || 0); base['Valor'] = Number(r.valor || 0); }
        return base;
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      const header = Object.keys(rows[0] || { SKU: '' });
      ws['!cols'] = header.map((h) => ({ wch: h === 'Descripción' ? 46 : h === 'Familia' || h === 'Categoría' ? 18 : 13 }));
      header.forEach((h, i) => {
        const cell = ws[XLSX.utils.encode_cell({ r: 0, c: i })];
        if (cell) cell.s = { font: { bold: true, sz: 11, color: { rgb: 'FFFFFFFF' } }, fill: { fgColor: { rgb: 'FF007AFF' } }, alignment: { vertical: 'center', horizontal: 'left' } };
      });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Inventario');
      const now = new Date();
      const filename = `Inventario ${String(now.getDate()).padStart(2, '0')} ${String(now.getMonth() + 1).padStart(2, '0')} ${now.getFullYear()}.xlsx`;
      XLSX.writeFile(wb, filename);
      toast.ok(`Excel generado · ${fmtInt(rows.length)} SKUs`);
    } catch (e) {
      console.error('Export inventario error:', e);
      toast.error('No se pudo exportar el Excel: ' + (e.message || 'desconocido'));
    } finally {
      setExportando(false);
    }
  };

  if (loading) {
    return <div style={{ padding: '10px 6px', background: theme.bg, minHeight: '100%' }}><SkeletonPantalla pantalla="inventarioGlobal" /></div>;
  }
  if (filas.length === 0) {
    return (
      <div style={{ padding: '10px 6px', background: theme.bg, minHeight: '100%' }}>
        <Panel titulo="Inventario" meta="sin datos">
          <p style={{ margin: 0, fontSize: 12.5, color: theme.textMuted, fontFamily: TYPO.fontText }}>No hay datos de inventario. El puente SQL (Mac mini) lo carga cada hora; revisa Administración → Datos.</p>
        </Panel>
      </div>
    );
  }

  const dash = <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>;
  const num = (v, color) => (v > 0 ? <span style={color ? { color } : undefined}>{fmtInt(v)}</span> : dash);
  const columnas = [
    {
      key: 'sku', label: 'SKU', align: 'left', width: 108, mono: true, bold: true, sort: true,
      render: (r) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <ChevronRight size={12} style={{ color: theme.accent, flexShrink: 0, transform: skuAbierto === r.sku ? 'rotate(90deg)' : 'none', transition: `transform ${DUR.state}ms ${EASE}` }} />
          {r.sku}
        </span>
      ),
    },
    { key: 'descripcion', label: 'Descripción', align: 'left', maxWidth: 300, sort: true, render: (r) => <span title={`${r.descripcion || ''}${r.marca ? ` · ${r.marca}` : ''}`} style={{ fontFamily: TYPO.fontDisplay, fontWeight: 500 }}>{r.descripcion || '—'}</span> },
    ...[...GRUPOS_ALM, { id: 'otros', label: 'Otros' }].map((g) => ({
      key: `g_${g.id}`, label: g.label, width: 62, sort: true, desde: g.id === 'gdl' || g.id === 'mex' ? 700 : 980,
      title: g.id === 'web' ? 'Mercado Libre + e-commerce' : g.id === 'otros' ? 'Resto de almacenes comerciales (DECME, retail, propio…)' : `Almacén general ${g.label}`,
      render: (r) => num(pzGrupo(r, g.id)),
    })),
    { key: 'totalPz', label: 'Inventario', width: 74, sort: true, bold: true, render: (r) => fmtInt(r.totalPz), renderTotal: (v) => fmtInt(v) },
    { key: 'totalDisp', label: 'Disponible', width: 74, sort: true, render: (r) => num(r.totalDisp, theme.green), renderTotal: (v) => fmtInt(v) },
    { key: 'totalRes', label: 'Apartado', width: 70, sort: true, desde: 860, render: (r) => num(r.totalRes, theme.orange), renderTotal: (v) => fmtInt(v) },
    { key: 'transitoPz', label: 'Tránsito', width: 70, sort: true, render: (r) => num(r.transitoPz, r.riesgo ? theme.red : theme.accent), renderTotal: (v) => fmtInt(v) },
    { key: 'transitoEta', label: 'Llega', width: 64, sort: true, render: (r) => (r.transitoEta ? <span title={`${r.transitoPos} PO${r.transitoPos > 1 ? 's' : ''}`}>{fmtFechaCorta(r.transitoEta)}</span> : dash) },
    {
      key: 'coberturaDias', label: 'Días', width: 68, sort: true,
      render: (r) => {
        if (enriqueciendo) return <span style={{ color: theme.textSubtle || theme.textMuted }}>…</span>;
        if (!r.tieneStock) return r.demandaMes > 0 ? <Pill tone="red" size="xs">Agotado</Pill> : dash;
        if (r.coberturaDias == null) return <Pill tone="gray" size="xs" title="Sin venta en 3 meses cerrados">∞</Pill>;
        return <Pill tone={tonoCobertura(r.coberturaDias, true)} size="xs">{fmtInt(r.coberturaDias)} d</Pill>;
      },
      renderTotal: (v) => (v == null ? '—' : `${fmtInt(v)} d`),
    },
  ];

  // Cifras de arriba: con el alcance completo mandan las medidas oficiales; con un CEDIS o «todos los almacenes», lo sumado.
  const oficial = soloComerciales && cedisFiltro === 'TODOS' && med?.inv_actual != null;
  const invValor = oficial ? med.inv_actual : resumen.valor;
  const invPiezas = oficial ? (med.inv_actual_piezas ?? resumen.piezas) : resumen.piezas;
  const dias = oficial && med.dias_inv != null ? Math.round(med.dias_inv) : (resumen.cobertura != null ? Math.round(resumen.cobertura) : null);
  const hoy = new Date();
  const estadoSel = filtros.estado.size === 1 ? [...filtros.estado][0] : null;
  const tile = { background: 'rgba(120,120,128,0.12)', borderRadius: 22, padding: '13px 14px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 };
  const tEti = { fontSize: 12, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const tNum = { fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 21, fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };
  const tSub = { fontSize: 11.5, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const compartirMensaje = () => { setMenuCompartir(false); setCompartirSkus(filasTabla.slice(0, MAX_MENSAJE).map((r) => r.sku)); };
  const opcion = { display: 'flex', alignItems: 'center', gap: 8, width: '100%', border: 0, background: 'transparent', color: theme.text, font: 'inherit', fontSize: 12.5, textAlign: 'left', padding: '8px 10px', borderRadius: 10, cursor: 'pointer' };

  return (
    <SinLineasCtx.Provider value>
    <div ref={rootRef} data-stagger data-cargando={enriqueciendo ? '1' : undefined} style={{ margin: '6px 4px', padding: 16, borderRadius: 28, display: 'flex', flexDirection: 'column', gap: 12, background: theme.surface, color: theme.text, fontFamily: TYPO.fontText }}>
      {/* Alcance */}
      <div style={enCabecera ? { display: 'none' } : { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <ControlesCabecera>
        {/* El primer viaje sólo trae el universo de [Inv Actual]; el resto de almacenes se
            baja aquí, la primera vez que alguien los pide (useInventarioDatos.cargarTodas). */}
        <Segmented value={soloComerciales ? 'com' : 'todos'}
          onChange={(v) => { if (v !== 'com') cargarTodas(); setSoloComerciales(v === 'com'); }}
          options={[{ id: 'com', label: 'Sólo comerciales' }, { id: 'todos', label: cargandoTodas ? 'Todos los almacenes…' : 'Todos los almacenes' }]} />
        {enriqueciendo && <Pill tone="gray" size="xs" dot>cargando tránsito y días…</Pill>}
        </ControlesCabecera>
        <AccionesCabecera><ExportMenu titulo="Inventario" subtitulo={`${fmtInt(filasTabla.length)} SKUs · ${ALMACENES_GRID.length} almacenes`} excel={handleExport} pdf={{ ref: rootRef }} deshabilitado={exportando || filasTabla.length === 0} size="md" /></AccionesCabecera>
      </div>

      {/* Cifras + inventario al cierre de mes, año vs año anterior */}
      <div className="inv5-top" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 0.62fr) minmax(0, 1.6fr)', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
          <div style={{ ...tile, flex: 1, background: theme.text, color: theme.bg, justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <span style={{ ...tEti, color: 'inherit', opacity: 0.7 }} title={oficial ? tooltip('inv_actual') : undefined}>Inventario actual{cedisFiltro !== 'TODOS' ? ` · ${CEDIS_CORTO[cedisFiltro] || cedisFiltro}` : ''}</span>
              <span style={{ ...tNum, fontSize: 30 }}>{sensible ? <MontoAuto v={invValor} /> : `${fmtInt(invPiezas)} pz`}</span>
              <span style={{ ...tSub, color: 'inherit', opacity: 0.7 }}>{sensible ? `${fmtInt(invPiezas)} pz · ` : ''}{fmtInt(resumen.conStock)} SKUs con stock</span>
            </div>
            <FrescuraPill pantalla="inventarioGlobal" inverso />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            <div style={tile} title={oficial ? tooltip('dias_inv') : 'Piezas entre la venta diaria de 3 meses cerrados'}>
              <span style={tEti}>Días de inventario</span>
              <span style={tNum}>{dias == null ? '—' : `${fmtInt(dias)} d`}</span>
              <span style={tSub}>3 meses cerrados</span>
            </div>
            <div style={tile} title={tooltip('vueltas_inv')}>
              <span style={tEti}>Vueltas del año</span>
              <span style={tNum}>{medidas?.vueltas_inv != null ? `${Number(medidas.vueltas_inv).toFixed(1)}×` : '—'}</span>
              <span style={tSub}>en el año</span>
            </div>
          </div>
        </div>
        <InventarioAnual anio={hoy.getFullYear()} mes={hoy.getMonth() + 1} medidas={med} foto={cvMes} sensible={sensible} />
      </div>

      {/* Composición (pay) y distribución + estatus, compactas */}
      <div className="inv5-dos" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.25fr) minmax(0, 1fr)', gap: 12 }}>
        <ComposicionPay mixes={mixes} sensible={sensible} />
        <DistribucionCompacta porCedis={porCedis} conteos={{ agotados: resumen.agotados, criticos: resumen.criticos, sanos: resumen.sanos, sobrestock: resumen.sobrestock, transito: resumen.enTransito }}
          cedisFiltro={cedisFiltro} onCedis={setCedisFiltro} estadoSel={estadoSel} onEstado={soloEstado}
          soloTransito={filtros.soloTransito} onTransito={() => setFiltros((p) => ({ ...p, soloTransito: !p.soloTransito }))} sensible={sensible} />
      </div>

      {/* Detalle por SKU · lo último de la pantalla */}
      <Panel titulo="Detalle por SKU" meta={`${fmtInt(filasTabla.length)} SKUs · piezas · tocar un SKU abre su desglose`} padding={0}>
        <div style={{ padding: '8px 12px' }}>
          <Filtros
            grupos={gruposFiltro}
            toggles={[
              { id: 'soloStock', label: 'Sólo con stock', on: filtros.soloStock, n: facetas.stock },
              { id: 'soloTransito', label: 'Sólo con tránsito', on: filtros.soloTransito, n: facetas.transito },
            ]}
            onToggle={onToggleGrupo}
            onToggleFlag={(id) => setFiltros((p) => ({ ...p, [id]: !p[id] }))}
            onLimpiar={limpiarFiltros}
            activos={nFiltrosActivos}
            resumen={`${fmtInt(filasTabla.length)} de ${fmtInt(skuRows.length)} SKUs`}
            acciones={(
              <span style={{ position: 'relative', display: 'inline-flex' }}>
                <Boton icon={Share2} primario onClick={() => setMenuCompartir((v) => !v)} disabled={!filasTabla.length} title="Comparte inventario disponible y lo que viene en tránsito de los SKUs filtrados">Compartir inventario y tránsito</Boton>
                {menuCompartir && (
                  <>
                    <span onClick={() => setMenuCompartir(false)} style={{ position: 'fixed', inset: 0, zIndex: 40 }} />
                    <span style={{ position: 'absolute', right: 0, top: 'calc(100% + 6px)', zIndex: 41, width: 250, padding: 6, borderRadius: 14, background: theme.surface, boxShadow: elevation(theme, 'flotante'), display: 'flex', flexDirection: 'column' }}>
                      <button type="button" style={opcion} onClick={compartirMensaje}><MessageCircle size={14} />Mensaje{filasTabla.length > MAX_MENSAJE ? ` · primeros ${MAX_MENSAJE} SKUs` : ` · ${fmtInt(filasTabla.length)} SKUs`}</button>
                      <button type="button" style={opcion} onClick={() => { setMenuCompartir(false); setExcelCliente(true); }}><FileSpreadsheet size={14} />Excel para cliente · {fmtInt(filasTabla.length)} SKUs</button>
                    </span>
                  </>
                )}
              </span>
            )}
            buscador={<BuscadorEntiende value={busqueda} onChange={setBusqueda} categorias={categorias} resultados={busqueda ? `${fmtInt(filasTabla.length)} SKUs` : null} placeholder={'Buscar: AC-9431, monitor 27", balam, mouse inalámbrico…'} width={360} />} />
        </div>

        <TablaCompacta
          columnas={columnas}
          filas={filasTabla.slice(0, MAX_FILAS)}
          rowKey={(r) => r.sku}
          orden={orden} onSort={onSort}
          totales={totales}
          maxHeight="max(520px, calc(100dvh - 260px))"
          vacio={enriqueciendo && filtros.estado.size ? 'Calculando días y tránsito…' : 'Sin SKUs con estos filtros.'}
          onRowClick={(r) => setSkuAbierto((s) => (s === r.sku ? null : r.sku))}
          expandidoKey={skuAbierto}
          renderExpandido={(r) => <SkuDrillDown row={r} sensible={sensible} onCompartir={(sku) => setCompartirSkus([sku])} />}
        />
        {filasTabla.length > MAX_FILAS && (
          <div style={{ padding: '8px 12px', textAlign: 'center', fontSize: 11, color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}>
            Mostrando {MAX_FILAS} de {fmtInt(filasTabla.length)} SKUs · usa el buscador o los filtros · el Excel trae todos
          </div>
        )}
      </Panel>

      <ExcelClienteHoja abierto={excelCliente} onClose={() => setExcelCliente(false)} origen="tabla" rows={filasTabla} />

      {/* Hoja compartir (1 SKU desde el desglose o los filtrados desde el botón) */}
      <CompartirHoja abierto={!!compartirSkus} rows={filasCompartir} onClose={() => setCompartirSkus(null)}
        onQuitar={(sku) => setCompartirSkus((l) => (l || []).filter((x) => x !== sku))} />
    </div>
    </SinLineasCtx.Provider>
  );
}
