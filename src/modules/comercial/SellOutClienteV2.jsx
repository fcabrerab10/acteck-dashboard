// SellOutClienteV2 · Sell out v5 de Digitalife, PCEL y Dicotech (misma pantalla; lo que cambia por cliente está en CFG)
// ─ Hero editorial narrativo con 3 stats
// ─ 4 KPI cards planas (MTD · YTD · YoY · Inv. Digitalife)
// ─ Timeline lineal SO 2025 vs 2026 + filtros Q + sums row
// ─ Composición sucursal (interactiva, filtra tabla) — basada en inventario cliente
// ─ Composición marca (interactiva, filtra tabla)
// ─ Tabla SKU con Roadmap chip + 12 meses heat + Inv. Digitalife

import { compacto } from '../../lib/format.js';
import { MontoAuto } from '../../components/kit/Monto';
import { useCajaTactil, filasIniciales } from '../../lib/useCajaTactil';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PayChico, EnsamblesV5, DrillDigitalife, DrillPcel, PillDias } from './sellout/DigitalifeV5';
import { SucursalesLista, RankingVendedores, RankingClientes, DrillDicotech, useDimDicotech } from './sellout/DicotechV5';
import { unirVendedores, mesDeReferencia, fisicoVsLinea, listaSucursales, clientesDelMes } from './sellout/dicotech';
import { mesesCerrados, ventaEnMeses, diasDe, pcsPorMes, mezclaDelMes, componentesEnPcs } from './sellout/digitalife';
import { Recuadro, Cifras, RELLENO } from '../../components/kit/EstiloV5';
import { normalizarMarca, marcaDeSku, colorMarca } from '../../lib/marcas';
import { esInterno } from './home/ApoyoResumen';
import { diasObjetivo } from './propuestas/referencia';
import { useUnidadDetalle, fmtUnidad, SelectorUnidad } from './sellin/unidad.jsx';
import { useRoadmap, useInventarioCliente } from '../../lib/queries';
import { useApoyosPorSku } from './pagosv3/datosApoyos';
import { PillApoyoSku } from './pagosv3/TablaApoyo';

import { disponibilidadDeCampos } from '../../lib/disponibilidad';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { Cargando, Panel, GraficaLineas, SelectorTrimestres, usePersistTrimestres, etiquetaTrimestres } from '../../components/kit';
import SinAcceso from '../../components/SinAcceso';
import { usePerfil } from '../../lib/perfilContext';
import { puedeVerPestanaCliente } from '../../lib/permisos';
import { Search, ArrowUp, ArrowDown, ChevronRight, ChevronDown, ChevronsUpDown, SlidersHorizontal, Check } from 'lucide-react';
import { fetchAll as fetchAllCentral } from '../../lib/queries';

// Lo que cambia por cliente (cada uno manda su información distinta).
//   Digitalife: ventas por día, inventario con precio de venta y costo convenio, ensambles.
//   PCEL: venta-marca semanal (venta, inventario, su costo promedio, tránsito y back order); NO manda precio de venta,
//         así que su sell out en dinero va A SU COSTO (vistas v_sellout_pcel_*, 2026-12-17) y no hay margen.
const CFG = {
  digitalife: { nombre: 'Digitalife', mensual: 'v_sellout_digitalife_mensual', skuMes: 'v_sellout_digitalife_sku_mes', selSku: 'sku,anio,mes,piezas,monto,piezas_suelto,monto_suelto,piezas_ensamble,monto_ensamble', ensambles: true, sucursales: true,
    rapidos: [['todos', 'Todos'], ['agot', 'Agotado y sí lo vende'], ['sin60', 'Sin venta 60 días o más']] },
  pcel: { nombre: 'PCEL', mensual: 'v_sellout_pcel_mensual', skuMes: 'v_sellout_pcel_sku_mes', selSku: 'sku,sku_pcel,anio,mes,piezas,monto', ensambles: false, sucursales: false, aCosto: true,
    rapidos: [['todos', 'Todos'], ['agot', 'Agotado y sí lo vende'], ['sin3m', 'Sin venta en 3 meses']] },
  // Dicotech: venta por SKU (semanal) + el detalle del puente por sucursal, vendedor y cliente final (`dim`); inventario por sucursal.
  dicotech: { nombre: 'Dicotech', mensual: 'v_sellout_dicotech_mensual', skuMes: 'v_sellout_dicotech_sku_mes', selSku: 'sku,anio,mes,piezas,monto', ensambles: false, sucursales: true, dim: true,
    rapidos: [['todos', 'Todos'], ['agot', 'Agotado y sí lo vende'], ['sin3m', 'Sin venta en 3 meses']] },
};

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const MESES_LARGO = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const Q_MESES = { Q1: [1,2,3], Q2: [4,5,6], Q3: [7,8,9], Q4: [10,11,12], anio: [1,2,3,4,5,6,7,8,9,10,11,12] };

const SUCURSAL_META = {
  'dicoags2':  { label: 'Aguascalientes', tipo: 'fisica', codigo: 'AG', color: '#0EA5E9' },
  'leon2':     { label: 'León',           tipo: 'fisica', codigo: 'LE', color: '#6366F1' },
  'Arboledas': { label: 'Arboledas',      tipo: 'fisica', codigo: 'AR', color: '#10B981', subtitle: 'Naucalpan' },
  'GDL':       { label: 'Guadalajara',    tipo: 'fisica', codigo: 'GL', color: '#F59E0B' },
  'ZACATECAS': { label: 'Zacatecas',      tipo: 'fisica', codigo: 'ZA', color: '#EC4899' },
  'santafe':   { label: 'Santa Fe',       tipo: 'fisica', codigo: 'SF', color: '#8B5CF6', subtitle: 'CDMX' },
  'DC':        { label: 'DC',             tipo: 'fisica', codigo: 'DC', color: '#F97316' },
  'AMAZON':    { label: 'Amazon',         tipo: 'virtual', codigo: 'AM', color: '#F97316' },
  'Internet':  { label: 'Internet',       tipo: 'virtual', codigo: 'IN', color: '#94A3B8' },
  'dropship':  { label: 'Dropship',       tipo: 'virtual', codigo: 'DR', color: '#14B8A6' },
};
const metaSuc = (name) => SUCURSAL_META[name] || { label: name, tipo: 'virtual', codigo: (name || '?').slice(0, 2).toUpperCase(), color: '#94A3B8' };

const MARCA_COLORS = { acteck: '#0071E3', 'balam rush': '#BF5AF2', balam: '#BF5AF2', vorago: '#FF9F0A' };
const marcaColor = (m) => MARCA_COLORS[String(m || '').trim().toLowerCase()] || '#94A3B8';

// Roadmap chip · colores iOS del palette (mismo mapping que SI V2)
function roadmapChipStyle(rdmp, P, theme) {
  const key = String(rdmp || '').toUpperCase();
  const map = {
    RMI:  { bg: `${P.teal}22`,   color: P.teal },
    RML:  { bg: `${P.purple}22`, color: P.purple },
    RMS:  { bg: `${P.pink}22`,   color: P.pink },
    '2026': { bg: `${P.orange}22`, color: P.orange },
  };
  return map[key] || { bg: `${theme.text}0F`, color: theme.textMuted };
}

function paletteFromTheme(theme) {
  return {
    accent: theme.accent || '#007AFF',
    green:  theme.green  || '#34C759',
    orange: theme.orange || '#FF9500',
    red:    theme.red    || '#FF3B30',
    purple: theme.purple || '#AF52DE',
    pink:   theme.pink   || '#FF2D55',
    teal:   theme.teal   || '#5AC8FA',
    indigo: theme.indigo || '#5856D6',
  };
}

const fmt = {
  money: (n) => {
    if (n == null || !isFinite(n)) return '—';
    const a = Math.abs(Number(n));
    return `$${compacto(n)}`;
  },
  pct: (n) => (n == null || !isFinite(n) ? '—' : `${Math.round(n)}%`),
  int: (n) => (n == null || !isFinite(n) ? '—' : Math.round(n).toLocaleString('es-MX')),
};

// Delegado al motor paginado PARALELO central (lib/queries.js).
async function fetchAll(table, select, applyFilter = (q) => q) {
  // Siempre a la red: todas las tarjetas de la pantalla deben salir del mismo momento de los datos.
  return fetchAllCentral(table, select, applyFilter, { fresco: true });
}

// ═══════════════════════════════════════════════════════════════════
// Componente principal
// ═══════════════════════════════════════════════════════════════════
export default function SellOutClienteV2({ clienteKey = 'digitalife' }) {
  const perfil = usePerfil();
  if (!puedeVerPestanaCliente(perfil, clienteKey, 'estrategia')) {
    return <SinAcceso motivo={`No tienes acceso a Sell Out de ${clienteKey || 'este cliente'}.`} />;
  }
  const { theme } = useTheme();
  const P = paletteFromTheme(theme);
  const isDark = theme.mode === 'dark';

  const cfg = CFG[clienteKey] || CFG.digitalife;
  const anio = new Date().getFullYear();
  const anioPrev = anio - 1;

  // Datos compartidos via React Query
  const { data: roadmap = [] } = useRoadmap();
  const { data: inventarioCliente = [] } = useInventarioCliente(clienteKey);
  const { data: apoyosSku } = useApoyosPorSku(clienteKey);

  const [loading, setLoading] = useState(true);
  const [mensual, setMensual] = useState([]);
  const [skuMesRaw, setSkuMesRaw] = useState([]);
  const [pcsFilas, setPcsFilas] = useState([]);   // v_sellout_ensambles_pc del año
  const [rapido, setRapido] = useState('todos'); // filtro rápido de la tabla: todos · agotado · sin60
  const [inventarioSucursal, setInventarioSucursal] = useState([]);
  const [rango, setRango, rangoPersistido] = usePersistTrimestres(`sellOut:${clienteKey}`, () => new Set(['Q3']));
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState({ col: null, dir: null }) /* sin elegir columna = orden del roadmap */;
  const [marcaFilter, setMarcaFilter] = useState(null);
  const [familiaFilter, setFamiliaFilter] = useState(null);
  const [skuOpen, setSkuOpen] = useState(null); // sku actualmente expandido en drill
  const [sucFilter, setSucFilter] = useState(null); // Dicotech: sucursal elegida en la lista (filtra vendedores y clientes finales)
  const { data: dim = [], isLoading: dimCarga } = useDimDicotech(anio, !!cfg.dim);

  useEffect(() => {
    setLoading(true);
    (async () => {
      const [mes, skuMes, invSuc, pcsAnio] = await Promise.all([
        fetchAll(cfg.mensual, 'anio,mes,piezas,monto'),
        // Digitalife: las piezas en PCs van sumadas (monto estimado a precio promedio) y vienen separadas. PCEL: monto a su costo.
        fetchAll(cfg.skuMes, cfg.selSku, (q) => q.in('anio', [anioPrev, anio])),
        cfg.sucursales ? fetchAll('v_inventario_cliente_sucursal_ultimo', 'sku,sucursal,stock,valor,costo_convenio,anio,semana', (q) => q.eq('cliente', clienteKey)) : Promise.resolve([]),
        // PCs armadas (una fila por folio + modelo) del año: cuántas y con cuántos componentes nuestros.
        cfg.ensambles ? fetchAll('v_sellout_ensambles_pc', 'anio,mes,pcs,combo,componentes', (q) => q.eq('cliente', clienteKey).eq('anio', anio)).catch(() => []) : Promise.resolve([]),
      ]);
      setPcsFilas(pcsAnio || []);
      setMensual(mes);
      setSkuMesRaw(skuMes);
      setInventarioSucursal(invSuc);
      setLoading(false);
    })();
  }, [clienteKey, anio, anioPrev, cfg]);

  // Mes actual = último con data
  const mesActual = useMemo(() => {
    let last = 1;
    for (const r of mensual) if (r.anio === anio && Number(r.piezas) > 0) last = Math.max(last, r.mes);
    return last;
  }, [mensual, anio]);

  useEffect(() => {
    if (rangoPersistido) return; // la selección guardada por pantalla manda
    const q = mesActual <= 3 ? 'Q1' : mesActual <= 6 ? 'Q2' : mesActual <= 9 ? 'Q3' : 'Q4';
    setRango(new Set([q]));
  }, [mesActual, rangoPersistido, setRango]);

  // Meses seleccionados a partir del Set (soporta multi-Q · empty = Año)
  const mesesRango = useMemo(() => {
    if (!rango || typeof rango.has !== 'function' || rango.size === 0) return Q_MESES.anio;
    const set = new Set();
    for (const q of rango) (Q_MESES[q] || []).forEach(m => set.add(m));
    return Array.from(set).sort((a, b) => a - b);
  }, [rango]);

  const roadmapMap = useMemo(() => {
    const m = new Map();
    for (const r of roadmap) m.set(r.sku, r);
    return m;
  }, [roadmap]);

  // Serie mensual por año
  const mensualPorAnio = useMemo(() => {
    const m = { [anioPrev]: Array(12).fill(0), [anio]: Array(12).fill(0) };
    const p = { [anioPrev]: Array(12).fill(0), [anio]: Array(12).fill(0) };
    for (const r of mensual) {
      const y = r.anio, i = r.mes - 1;
      if (i < 0 || i > 11) continue;
      if (m[y]) { m[y][i] = Number(r.monto) || 0; p[y][i] = Number(r.piezas) || 0; }
    }
    return { monto: m, piezas: p };
  }, [mensual, anio, anioPrev]);

  // KPIs
  const kpis = useMemo(() => {
    const mtdMonto = mensualPorAnio.monto[anio][mesActual - 1] || 0;
    const mtdPiezas = mensualPorAnio.piezas[anio][mesActual - 1] || 0;
    const mtdPrev = mensualPorAnio.monto[anioPrev][mesActual - 1] || 0;
    const mtdPiezasPrev = mensualPorAnio.piezas[anioPrev][mesActual - 1] || 0;
    const yoyMtd = mtdPrev > 0 ? ((mtdMonto - mtdPrev) / mtdPrev * 100) : null;

    let ytdMonto = 0, ytdPiezas = 0, ytdMontoPrev = 0, ytdPiezasPrev = 0;
    for (let i = 0; i < mesActual; i++) {
      ytdMonto += mensualPorAnio.monto[anio][i];
      ytdPiezas += mensualPorAnio.piezas[anio][i];
      ytdMontoPrev += mensualPorAnio.monto[anioPrev][i];
      ytdPiezasPrev += mensualPorAnio.piezas[anioPrev][i];
    }
    const yoyYtd = ytdMontoPrev > 0 ? ((ytdMonto - ytdMontoPrev) / ytdMontoPrev * 100) : null;

    const momPrev = mesActual >= 2 ? (mensualPorAnio.monto[anio][mesActual - 2] || 0) : 0;
    const momPct = momPrev > 0 ? ((mtdMonto - momPrev) / momPrev * 100) : null;

    return { mtdMonto, mtdPiezas, mtdPrev, mtdPiezasPrev, yoyMtd, ytdMonto, ytdPiezas, ytdMontoPrev, yoyYtd, momPrev, momPct };
  }, [mensualPorAnio, anio, anioPrev, mesActual]);

  const ensPorSku = useMemo(() => {
    const m = new Map();
    for (const r of skuMesRaw) { if (Number(r.anio) !== anio) continue; const pz = Number(r.piezas_ensamble) || 0; if (pz > 0) m.set(r.sku, (m.get(r.sku) || 0) + pz); }
    return m;
  }, [skuMesRaw, anio]);
  const codigosPcel = useMemo(() => {
    const m = new Map();
    if (!cfg.aCosto) return m;
    for (const r of skuMesRaw) { if (!r.sku_pcel) continue; if (!m.has(r.sku)) m.set(r.sku, new Set()); m.get(r.sku).add(String(r.sku_pcel)); }
    return m;
  }, [skuMesRaw, cfg]);

  // Matriz SKU × mes
  const matrizSku = useMemo(() => {
    const m = new Map();
    for (const r of skuMesRaw) {
      if (r.anio !== anio) continue;
      if (!m.has(r.sku)) m.set(r.sku, { piezas: Array(12).fill(0), montos: Array(12).fill(0) });
      m.get(r.sku).piezas[r.mes - 1] += Number(r.piezas) || 0;
      m.get(r.sku).montos[r.mes - 1] += Number(r.monto) || 0;
    }
    return m;
  }, [skuMesRaw, anio]);
  const [unidad, setUnidad] = useUnidadDetalle(); // switch Piezas · Monto de la tabla (preferencia compartida)

  const skusVendidos = useMemo(() => {
    const s = new Set();
    for (const r of skuMesRaw) {
      if (r.anio !== anio) continue;
      if (!(Number(r.piezas) > 0)) continue;
      s.add(r.sku);
    }
    return s;
  }, [skuMesRaw, anio]);

  // Qué campos trae de verdad la carga de ESTE cliente (última semana): lo que no
  // viene no se pinta (regla de Fernando). Hoy: Dicotech no manda dias_sin_venta ni
  // precio_venta; Digitalife manda `valor` vacío pero sí costo_convenio (se reconstruye).
  const camposInv = useMemo(() => {
    const d = disponibilidadDeCampos(clienteKey, inventarioCliente, ['valor', 'costo_convenio', 'precio_venta', 'dias_sin_venta', 'fecha_ultima_venta']);
    return { ...d.campos, valor: d.hay('valor') || d.hay('costo_convenio') };
  }, [clienteKey, inventarioCliente]);

  // Inventario por SKU (último snapshot)
  const inventarioMap = useMemo(() => {
    const m = new Map();
    for (const r of inventarioCliente) {
      const key = (Number(r.anio) || 0) * 100 + (Number(r.semana) || 0);
      const prev = m.get(r.sku);
      if (!prev || key > prev._key) {
        const stock = Number(r.stock) || 0;
        const valorRaw = Number(r.valor) || 0;
        const costoConv = Number(r.costo_convenio) || 0;
        const precioVta = Number(r.precio_venta) || 0;
        // FIX audit #5: NO usar precio_venta como fallback de valor de inventario
        // (mezcla costo con retail e infla el KPI). Si no hay valor ni costo_convenio,
        // marcamos sin costeo y excluimos del total para no engañar.
        const valor = valorRaw > 0 ? valorRaw : (costoConv > 0 ? stock * costoConv : 0);
        const sinCosteo = valor === 0 && stock > 0;
        m.set(r.sku, {
          stock,
          valor,
          costo_convenio: costoConv,
          precio_venta: precioVta,
          fecha_ultima_venta: r.fecha_ultima_venta,
          dias_sin_venta: Number(r.dias_sin_venta) || null,
          transito: Number(r.transito) || 0, back_order: Number(r.back_order) || 0,
          _key: key,
        });
      }
    }
    return m;
  }, [inventarioCliente]);

  const invTotales = useMemo(() => {
    let stock = 0, valor = 0, skus = 0, transito = 0, backOrder = 0;
    for (const [, v] of inventarioMap) { stock += v.stock; valor += v.valor; if (v.stock > 0) skus++; transito += v.transito || 0; backOrder += v.back_order || 0; }
    return { stock, valor, skus, transito, backOrder };
  }, [inventarioMap]);

  const skusConInventario = useMemo(() => {
    const s = new Set();
    for (const [sku, v] of inventarioMap) if (v.stock > 0) s.add(sku);
    return s;
  }, [inventarioMap]);

  // Inventario por sucursal (último snapshot por sku+sucursal)
  const inventarioSucursalMap = useMemo(() => {
    const bySku = new Map();
    for (const r of inventarioSucursal) {
      const key = (Number(r.anio) || 0) * 100 + (Number(r.semana) || 0);
      if (!bySku.has(r.sku)) bySku.set(r.sku, new Map());
      const bySuc = bySku.get(r.sku);
      const prev = bySuc.get(r.sucursal);
      if (!prev || key > prev._key) {
        bySuc.set(r.sucursal, {
          sucursal: r.sucursal,
          stock: Number(r.stock) || 0,
          valor: Number(r.valor) || 0,
          _key: key,
        });
      }
    }
    const out = new Map();
    for (const [sku, bySuc] of bySku) {
      const arr = Array.from(bySuc.values()).filter((x) => x.stock > 0).sort((a, b) => b.stock - a.stock);
      if (arr.length > 0) out.set(sku, arr);
    }
    return out;
  }, [inventarioSucursal]);

  // Agregado por familia (inventario Digitalife via roadmap)
  const CAT_COLORS = ['#0071E3', '#FF9F0A', '#30D158', '#BF5AF2', '#FF375F', '#64D2FF', '#5E5CE6', '#40C8E0', '#FFD60A', '#FF9500'];
  const familiasInvYTD = useMemo(() => {
    const map = new Map();
    for (const [sku, inv] of inventarioMap) {
      if (!(inv.stock > 0)) continue;
      const rd = roadmapMap.get(sku);
      const famRaw = ((rd?.familia || '').trim()) || 'Sin familia';
      const key = famRaw.charAt(0).toUpperCase() + famRaw.slice(1).toLowerCase();
      if (!map.has(key)) map.set(key, { name: key, stock: 0, valor: 0, skus: 0 });
      const it = map.get(key);
      it.stock += inv.stock;
      it.valor += inv.valor; // ya calculado (stock × costo_promedio si valor=0)
      it.skus += 1;
    }
    const arr = Array.from(map.values()).sort((a, b) => b.valor - a.valor);
    return arr.map((v, i) => ({ ...v, color: CAT_COLORS[i % CAT_COLORS.length] }));
  }, [inventarioMap, roadmapMap]);
  const familiasInvTot = useMemo(() => {
    let stock = 0, valor = 0;
    for (const f of familiasInvYTD) { stock += f.stock; valor += f.valor; }
    return { stock, valor };
  }, [familiasInvYTD]);

  // Timeline data
  const timelineMeses = useMemo(() => {
    return Q_MESES.anio.map((m) => {
      const i = m - 1;
      const so2026 = mensualPorAnio.monto[anio][i] || 0;
      const so2025 = mensualPorAnio.monto[anioPrev][i] || 0;
      return {
        label: MESES[i],
        mes: m,
        sellIn: so2026,
        sellInPrev: so2025,
        cuota: 0,
        actual: m === mesActual,
        futuro: m > mesActual,
      };
    });
  }, [mensualPorAnio, anio, anioPrev, mesActual]);

  const timelineSums = useMemo(() => {
    let s2026 = 0, s2025 = 0;
    for (const d of timelineMeses) { if (!mesesRango.includes(d.mes)) continue; s2026 += d.sellIn; s2025 += d.sellInPrev; }
    const deltaYoY = s2025 > 0 ? ((s2026 - s2025) / s2025 * 100) : null;
    return { s2026, s2025, deltaYoY };
  }, [timelineMeses, mesesRango]);

  // ── v5: ritmo de los 3 meses cerrados, días de inventario, PCs armadas y componentes que se van en PCs ──
  const hoy = useMemo(() => new Date(), []);
  const meses3 = useMemo(() => mesesCerrados(hoy), [hoy]);
  const dias3 = meses3.reduce((a, x) => a + x.dias, 0);
  const venta3 = useMemo(() => ventaEnMeses(skuMesRaw, meses3), [skuMesRaw, meses3]);
  const invDiasTotal = useMemo(() => { let pz = 0; for (const [, v] of venta3) pz += v.pz; return diasDe(invTotales.stock, pz, dias3); }, [venta3, invTotales, dias3]);
  const objetivoDias = diasObjetivo(clienteKey);
  const pcMes = useMemo(() => pcsPorMes(pcsFilas, anio), [pcsFilas, anio]);
  const pcsAnioTot = pcMes.reduce((a, m) => a + m.pcs, 0);
  const enCurso = anio === hoy.getFullYear() && mesActual === hoy.getMonth() + 1;
  const mesRef = enCurso && mesActual >= 2 && pcMes[mesActual - 2].pcs > 0 ? mesActual - 1 : mesActual; // último mes cerrado
  const mezcla = useMemo(() => mezclaDelMes(pcsFilas, anio, mesRef), [pcsFilas, anio, mesRef]);
  const componentes = useMemo(() => componentesEnPcs(skuMesRaw, meses3, inventarioMap), [skuMesRaw, meses3, inventarioMap]);
  const marcaDe = useCallback((r) => normalizarMarca(r?.marca) || marcaDeSku(r?.sku) || 'Otras', []);
  // Inventario por marca (pay chico) y por familia (las 5 mayores + Otras).
  const marcasInv = useMemo(() => {
    const m = new Map();
    for (const [sku, inv] of inventarioMap) {
      if (!(inv.valor > 0)) continue;
      const name = marcaDe(roadmapMap.get(sku) || { sku });
      m.set(name, (m.get(name) || 0) + inv.valor);
    }
    return [...m].map(([name, valor]) => ({ name, valor, color: colorMarca(name) })).sort((a, b) => b.valor - a.valor);
  }, [inventarioMap, roadmapMap, marcaDe]);
  const familiasPay = useMemo(() => {
    const top = familiasInvYTD.slice(0, 5).map((f) => ({ name: f.name, valor: f.valor, color: f.color }));
    const resto = familiasInvYTD.slice(5).reduce((a, f) => a + f.valor, 0);
    return resto > 0 ? [...top, { name: 'Otras', valor: resto, color: '#8E8E93', fijo: true }] : top;
  }, [familiasInvYTD]);

  // Dicotech: sucursales, físico vs en línea y clientes finales (detalle del puente; su último mes con importe).
  const vend = useMemo(() => (cfg.dim ? unirVendedores(dim) : null), [dim, cfg]);
  const mesDim = useMemo(() => (cfg.dim ? mesDeReferencia(dim, anio, hoy) : null), [dim, anio, hoy, cfg]);
  const fvl = useMemo(() => (cfg.dim ? fisicoVsLinea(dim, anio) : null), [dim, anio, cfg]);
  const sucursales = useMemo(() => (cfg.dim ? listaSucursales(dim, anio, mesDim, inventarioSucursal, vend) : []), [dim, anio, mesDim, inventarioSucursal, vend, cfg]);
  const cdm = useMemo(() => (cfg.dim && mesDim ? clientesDelMes(dim, anio, mesDim, vend) : null), [dim, anio, mesDim, vend, cfg]);

  // PCEL: claves de su reporte que no traen SKU nuestro (salen con su clave).
  const sinMapear = useMemo(() => {
    const set = new Set(); let piezas = 0;
    if (!cfg.aCosto) return { skus: 0, piezas: 0 };
    for (const r of skuMesRaw) { if (Number(r.anio) !== anio || !(Number(r.piezas) > 0)) continue; if (!roadmapMap.has(r.sku) && !/^[A-Z]{2}-\d/.test(String(r.sku))) { set.add(r.sku); piezas += Number(r.piezas) || 0; } }
    return { skus: set.size, piezas };
  }, [skuMesRaw, roadmapMap, anio, cfg]);

  // Roadmap ordenado (sort_order)
  const roadmapOrdenado = useMemo(() => {
    return [...roadmap].sort((a, b) => {
      const sa = a.sort_order == null ? Number.MAX_SAFE_INTEGER : Number(a.sort_order);
      const sb = b.sort_order == null ? Number.MAX_SAFE_INTEGER : Number(b.sort_order);
      if (sa !== sb) return sa - sb;
      return String(a.sku || '').localeCompare(String(b.sku || ''));
    });
  }, [roadmap]);

  // Filas tabla
  const filas = useMemo(() => {
    const q = busqueda.trim().toUpperCase();
    const rows = [];
    for (const r of roadmapOrdenado) {
      const tieneVenta = skusVendidos.has(r.sku);
      const tieneInv = skusConInventario.has(r.sku);
      if (!tieneVenta && !tieneInv) continue;
      if (marcaFilter && marcaDe(r) !== marcaFilter) continue;
      if (familiaFilter) {
        const famNorm = (r.familia || '').trim();
        const famCap = famNorm ? famNorm.charAt(0).toUpperCase() + famNorm.slice(1).toLowerCase() : 'Sin familia';
        if (famCap !== familiaFilter) continue;
      }
      if (q) {
        const hay = String(r.sku || '').toUpperCase().includes(q) || String(r.descripcion || '').toUpperCase().includes(q);
        if (!hay) continue;
      }
      const mat = matrizSku.get(r.sku) || { piezas: Array(12).fill(0), montos: Array(12).fill(0) };
      const piezas = mat.piezas, montos = mat.montos;
      const serieU = unidad === 'monto' ? montos : piezas; // total y promedio en la unidad activa
      const total = serieU.reduce((a, b) => a + b, 0);
      const cerrados = serieU.slice(0, mesActual);
      const conVenta = cerrados.filter((v) => v > 0);
      const promedio = conVenta.length ? conVenta.reduce((a, b) => a + b, 0) / conVenta.length : 0;
      const inv = inventarioMap.get(r.sku);
      const p3 = venta3.get(r.sku)?.pz || 0;
      const stock = inv?.stock || 0;
      if (rapido === 'agot' && !(stock === 0 && p3 > 0)) continue;
      if (rapido === 'sin60' && !(stock > 0 && (inv?.dias_sin_venta || 0) >= 60)) continue;
      if (rapido === 'sin3m' && !(stock > 0 && p3 === 0)) continue;
      if (rapido === 'bo' && !((inv?.back_order || 0) > 0)) continue;
      rows.push({
        p3, dias: stock > 0 ? diasDe(stock, p3, dias3) : null, backOrder: inv?.back_order || 0, transito: inv?.transito || 0,
        ...r, piezas, montos, total, promedio,
        vendido: tieneVenta,
        invStock: inv?.stock || 0,
        invValor: inv?.valor || 0,
        invDias: inv?.dias_sin_venta || null,
      });
    }
    if (orden.col && orden.dir) {
      const factor = orden.dir === 'asc' ? 1 : -1;
      const esMes = String(orden.col).startsWith('m:'), im = esMes ? Number(String(orden.col).slice(2)) : 0;
      const val = (r) => (esMes ? (unidad === 'monto' ? r.montos : r.piezas)[im] : orden.col === 'dias' ? (r.dias == null ? -1 : r.dias) : r[orden.col]) || 0;
      rows.sort((a, b) => (val(a) - val(b)) * factor);
    }
    return rows;
  }, [roadmapOrdenado, skusVendidos, skusConInventario, inventarioMap, matrizSku, busqueda, marcaFilter, familiaFilter, orden, mesActual, unidad, rapido, venta3, dias3, marcaDe]);

  const maxCelda = useMemo(() => {
    let m = 0;
    for (const r of filas) for (const v of (unidad === 'monto' ? r.montos : r.piezas)) if (v > m) m = v;
    return m || 1;
  }, [filas, unidad]);

  const toggleSort = (col) => {
    setOrden((prev) => {
      if (prev.col !== col) return { col, dir: 'desc' };
      if (prev.dir === 'desc') return { col, dir: 'asc' };
      return { col: null, dir: null };
    });
  };

  if (loading) {
    return <Cargando pantalla="sellOut" label="Cargando Sell Out…" sub={`Trayendo sell out de ${cfg.nombre}`} minHeight={480} />;
  }

  const interno = esInterno(perfil);
  let agotadosVende = 0;
  for (const [sku, v] of venta3) if (v.pz > 0 && !(inventarioMap.get(sku)?.stock > 0)) agotadosVende += 1;
  let sinVenta3 = 0;
  for (const [sku, v] of inventarioMap) if (v.stock > 0 && !(venta3.get(sku)?.pz > 0)) sinVenta3 += 1;
  const mAnt = enCurso && mesActual >= 2 ? mesActual - 1 : null;
  const montoAnt = mAnt ? mensualPorAnio.monto[anio][mAnt - 1] : 0;
  const montoAntPrev = mAnt ? mensualPorAnio.monto[anioPrev][mAnt - 1] : 0;
  const yoyAnt = montoAntPrev > 0 ? (montoAnt - montoAntPrev) / montoAntPrev * 100 : null;
  // Acumulado contra el año anterior sólo con meses cerrados (el mes en curso no se compara contra un mes completo).
  const hastaYoy = enCurso ? mesActual - 1 : mesActual;
  let acA = 0, acP = 0;
  for (let i = 0; i < hastaYoy; i++) { acA += mensualPorAnio.monto[anio][i]; acP += mensualPorAnio.monto[anioPrev][i]; }
  const yoyAcum = hastaYoy > 0 && acP > 0 ? (acA - acP) / acP * 100 : null;
  const sig = (n) => `${n >= 0 ? '+' : ''}${Math.round(n)} %`;
  const tonoV = (n) => ({ color: n >= 0 ? P.green : P.red, fontWeight: 600 });
  const colorDias = invDiasTotal == null ? undefined : invDiasTotal > objetivoDias * 1.2 ? P.orange : invDiasTotal < objetivoDias / 3 ? P.red : P.green;
  const cifras = [
    { pro: true, eti: `Sell out de ${MESES_LARGO[mesActual - 1].toLowerCase()}${enCurso ? ' · mes en curso' : ''}${cfg.aCosto ? ' · a su costo' : ''}`,
      v: <MontoAuto v={kpis.mtdMonto} />, chico: `${fmt.int(kpis.mtdPiezas)} pz`,
      nota: mAnt
        ? <>{MESES_LARGO[mAnt - 1]} cerró en <b style={{ opacity: 1 }}><MontoAuto v={montoAnt} chico /></b>{yoyAnt != null ? <> · {sig(yoyAnt)} vs {MESES[mAnt - 1].toLowerCase()} {String(anioPrev).slice(2)}</> : null}</>
        : (kpis.yoyMtd != null ? <>{sig(kpis.yoyMtd)} vs {MESES[mesActual - 1].toLowerCase()} {String(anioPrev).slice(2)}</> : null) },
    { eti: 'Inventario actual', v: camposInv.valor && invTotales.valor > 0 ? <MontoAuto v={invTotales.valor} /> : fmt.int(invTotales.stock),
      sub: `${fmt.int(invTotales.stock)} pz · ${fmt.int(invTotales.skus)} SKUs`,
      nota: invDiasTotal != null ? <><b style={{ color: colorDias }}>{fmt.int(invDiasTotal)} días</b> · objetivo {objetivoDias}</> : null },
    { eti: 'Acumulado del año', v: <MontoAuto v={kpis.ytdMonto} />, sub: `${fmt.int(kpis.ytdPiezas)} pz`,
      nota: yoyAcum != null ? <><span style={tonoV(yoyAcum)}>{sig(yoyAcum)}</span> vs {anioPrev} a {MESES_LARGO[hastaYoy - 1].toLowerCase()}</> : null },
    cfg.aCosto ? { eti: 'Agotados que sí vende', v: fmt.int(agotadosVende), chico: 'SKUs', color: agotadosVende > 0 ? P.red : undefined, onClick: () => setRapido('agot'),
      sub: 'en cero en su inventario y con venta en 3 meses',
      nota: sinVenta3 > 0 ? <><b>{fmt.int(sinVenta3)} SKUs</b> con inventario y sin venta en 3 meses</> : null } : null,
    cfg.dim ? { eti: mesDim ? `Clientes finales en ${MESES_LARGO[mesDim - 1].toLowerCase()}` : 'Clientes finales', v: cdm ? fmt.int(cdm.clientes) : '—',
      sub: cdm ? `${fmt.int(cdm.nuevos)} nuevos · ${fmt.int(cdm.recurrentes)} que ya compraban` : (dimCarga ? 'cargando…' : 'sin detalle del mes'),
      nota: cdm ? `${fmt.int(cdm.vendedores)} vendedores con venta` : null } : null,
    pcsAnioTot > 0 ? { eti: 'PCs armadas con nuestros componentes', v: fmt.int(pcsAnioTot), chico: 'en el año',
      sub: `${fmt.int(pcMes[mesRef - 1].pcs)} en ${MESES_LARGO[mesRef - 1].toLowerCase()}`,
      nota: enCurso && mesRef !== mesActual ? `${fmt.int(pcMes[mesActual - 1].pcs)} en lo que va de ${MESES_LARGO[mesActual - 1].toLowerCase()}` : null } : null,
  ];

  return (
    <Recuadro>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Cifras cifras={cifras} />
      {cfg.aCosto && interno && sinMapear.skus > 0 ? (
        <div style={{ fontSize: 11.5, color: theme.textMuted, padding: '0 6px' }}>{fmt.int(sinMapear.skus)} claves de PCEL sin SKU nuestro asignado ({fmt.int(sinMapear.piezas)} pz en el año): salen con su clave de PCEL.</div>
      ) : null}

      {/* Evolución mensual + inventario por familia y por marca (pays chicos; tocar filtra la tabla) */}
      <div className="rej-angosta" style={{ display: 'grid', gridTemplateColumns: cfg.dim ? 'minmax(0, 1.55fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1.7fr) minmax(0, 1fr) minmax(0, 1fr)', gap: 12, alignItems: 'stretch' }}>
        <TimelineLineal mesesRango={mesesRango} theme={theme} P={P}
          data={timelineMeses} sums={timelineSums} rango={rango} onChangeRango={setRango}
          anio={anio} anioPrev={anioPrev} mesActual={mesActual} />
        <PayChico titulo="Inventario por familia" filas={familiasPay} selected={familiaFilter} onSelect={setFamiliaFilter} />
        <PayChico titulo="Inventario por marca" filas={marcasInv} selected={marcaFilter} onSelect={setMarcaFilter} />
        {cfg.dim ? (
          <PayChico titulo="Físico vs en línea" pie={`sell out ${anio}`} vacio={dimCarga ? 'Cargando…' : 'Sin detalle por sucursal'}
            filas={fvl ? [{ name: 'Físico', valor: fvl.fisico, color: P.accent, fijo: true }, { name: 'En línea', valor: fvl.linea, color: P.purple, fijo: true }] : []}
            nota={fvl && fvl.canales.length ? <>En línea: {fvl.canales.map((c, i) => <span key={c.label}>{i ? ' · ' : ''}{c.label} <b style={{ color: theme.text }}>{fmt.money(c.monto)}</b></span>)}</> : null} />
        ) : null}
      </div>

      {/* Dicotech: sucursales como lista (con su tira de meses) y, debajo, vendedores y clientes finales */}
      {cfg.dim ? (
        <>
          <SucursalesLista P={P} filas={sucursales} mesRef={mesDim} hastaMes={mesDim || mesActual} selected={sucFilter} onSelect={setSucFilter} cargando={dimCarga} />
          <div className="rej-angosta" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12, alignItems: 'start' }}>
            <RankingVendedores P={P} dim={dim} anio={anio} mesRef={mesDim} vend={vend} sucursal={sucFilter}
              sucursalLabel={sucFilter ? (sucursales.find((x) => x.key === sucFilter)?.label || sucFilter) : null} onQuitarSucursal={() => setSucFilter(null)} />
            <RankingClientes P={P} dim={dim} anio={anio} mesRef={mesDim} sucursal={sucFilter}
              sucursalLabel={sucFilter ? (sucursales.find((x) => x.key === sucFilter)?.label || sucFilter) : null} onQuitarSucursal={() => setSucFilter(null)} />
          </div>
        </>
      ) : null}

      {/* Ensambles: PCs armadas por mes y componentes que se van en PCs */}
      {pcsAnioTot > 0 && (
        <EnsamblesV5 P={P} pcMes={pcMes} mezcla={mezcla} mesRef={mesRef} mesActual={mesActual} componentes={componentes}
          descripcionDe={(sku) => roadmapMap.get(sku)?.descripcion || ''}
          rangoTxt={`${MESES[meses3[0].mes - 1].toLowerCase()} a ${MESES[meses3[2].mes - 1].toLowerCase()}`} />
      )}

      {/* Tabla SKU */}
      <TablaSKU clienteKey={clienteKey} theme={theme} P={P} isDark={isDark} apoyosSku={apoyosSku} ensPorSku={ensPorSku}
        rows={filas} busqueda={busqueda} onChangeBusqueda={setBusqueda}
        orden={orden} onToggleSort={toggleSort}
        maxCelda={maxCelda} mesActual={mesActual}
        unidad={unidad} onUnidad={setUnidad}
        marcaFilter={marcaFilter} onClearMarca={() => setMarcaFilter(null)}
        familiaFilter={familiaFilter} onClearFamilia={() => setFamiliaFilter(null)}
        skuOpen={skuOpen}
        onToggleSku={(sku) => setSkuOpen((prev) => prev === sku ? null : sku)}
        anio={anio} anioPrev={anioPrev}
        inventarioSucursalMap={inventarioSucursalMap}
        skuMesRaw={skuMesRaw}
        rapido={rapido} onRapido={setRapido} venta3={venta3} dias3={dias3} inventarioMap={inventarioMap}
        interno={interno} objetivoDias={objetivoDias} marcaDe={marcaDe} cfg={cfg} codigosPcel={codigosPcel} meses3={meses3}
      />
    </div>
    </Recuadro>
  );
}

// ═══════════════ Timeline Lineal ═══════════════
function TimelineLineal({ theme, P, data, sums, rango, onChangeRango, anio, anioPrev, mesActual, mesesRango = [] }) {
  // Serie completa del año: los meses fuera de los trimestres marcados se atenúan (no desaparecen).
  const datos = data.map((d) => ({ x: d.label, mes: d.mes, actual: d.futuro ? null : d.sellIn, anterior: d.sellInPrev }));
  const series = [
    { key: 'actual', label: `SO ${anio}`, tipo: 'principal' },
    { key: 'anterior', label: `SO ${anioPrev}`, tipo: 'anterior' },
  ];
  const sel = new Set(mesesRango);
  const atenuados = datos.map((d, i) => (sel.has(d.mes) ? null : i)).filter((i) => i != null);
  const mesActivo = datos.findIndex((d) => d.mes === mesActual);
  const resumen = `${etiquetaTrimestres(rango)} · ${fmt.money(sums.s2026)} · ${mesesRango.length} ${mesesRango.length === 1 ? 'mes' : 'meses'}`;
  return (
    <Panel titulo="Evolución mensual del sell out"
      acciones={<SelectorTrimestres value={rango} onChange={onChangeRango} resumen={resumen} />}>
      <div data-caja="" style={{ display: 'flex', gap: 14, padding: '2px 0 8px', flexWrap: 'wrap', marginBottom: 6 }}>
        <SumStat theme={theme} k={<><Dot color={theme.textMuted} dashed />SO {anioPrev}</>} v={<MontoAuto v={sums.s2025} />} vColor={theme.textMuted} />
        <SumStat theme={theme} k={<><Dot color={P.accent} />SO {anio}</>} v={<MontoAuto v={sums.s2026} />} vColor={theme.text} />
        {sums.deltaYoY != null && (
          <SumStat theme={theme} k="Δ YoY" v={`${sums.deltaYoY >= 0 ? '+' : ''}${sums.deltaYoY.toFixed(1)}%`} vColor={sums.deltaYoY >= 0 ? P.green : P.red} />
        )}
      </div>
      <GraficaLineas datos={datos} series={series} formato={fmt.money} alto={240} mesActivo={mesActivo} mesesAtenuados={atenuados} />
    </Panel>
  );
}

function Dot({ color, dashed }) {
  return (
    <span style={{ display: 'inline-block', width: 8, height: dashed ? 0 : 2, borderRadius: 1, background: dashed ? 'transparent' : color, borderTop: dashed ? `2px dashed ${color}` : 'none', marginRight: 4 }} />
  );
}
function SumStat({ theme, k, v, vColor }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 8.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>{k}</div>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.015em', color: vColor || theme.text, fontVariantNumeric: 'tabular-nums' }}>{v}</div>
    </div>
  );
}

// ═══════════════ Tabla SKU ═══════════════
function TablaSKU({ clienteKey, theme, P, isDark, apoyosSku, ensPorSku, rows, busqueda, onChangeBusqueda, orden, onToggleSort, maxCelda, mesActual, unidad = 'piezas', onUnidad = () => {}, marcaFilter, onClearMarca, familiaFilter, onClearFamilia, skuOpen, onToggleSku, anio, inventarioSucursalMap, rapido = 'todos', onRapido = () => {}, venta3, dias3, inventarioMap, interno = false, objetivoDias = 90, cfg = CFG.digitalife, codigosPcel, meses3 = [] }) {
  const [tope, setTope] = useState(filasIniciales); // rendimiento: se montan 120 filas (40 con dedo) y «Mostrar más» añade de 200 en 200
  const cajaRef = useCajaTactil();
  const fmtU = fmtUnidad(unidad);
  // Heat pill · idéntico a SI V2 (4 niveles Apple iOS blue)
  const heatCell = (v) => {
    if (v == null || v === 0) return null;
    if (v < 0) return { bg: `${P.red}22`, color: P.red, weight: 600 };
    const r = v / maxCelda;
    const b = P.accent;
    if (r > 0.75) return { bg: b, color: '#FFF', weight: 600 };
    if (r > 0.50) return { bg: isDark ? 'rgba(10,132,255,0.45)' : `${b}59`, color: '#FFF', weight: 600 };
    if (r > 0.25) return { bg: `${b}2E`, color: theme.text };
    return { bg: `${b}14`, color: theme.textMuted };
  };

  return (
    <div style={{ padding: '4px 2px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 500, color: theme.textMuted, marginRight: 4 }}>Detalle por SKU</span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', background: RELLENO, borderRadius: 999, height: 30, fontSize: 12, color: theme.textMuted, flex: 1, minWidth: 160, maxWidth: 260 }}>
          <Search size={12} />
          <input value={busqueda} onChange={(e) => onChangeBusqueda(e.target.value)}
            placeholder="Buscar SKU o producto"
            style={{ border: 0, outline: 0, background: 'transparent', flex: 1, minWidth: 0, fontFamily: TYPO.fontText, fontSize: 12, color: theme.text }} />
        </div>
        <FiltroBoton theme={theme} P={P} opciones={cfg.rapidos} valor={rapido} onElegir={onRapido} />
        {marcaFilter && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 10px', height: 30, borderRadius: 999, background: `${colorMarca(marcaFilter)}22`, color: colorMarca(marcaFilter), fontSize: 12, fontWeight: 600 }}>
            {marcaFilter}
            <button onClick={onClearMarca} style={{ background: 'transparent', border: 0, cursor: 'pointer', padding: 0, color: 'inherit', fontSize: 14, lineHeight: 1 }} title="Quitar filtro">×</button>
          </span>
        )}
        {familiaFilter && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 10px', height: 30, borderRadius: 999, background: `${P.accent}22`, color: P.accent, fontSize: 12, fontWeight: 600 }}>
            {familiaFilter}
            <button onClick={onClearFamilia} style={{ background: 'transparent', border: 0, cursor: 'pointer', padding: 0, color: 'inherit', fontSize: 14, lineHeight: 1 }} title="Quitar filtro">×</button>
          </span>
        )}
        <span style={{ marginLeft: 'auto', fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', fontSize: 11.5, color: theme.textMuted }}>
          <strong style={{ color: theme.text, fontWeight: 600 }}>{rows.length}</strong> SKUs
        </span>
        <SelectorUnidad unidad={unidad} onChange={onUnidad} />
      </div>
      <div ref={cajaRef} className="tabla-sku" data-ocultar="3" style={{ overflowX: 'auto', maxHeight: '65vh' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
          <thead>
            <tr>
              <th style={headStyle(theme)}>SKU</th>
              <th style={headStyle(theme)}>Descripción</th>
              {MESES.map((m, i) => (
                <SortableHeader key={m} theme={theme} col={`m:${i}`} label={m} orden={orden} onToggleSort={onToggleSort} align="right" tenue={i + 1 > mesActual} />
              ))}
              <SortableHeader theme={theme} col="promedio" label="Prom." orden={orden} onToggleSort={onToggleSort} align="right" />
              <SortableHeader theme={theme} col="total" label="Total" orden={orden} onToggleSort={onToggleSort} align="right" />
              <SortableHeader theme={theme} col="invStock" label="Inv." orden={orden} onToggleSort={onToggleSort} align="right" />
              <SortableHeader theme={theme} col="dias" label="Días" orden={orden} onToggleSort={onToggleSort} align="right" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={2 + MESES.length + 4} style={{ padding: '32px', textAlign: 'center', color: theme.textMuted }}>Sin SKUs para los filtros seleccionados.</td></tr>
            )}
            {rows.slice(0, tope).map((r) => {
              const clickable = typeof onToggleSku === 'function';
              const isOpen = skuOpen === r.sku;
              return (
                <React.Fragment key={r.sku}>
                <tr
                  onClick={() => clickable && onToggleSku(r.sku)}
                  style={{
                    cursor: clickable ? 'pointer' : 'default',
                    background: isOpen ? (isDark ? 'rgba(10,132,255,0.10)' : 'rgba(0,122,255,0.06)') : 'transparent',
                    transition: 'background 200ms cubic-bezier(.4,0,.2,1)',
                  }}
                  onMouseEnter={(e) => { if (clickable && !isOpen) e.currentTarget.style.background = `${theme.text}05`; }}
                  onMouseLeave={(e) => { if (clickable && !isOpen) e.currentTarget.style.background = 'transparent'; }}>
                  <td style={{ ...cellStyle(theme), fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', color: (clickable && isOpen) ? P.accent : theme.text, fontWeight: clickable ? 600 : 400 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                      {clickable && <ChevronRight size={11} style={{ color: isOpen ? P.accent : theme.textSubtle, transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform 280ms cubic-bezier(.4,0,.2,1)' }} />}
                      {r.sku}
                      {interno && <PillApoyoSku a={apoyosSku?.get?.(r.sku)} />}
                    </span>
                  </td>
                  <td style={{ ...cellStyle(theme), color: theme.textMuted, maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.descripcion}>{r.descripcion}</td>
                  {(unidad === 'monto' ? r.montos : r.piezas).map((v, i) => {
                    const h = heatCell(v);
                    return (
                      <td key={i} style={{ ...cellStyle(theme, 'right'), padding: '3px 3px', fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', opacity: i + 1 > mesActual ? 0.5 : 1 }}>
                        {h ? (
                          <span style={{
                            display: 'inline-block', padding: '2px 5px', borderRadius: 6,
                            background: h.bg, color: h.color, fontWeight: h.weight || 500,
                            minWidth: 0, textAlign: 'right',
                          }}>{fmtU(v)}</span>
                        ) : (
                          <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>
                        )}
                      </td>
                    );
                  })}
                  <td style={{ ...cellStyle(theme, 'right'), fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums' }}>{r.promedio > 0 ? fmtU(r.promedio) : '—'}</td>
                  <td style={{ ...cellStyle(theme, 'right'), fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{r.total > 0 ? fmtU(r.total) : '—'}{ensPorSku?.get?.(r.sku) > 0 ? <div title="Piezas que salieron dentro de PCs armadas este año (ya sumadas)" style={{ fontSize: 10, fontWeight: 500, color: P.purple, whiteSpace: 'nowrap' }}>{fmt.int(ensPorSku.get(r.sku))} en PCs</div> : null}</td>
                  <td style={{ ...cellStyle(theme, 'right'), fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', fontWeight: 600, color: r.invStock > 0 ? theme.text : theme.textMuted }}>{r.invStock > 0 ? fmt.int(r.invStock) : '—'}</td>
                  <td style={{ ...cellStyle(theme, 'right') }}><PillDias dias={r.dias} stock={r.invStock} vende={r.p3 > 0} objetivo={objetivoDias} /></td>
                </tr>
                {isOpen && (
                  <tr>
                    <td colSpan={2 + MESES.length + 4} style={{ padding: 0, border: 0 }}>
                      {cfg.dim ? (
                        <DrillDicotech clienteKey={clienteKey} P={P} skuRow={r} inv={inventarioMap?.get(r.sku)} anio={anio}
                          venta3={venta3?.get(r.sku)} dias3={dias3} meses3={meses3} invSuc={inventarioSucursalMap?.get(r.sku) || []}
                          interno={interno} onClose={() => onToggleSku(r.sku)} />
                      ) : cfg.aCosto ? (
                        <DrillPcel clienteKey={clienteKey} P={P} skuRow={r} inv={inventarioMap?.get(r.sku)} anio={anio}
                          venta3={venta3?.get(r.sku)} dias3={dias3} codigos={[...(codigosPcel?.get(r.sku) || [])]} interno={interno}
                          onClose={() => onToggleSku(r.sku)} />
                      ) : (
                        <DrillDigitalife clienteKey={clienteKey} P={P} skuRow={r} inv={inventarioMap?.get(r.sku)} anio={anio}
                          venta3={venta3?.get(r.sku)} dias3={dias3} invSuc={inventarioSucursalMap?.get(r.sku) || []}
                          ensAnio={ensPorSku?.get?.(r.sku) || 0} totalAnio={r.piezas.reduce((a, b) => a + b, 0)} interno={interno}
                          onClose={() => onToggleSku(r.sku)} />
                      )}
                    </td>
                  </tr>
                )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        {rows.length > tope && (
          <div style={{ padding: '10px 16px', textAlign: 'center', fontSize: 11, color: theme.textMuted }}>
            Mostrando {tope} de {rows.length} · <button type="button" onClick={() => setTope((t) => t + 200)} style={{ border: 'none', background: 'none', color: theme.accent || '#007AFF', cursor: 'pointer', fontSize: 11, fontWeight: 600, padding: '6px 4px' }}>Mostrar 200 más</button>
          </div>
        )}
      </div>
    </div>
  );
}

// Los filtros de la tabla van escondidos en un botón: al tocarlo sale la lista de los que se pueden aplicar.
function FiltroBoton({ theme, P, opciones = [], valor, onElegir }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  useEffect(() => {
    if (!pos) return undefined;
    const cerrar = (e) => { if (!e.target.closest?.('[data-filtro-so]')) setPos(null); };
    const fuera = () => setPos(null);
    document.addEventListener('pointerdown', cerrar); window.addEventListener('resize', fuera); window.addEventListener('scroll', fuera, true);
    return () => { document.removeEventListener('pointerdown', cerrar); window.removeEventListener('resize', fuera); window.removeEventListener('scroll', fuera, true); };
  }, [pos]);
  const abrir = () => {
    if (pos) return setPos(null);
    const r = ref.current.getBoundingClientRect();
    return setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 248)) });
  };
  const activo = valor && valor !== 'todos';
  const etiqueta = opciones.find(([id]) => id === valor)?.[1] || 'Todos';
  return (
    <>
      <button ref={ref} type="button" data-filtro-so="" onClick={abrir} aria-haspopup="listbox" aria-expanded={!!pos}
        style={{ border: 0, cursor: 'pointer', borderRadius: 999, padding: '0 12px', height: 30, display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: TYPO.fontText, fontSize: 12, whiteSpace: 'nowrap', background: activo ? P.accent : RELLENO, color: activo ? '#FFF' : theme.text }}>
        <SlidersHorizontal size={12} />{activo ? etiqueta : 'Filtros'}<ChevronDown size={12} />
      </button>
      {pos ? createPortal(
        <div data-filtro-so="" role="listbox" style={{ position: 'fixed', top: pos.top, left: pos.left, width: 240, zIndex: 1000, background: theme.surface, color: theme.text, borderRadius: 16, padding: 6, boxShadow: '0 12px 40px rgba(0,0,0,0.35)', fontFamily: TYPO.fontText }}>
          {opciones.map(([id, l]) => (
            <button key={id} type="button" role="option" aria-selected={valor === id} onClick={() => { onElegir(id); setPos(null); }}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%', border: 0, cursor: 'pointer', textAlign: 'left', borderRadius: 10, padding: '9px 10px', fontSize: 13, background: valor === id ? RELLENO : 'transparent', color: theme.text }}>
              {l}{valor === id ? <Check size={14} color={P.accent} /> : null}
            </button>
          ))}
        </div>, document.body) : null}
    </>
  );
}
function SortableHeader({ theme, col, label, orden, onToggleSort, align, tenue = false }) {
  const active = orden.col === col;
  const Icon = !active ? ChevronsUpDown : orden.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th style={{ ...headStyle(theme), textAlign: align || 'left', cursor: 'pointer', opacity: tenue && !active ? 0.5 : 1 }} onClick={() => onToggleSort(col)} title="Ordenar de mayor a menor">
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: active ? (theme.accent || '#007AFF') : theme.textMuted, fontWeight: active ? 700 : 500 }}>{label}<Icon size={active ? 10 : 9} style={{ opacity: active ? 1 : 0.45, flex: 'none' }} /></span>
    </th>
  );
}
function headStyle(theme) {
  return {
    position: 'sticky', top: 0, background: theme.surface, textAlign: 'left',
    fontFamily: TYPO.fontText, fontSize: 11, color: theme.textMuted, fontWeight: 500, padding: '6px 4px', whiteSpace: 'nowrap',
  };
}
function cellStyle(theme, align) {
  return {
    padding: '5px 5px',
    verticalAlign: 'middle', textAlign: align || 'left',
  };
}

