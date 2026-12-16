// SellOutClienteV2 · rediseño Apple V2 · exclusivo Digitalife
// ─ Hero editorial narrativo con 3 stats
// ─ 4 KPI cards planas (MTD · YTD · YoY · Inv. Digitalife)
// ─ Timeline lineal SO 2025 vs 2026 + filtros Q + sums row
// ─ Composición sucursal (interactiva, filtra tabla) — basada en inventario cliente
// ─ Composición marca (interactiva, filtra tabla)
// ─ Tabla SKU con Roadmap chip + 12 meses heat + Inv. Digitalife

import { compacto } from '../../lib/format.js';
import Monto, { CajaMonto, MontoAuto, HERO_REJILLA } from '../../components/kit/Monto';
import { useCajaTactil, filasIniciales } from '../../lib/useCajaTactil';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EnsamblesResumen from './sellout/EnsamblesResumen';
import { useUnidadDetalle, fmtUnidad, SelectorUnidad } from './sellin/unidad.jsx';
import { useRoadmap, useInventarioCliente } from '../../lib/queries';
import { useApoyosPorSku } from './pagosv3/datosApoyos';
import { PillApoyoSku } from './pagosv3/TablaApoyo';

import { disponibilidadDeCampos } from '../../lib/disponibilidad';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { Cargando, Panel, Pill, GraficaLineas, SelectorTrimestres, usePersistTrimestres, etiquetaTrimestres } from '../../components/kit';
import SinAcceso from '../../components/SinAcceso';
import BloquePrecioCosto from './sellout/PrecioCosto';
import { usePerfil } from '../../lib/perfilContext';
import { puedeVerPestanaCliente } from '../../lib/permisos';
import { Search, ArrowUpDown, ArrowUp, ArrowDown, ChevronRight } from 'lucide-react';
import { fetchAll as fetchAllCentral } from '../../lib/queries';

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

  const anio = new Date().getFullYear();
  const anioPrev = anio - 1;

  // Datos compartidos via React Query
  const { data: roadmap = [] } = useRoadmap();
  const { data: inventarioCliente = [] } = useInventarioCliente(clienteKey);
  const { data: apoyosSku } = useApoyosPorSku(clienteKey);

  const [loading, setLoading] = useState(true);
  const [mensual, setMensual] = useState([]);
  const [skuMesRaw, setSkuMesRaw] = useState([]);
  const [modelosEns, setModelosEns] = useState([]);   // v_sellout_ensambles_modelo
  const [pcsModelo, setPcsModelo] = useState(() => new Map());   // v_sellout_ensambles_pcs_modelo (PCs por equipo)
  const [inventarioSucursal, setInventarioSucursal] = useState([]);
  const [marcaMes, setMarcaMes] = useState([]);
  const [rango, setRango, rangoPersistido] = usePersistTrimestres(`sellOut:${clienteKey}`, () => new Set(['Q3']));
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState({ col: null, dir: null }) /* sin elegir columna = orden del roadmap */;
  const [marcaFilter, setMarcaFilter] = useState(null);
  const [familiaFilter, setFamiliaFilter] = useState(null);
  const [skuOpen, setSkuOpen] = useState(null); // sku actualmente expandido en drill

  useEffect(() => {
    setLoading(true);
    (async () => {
      const [mes, skuMes, invSuc, mrcMes, modelosEns, pcsModelo] = await Promise.all([
        fetchAll('v_sellout_digitalife_mensual', 'anio,mes,piezas,monto,tx,skus_distintos,clientes_distintos,facturas,piezas_ensamble,monto_ensamble,ensambles'),
        // Ensambles (2026-09-28): piezas sumadas; monto estimado a precio promedio; las dos partes vienen separadas.
        fetchAll('v_sellout_digitalife_sku_mes', 'sku,anio,mes,piezas,monto,piezas_suelto,monto_suelto,piezas_ensamble,monto_ensamble',
          (q) => q.in('anio', [anioPrev, anio])),
        fetchAll('v_inventario_cliente_sucursal_ultimo', 'sku,sucursal,stock,valor,costo_convenio,anio,semana',
          (q) => q.eq('cliente', clienteKey)),
        fetchAll('v_sellout_digitalife_marca_mes', 'marca,anio,mes,piezas,monto,tx,skus_distintos',
          (q) => q.in('anio', [anioPrev, anio])),
        fetchAll('v_sellout_ensambles_modelo', 'ensamble,sku,descripcion,marca,piezas,ensambles,primera_fecha,ultima_fecha,monto', (q) => q.eq('cliente', clienteKey)),
        // PCs por modelo contadas por equipo (2026-12-01): `ensambles` de la vista anterior cuenta folios por componente.
        fetchAll('v_sellout_ensambles_pcs_modelo', 'ensamble,pcs,pedidos', (q) => q.eq('cliente', clienteKey)).catch(() => []),
      ]);
      setPcsModelo(new Map((pcsModelo || []).map((r) => [r.ensamble, Number(r.pcs) || 0])));
      setModelosEns(modelosEns);
      setMensual(mes);
      setSkuMesRaw(skuMes);
      setInventarioSucursal(invSuc);
      setMarcaMes(mrcMes);
      setLoading(false);
    })();
  }, [clienteKey, anio, anioPrev]);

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

  // Ensambles del año y del mes (piezas reales, monto estimado a precio promedio suelto).
  const ens = useMemo(() => {
    let ytdPz = 0, ytdMonto = 0, ytdN = 0, mtdPz = 0, mtdMonto = 0, mtdN = 0;
    for (const r of mensual) {
      if (Number(r.anio) !== anio || Number(r.mes) > mesActual) continue;
      ytdPz += Number(r.piezas_ensamble) || 0; ytdMonto += Number(r.monto_ensamble) || 0; ytdN += Number(r.ensambles) || 0;
      if (Number(r.mes) === mesActual) { mtdPz += Number(r.piezas_ensamble) || 0; mtdMonto += Number(r.monto_ensamble) || 0; mtdN += Number(r.ensambles) || 0; }
    }
    return { ytdPz, ytdMonto, ytdN, mtdPz, mtdMonto, mtdN };
  }, [mensual, anio, mesActual]);
  const familiaDeSku = useCallback((sku) => roadmapMap.get(sku)?.familia || '', [roadmapMap]);
  const ensPorSku = useMemo(() => {
    const m = new Map();
    for (const r of skuMesRaw) { if (Number(r.anio) !== anio) continue; const pz = Number(r.piezas_ensamble) || 0; if (pz > 0) m.set(r.sku, (m.get(r.sku) || 0) + pz); }
    return m;
  }, [skuMesRaw, anio]);
  const modelos = useMemo(() => {
    const m = new Map();
    for (const r of modelosEns) {
      const k = r.ensamble || '(sin modelo)';
      const c = m.get(k) || { ensamble: k, componentes: [], piezas: 0, monto: 0, ensambles: 0, ultima: null };
      c.componentes.push({ sku: r.sku, piezas: Number(r.piezas) || 0, descripcion: r.descripcion || '' });
      c.piezas += Number(r.piezas) || 0; c.monto += Number(r.monto) || 0; c.ensambles = Math.max(c.ensambles, Number(r.ensambles) || 0);
      if (!c.ultima || String(r.ultima_fecha) > c.ultima) c.ultima = String(r.ultima_fecha || '');
      m.set(k, c);
    }
    return [...m.values()].map((c) => ({ ...c, ensambles: pcsModelo.has(c.ensamble) ? pcsModelo.get(c.ensamble) : c.ensambles, componentes: c.componentes.sort((a, b) => b.piezas - a.piezas) })).sort((a, b) => b.piezas - a.piezas);
  }, [modelosEns, pcsModelo]);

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
          _key: key,
        });
      }
    }
    return m;
  }, [inventarioCliente]);

  const invTotales = useMemo(() => {
    let stock = 0, valor = 0, skus = 0;
    for (const [, v] of inventarioMap) { stock += v.stock; valor += v.valor; if (v.stock > 0) skus++; }
    return { stock, valor, skus };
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

  // Marca YTD (sell out)
  const marcaYTD = useMemo(() => {
    const map = new Map(); const mapPrev = new Map();
    for (const r of marcaMes) {
      const key = r.marca || '(sin marca)';
      const tgt = r.anio === anio ? map : (r.anio === anioPrev ? mapPrev : null);
      if (!tgt) continue;
      if (r.mes > mesActual) continue;
      const acc = tgt.get(key) || { name: key, monto: 0, piezas: 0, skus: 0 };
      acc.monto += Number(r.monto) || 0;
      acc.piezas += Number(r.piezas) || 0;
      acc.skus = Math.max(acc.skus, Number(r.skus_distintos) || 0);
      tgt.set(key, acc);
    }
    const out = [];
    for (const [k, v] of map) {
      const prev = mapPrev.get(k);
      out.push({
        ...v,
        color: marcaColor(v.name),
        prevMonto: prev?.monto || 0,
        yoy: prev && prev.monto > 0 ? ((v.monto - prev.monto) / prev.monto * 100) : null,
      });
    }
    return out.sort((a, b) => b.monto - a.monto);
  }, [marcaMes, anio, anioPrev, mesActual]);

  const totalYTD = useMemo(() => ({
    monto: kpis.ytdMonto,
    piezas: kpis.ytdPiezas,
  }), [kpis]);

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
      if (marcaFilter && String(r.marca || '').trim().toLowerCase() !== String(marcaFilter || '').trim().toLowerCase()) continue;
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
      rows.push({
        ...r, piezas, montos, total, promedio,
        vendido: tieneVenta,
        invStock: inv?.stock || 0,
        invValor: inv?.valor || 0,
        invDias: inv?.dias_sin_venta || null,
      });
    }
    if (orden.col && orden.dir) {
      const factor = orden.dir === 'asc' ? 1 : -1;
      rows.sort((a, b) => ((a[orden.col] || 0) - (b[orden.col] || 0)) * factor);
    }
    return rows;
  }, [roadmapOrdenado, skusVendidos, skusConInventario, inventarioMap, matrizSku, busqueda, marcaFilter, familiaFilter, orden, mesActual, unidad]);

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

  // Narrativa
  const narrativa = () => {
    if (kpis.mtdMonto === 0) return `Sin datos de sell out para ${MESES_LARGO[mesActual - 1]}`;
    const marca1 = marcaYTD[0];
    const fam1 = familiasInvYTD[0];
    if (marca1) return `${marca1.name} lidera con ${fmt.money(marca1.monto)}`;
    if (fam1) return `${fam1.name} concentra el inventario`;
    return `Sell Out ${MESES_LARGO[mesActual - 1]} · ${fmt.money(kpis.mtdMonto)}`;
  };
  const subnarrativa = () => {
    const parts = [];
    parts.push(`${fmt.money(kpis.mtdMonto)} vendidos`);
    if (kpis.yoyMtd != null) parts.push(`${kpis.yoyMtd >= 0 ? '+' : ''}${kpis.yoyMtd.toFixed(1)}% YoY`);
    if (marcaYTD[0]) parts.push(`${marcaYTD[0].name} domina la mezcla`);
    return parts.join(' · ');
  };

  const heroBg = theme.heroCardBg || (isDark ? '#0A0A0C' : '#1C1C1E');

  if (loading) {
    return <Cargando pantalla="sellOut" label="Cargando Sell Out…" sub={`Trayendo sell out de ${clienteKey}`} minHeight={480} />;
  }

  return (
    <div style={{ fontFamily: TYPO.fontText, color: theme.text, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Hero */}
      <CajaMonto opciones={HERO_REJILLA} style={{
        background: heroBg, color: '#FFF', borderRadius: 12, padding: '14px 18px',
        display: 'grid', gridTemplateColumns: '1fr auto auto auto', gap: 20, alignItems: 'center',
      }}>
        <div>
          <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'rgba(255,255,255,0.55)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 7, height: 7, borderRadius: 999, background: '#5E5CE6' }} />
            Sell Out · Digitalife · {MESES_LARGO[mesActual - 1]} {anio} · sin IVA
          </span>
          <h2 style={{ fontFamily: TYPO.fontDisplay, fontSize: 20, fontWeight: 600, margin: '3px 0 2px', color: '#FFF', letterSpacing: '-0.025em' }}>
            {narrativa()}
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11.5, maxWidth: 440, lineHeight: 1.4, margin: 0 }}>
            {subnarrativa()}
          </p>
        </div>
        <HeroStat k={`MTD ${MESES[mesActual - 1]}`} v={<Monto v={kpis.mtdMonto} />} sub={`${fmt.int(kpis.mtdPiezas)} pzs`} />
        <HeroStat k={`YTD ${anio}`} v={<Monto v={kpis.ytdMonto} />} sub={`${fmt.int(kpis.ytdPiezas)} pzs`} />
        <HeroStat k={`YoY ${MESES[mesActual - 1]}`} v={kpis.yoyMtd != null ? `${kpis.yoyMtd >= 0 ? '+' : ''}${kpis.yoyMtd.toFixed(1)}%` : '—'} sub={`vs ${anioPrev}`} valColor={kpis.yoyMtd == null ? undefined : kpis.yoyMtd >= 0 ? P.green : P.red} />
      </CajaMonto>

      {/* KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
        <KpiCard theme={theme} P={P}
          eyebrow={`MTD · ${MESES[mesActual - 1]}`}
          badge={kpis.yoyMtd != null ? { l: `${kpis.yoyMtd >= 0 ? '+' : ''}${Math.round(kpis.yoyMtd)}%`, tone: kpis.yoyMtd >= 0 ? 'good' : 'warn' } : null}
          title="sell out del mes"
          big={<Monto v={kpis.mtdMonto} />}
          bigSmall={`${fmt.int(kpis.mtdPiezas)} pz`}
          sub={<>{kpis.mtdPrev > 0 ? <><strong style={{ color: kpis.yoyMtd >= 0 ? P.green : P.red, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}><Monto v={kpis.mtdMonto - kpis.mtdPrev} chico signo /></strong> vs {MESES[mesActual - 1]} {anioPrev}</> : `vs ${anioPrev} sin datos`} · {filas.length} SKUs</>}
        />
        <KpiCard theme={theme} P={P}
          eyebrow={`YTD · ${anio}`}
          badge={kpis.yoyYtd != null ? { l: `${kpis.yoyYtd >= 0 ? '+' : ''}${Math.round(kpis.yoyYtd)}%`, tone: kpis.yoyYtd >= 0 ? 'good' : 'warn' } : null}
          title="acumulado del año"
          big={<Monto v={kpis.ytdMonto} />}
          bigSmall={`${fmt.int(kpis.ytdPiezas)} pz`}
          sub={<>{marcaYTD.length} marcas · {familiasInvYTD.length} familias</>}
        />
        <KpiCard theme={theme} P={P}
          eyebrow={`MoM · vs ${MESES[Math.max(0, mesActual - 2)]}`}
          title="vs mes anterior"
          big={kpis.momPct != null ? `${kpis.momPct >= 0 ? '+' : ''}${kpis.momPct.toFixed(1)}%` : '—'}
          bigColor={kpis.momPct == null ? theme.text : kpis.momPct >= 0 ? P.green : P.red}
          sub={<><strong style={{ color: theme.text, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}><Monto v={kpis.mtdMonto} chico /></strong> vs <Monto v={kpis.momPrev} chico /></>}
        />
        <KpiCard theme={theme} P={P}
          eyebrow="Inv. Digitalife"
          title="stock disponible"
          big={fmt.int(invTotales.stock)}
          bigSmall={camposInv.valor && invTotales.valor > 0 ? <>pz · <Monto v={invTotales.valor} chico /></> : 'pz'}
          sub={<>{invTotales.skus} SKUs con stock · {familiasInvYTD.length} familias</>}
        />
        {ens.ytdPz > 0 && (
          <KpiCard theme={theme} P={P}
            eyebrow={`Ensambles · YTD ${anio}`}
            badge={{ l: 'estimado', tone: 'neutral' }}
            title="componentes nuestros dentro de PCs armadas"
            big={<Monto v={ens.ytdMonto} />}
            bigSmall={`${fmt.int(ens.ytdPz)} pz`}
            sub={<>ya sumado al sell out · {MESES[mesActual - 1]}: <strong style={{ color: theme.text, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}>{fmt.int(ens.mtdPz)} pz</strong></>}
          />
        )}
      </div>

      {/* Fila: Timeline + Inventario por familia */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', gap: 10, alignItems: 'start' }}>
        <TimelineLineal mesesRango={mesesRango} theme={theme} P={P}
          data={timelineMeses} sums={timelineSums} rango={rango} onChangeRango={setRango}
          anio={anio} anioPrev={anioPrev} mesActual={mesActual} />
        <InvFamiliaCard theme={theme} P={P} hayValor={camposInv.valor}
          familias={familiasInvYTD} totalStock={familiasInvTot.stock} totalValor={familiasInvTot.valor}
          selected={familiaFilter} onSelect={setFamiliaFilter} />
      </div>

      {/* Composición marca */}
      <MarcaCard theme={theme} P={P} marcas={marcaYTD} totalYTD={totalYTD}
        selected={marcaFilter} onSelect={setMarcaFilter} />

      {/* Ensambles medidos por PC (cuántas, con cuántos componentes nuestros) y por familia (2026-12-01) */}
      {ens.ytdPz > 0 && <EnsamblesResumen clienteKey={clienteKey} anio={anio} mes={mesActual} skuMes={skuMesRaw} familiaDe={familiaDeSku} montoMes={ens.mtdMonto} />}

      {/* Ensambles: qué PCs arma el cliente y qué componentes nuestros lleva cada una */}
      {modelos.length > 0 && <EnsamblesCard theme={theme} P={P} modelos={modelos} />}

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
      />
    </div>
  );
}

// ═══════════════ Hero Stat ═══════════════
function HeroStat({ k, v, sub, valColor }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', textAlign: 'right' }}>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'rgba(255,255,255,0.5)', fontWeight: 600 }}>{k}</div>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 22, fontWeight: 600, color: valColor || '#FFF', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{v}</div>
      <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>{sub}</div>
    </div>
  );
}

// ═══════════════ KPI Card ═══════════════
function KpiCard({ theme, P, eyebrow, badge, title, big, bigSmall, bigColor, sub }) {
  const badgeStyle = (tone) => {
    if (tone === 'good') return { bg: 'rgba(48,209,88,0.14)', color: '#0F8A3A' };
    if (tone === 'warn') return { bg: 'rgba(255,159,10,0.14)', color: '#B76E00' };
    return { bg: 'rgba(0,113,227,0.12)', color: P.accent };
  };
  return (
    <CajaMonto style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '12px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600 }}>{eyebrow}</div>
          <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, color: theme.text, marginTop: 1 }}>{title}</div>
        </div>
        {badge && (() => {
          const s = badgeStyle(badge.tone);
          return <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 999, background: s.bg, color: s.color }}>{badge.l}</span>;
        })()}
      </div>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 26, fontWeight: 600, letterSpacing: '-0.025em', color: bigColor || theme.text, marginTop: 4 }}>
        {big}
        {bigSmall && <span style={{ fontFamily: TYPO.fontText, fontSize: 12, color: theme.textMuted, fontWeight: 500, marginLeft: 4 }}>{bigSmall}</span>}
      </div>
      <div style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>{sub}</div>
    </CajaMonto>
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
    <Panel titulo="Evolución mensual · Sell Out" meta="combina trimestres para sumar"
      acciones={<SelectorTrimestres value={rango} onChange={onChangeRango} resumen={resumen} />}>
      <div data-caja="" style={{ display: 'flex', gap: 14, padding: '2px 0 8px', flexWrap: 'wrap', borderBottom: `1px solid ${theme.divider || theme.border}`, marginBottom: 6 }}>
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

function InvFamiliaCard({ theme, P, familias, totalStock, totalValor, selected, onSelect, hayValor = true }) {
  const [expanded, setExpanded] = useState(false);
  const TOP_N = 7; // familias visibles antes del "Ver más"
  // Usa VALOR ($) para proporciones — con fallback stock × costo_promedio
  const total = familias.reduce((s, f) => s + f.valor, 0);
  const anySelected = selected != null;
  const visibles = expanded ? familias : familias.slice(0, TOP_N);
  const ocultas = familias.length - TOP_N;
  const size = 240, cx = size / 2, cy = size / 2, rOuter = 108, rInner = 76;
  const arcs = [];
  if (total > 0) {
    let acc = 0;
    for (const f of familias) {
      const startAng = (acc / total) * Math.PI * 2 - Math.PI / 2;
      acc += f.valor;
      const endAng = (acc / total) * Math.PI * 2 - Math.PI / 2;
      const large = (endAng - startAng) > Math.PI ? 1 : 0;
      const x1 = cx + rOuter * Math.cos(startAng), y1 = cy + rOuter * Math.sin(startAng);
      const x2 = cx + rOuter * Math.cos(endAng),   y2 = cy + rOuter * Math.sin(endAng);
      const x3 = cx + rInner * Math.cos(endAng),   y3 = cy + rInner * Math.sin(endAng);
      const x4 = cx + rInner * Math.cos(startAng), y4 = cy + rInner * Math.sin(startAng);
      const d = `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${large} 0 ${x4} ${y4} Z`;
      arcs.push({ d, color: f.color, name: f.name });
    }
  }
  return (
    <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '14px 16px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6, gap: 8 }}>
        <h5 style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.015em', margin: 0, color: theme.text }}>
          Inventario por familia
        </h5>
        {anySelected && (
          <button onClick={() => onSelect(null)}
            style={{ background: 'transparent', border: 0, cursor: 'pointer', fontFamily: TYPO.fontText, fontSize: 10.5, fontWeight: 500, color: P.accent, padding: '2px 8px', borderRadius: 999 }}
            title="Quitar filtro">Ver todas ›</button>
        )}
      </div>
      {familias.length === 0 ? (
        <div style={{ padding: '30px 4px', textAlign: 'center', color: theme.textMuted, fontSize: 11 }}>Sin inventario</div>
      ) : (
        <div className="dona-leyenda" style={{ display: 'grid', gridTemplateColumns: `${size + 12}px minmax(0, 1fr)`, gap: 18, alignItems: 'center', marginTop: 4 }}>
          <div style={{ position: 'relative', width: size, height: size }}>
            <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
              {arcs.map((a, i) => {
                const isActive = selected === a.name;
                const isDim = anySelected && !isActive;
                return (
                  <path key={i} d={a.d} fill={a.color}
                    opacity={isDim ? 0.35 : 1}
                    stroke={theme.surface} strokeWidth={isActive ? 2 : 1}
                    style={{ cursor: 'pointer', transition: 'opacity 160ms' }}
                    onClick={() => onSelect(isActive ? null : a.name)} />
                );
              })}
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
              {anySelected ? (() => {
                const f = familias.find(x => x.name === selected);
                const pct = f && total > 0 ? (f.valor / total * 100) : 0;
                return (
                  <>
                    <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600, textAlign: 'center', padding: '0 6px' }}>{selected}</div>
                    <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: theme.text, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{pct.toFixed(0)}%</div>
                    <div style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 12, color: theme.textMuted, marginTop: 2 }}>{f ? (hayValor && f.valor > 0 ? fmt.money(f.valor) : `${fmt.int(f.stock)} pz`) : '—'}</div>
                  </>
                );
              })() : (
                <>
                  <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600 }}>{hayValor && totalValor > 0 ? 'Costo total' : 'Inventario'}</div>
                  <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 28, fontWeight: 700, letterSpacing: '-0.025em', color: theme.text, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{hayValor && totalValor > 0 ? <MontoAuto v={totalValor} /> : fmt.int(totalStock)}</div>
                  <div style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 12, color: theme.textMuted, marginTop: 2 }}>{hayValor && totalValor > 0 ? `${fmt.int(totalStock)} pz` : 'pz'} · {familias.length}</div>
                </>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignSelf: 'stretch' }}>
            <div style={{ fontFamily: TYPO.fontText, fontSize: 10, color: theme.textSubtle || theme.textMuted, fontStyle: 'italic', marginBottom: 2 }}>click filtra tabla</div>
            {visibles.map((f, i) => {
              const isActive = selected === f.name;
              const isDim = anySelected && !isActive;
              const pct = total > 0 ? (f.valor / total * 100) : 0;
              return (
                <div key={f.name}
                  onClick={() => onSelect(isActive ? null : f.name)}
                  style={{
                    display: 'grid', gridTemplateColumns: '12px minmax(0, 1fr) auto auto', gap: 10, alignItems: 'center',
                    padding: '5px 10px', margin: '0 -10px', borderRadius: 8,
                    cursor: 'pointer', opacity: isDim ? 0.45 : 1,
                    background: isActive ? `${f.color}18` : 'transparent',
                    transition: 'background 160ms, opacity 160ms',
                  }}
                  onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = `${theme.text}05`; }}
                  onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}>
                  <span style={{ width: 12, height: 12, borderRadius: 4, background: f.color }} />
                  <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 12.5, fontWeight: isActive ? 700 : 600, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                  <span style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 11, color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}>{pct.toFixed(1)}%</span>
                  <span style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 11.5, color: theme.text, fontWeight: 600, textAlign: 'right', minWidth: 60, fontVariantNumeric: 'tabular-nums' }}>{hayValor && f.valor > 0 ? fmt.money(f.valor) : `${fmt.int(f.stock)} pz`}</span>
                </div>
              );
            })}
            {ocultas > 0 && (
              <button onClick={() => setExpanded(x => !x)}
                style={{
                  marginTop: 6, padding: '6px 10px', borderRadius: 8, border: 0,
                  background: `${theme.text}06`, color: theme.textMuted, cursor: 'pointer',
                  fontFamily: TYPO.fontDisplay, fontSize: 11, fontWeight: 600,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                  transition: 'background 160ms',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = `${theme.text}10`; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = `${theme.text}06`; }}>
                {expanded ? `Ver menos ▴` : `+ ${ocultas} categorías más ▾`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════ Marca Card · tarjetas grandes con brand color ═══════════════
function MarcaCard({ theme, P, marcas, totalYTD, selected, onSelect }) {
  const total = marcas.reduce((s, x) => s + x.monto, 0);
  const anySelected = selected != null;
  const shade = (hex, pct) => {
    // Oscurece un hex #RRGGBB en pct (0..1)
    const h = hex.replace('#', '');
    const r = Math.max(0, Math.min(255, Math.round(parseInt(h.slice(0, 2), 16) * (1 - pct))));
    const g = Math.max(0, Math.min(255, Math.round(parseInt(h.slice(2, 4), 16) * (1 - pct))));
    const b = Math.max(0, Math.min(255, Math.round(parseInt(h.slice(4, 6), 16) * (1 - pct))));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  };
  return (
    <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '14px 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8, gap: 8 }}>
        <h5 style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.015em', margin: 0, color: theme.text }}>
          Sell Out por marca · YTD
        </h5>
        <div style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
          <span style={{ fontFamily: TYPO.fontText, fontSize: 11, color: theme.textMuted }}>
            {marcas.length} marcas · <span style={{ color: theme.textSubtle || theme.textMuted, fontStyle: 'italic' }}>click filtra tabla</span>
          </span>
          {anySelected && (
            <button onClick={() => onSelect(null)}
              style={{ background: 'transparent', border: 0, cursor: 'pointer', fontFamily: TYPO.fontText, fontSize: 10.5, fontWeight: 500, color: P.accent, padding: '2px 8px', borderRadius: 999 }}
              title="Quitar filtro">Ver todas ›</button>
          )}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, Math.min(marcas.length, 4))}, 1fr)`, gap: 10 }}>
        {marcas.length === 0 && (
          <div style={{ padding: '18px 4px', textAlign: 'center', color: theme.textMuted, fontSize: 11, gridColumn: '1 / -1' }}>Sin datos de marca</div>
        )}
        {marcas.map((m, i) => {
          const isActive = selected === m.name;
          const isDim = anySelected && !isActive;
          const pct = total > 0 ? (m.monto / total * 100) : 0;
          const dark = shade(m.color, 0.28);
          const yoyStr = m.yoy != null ? `${m.yoy >= 0 ? '+' : ''}${m.yoy.toFixed(0)}% YoY` : '—';
          return (
            <div
              key={m.name}
              onClick={() => onSelect(isActive ? null : m.name)}
              style={{
                padding: '14px 16px', borderRadius: 12,
                background: `linear-gradient(135deg, ${m.color} 0%, ${dark} 100%)`,
                border: `1px solid ${isActive ? 'rgba(255,255,255,0.6)' : 'transparent'}`,
                boxShadow: isActive ? '0 6px 18px rgba(0,0,0,0.14)' : '0 1px 3px rgba(0,0,0,0.06)',
                cursor: 'pointer', opacity: isDim ? 0.45 : 1,
                color: '#FFF', transition: 'transform 160ms, box-shadow 160ms, opacity 160ms',
                position: 'relative', overflow: 'hidden',
              }}
              onMouseEnter={(e) => { if (!isDim) e.currentTarget.style.transform = 'translateY(-1px)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 10, fontWeight: 700, opacity: 0.55 }}>#{i + 1}</span>
                {m.yoy != null && (
                  <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(255,255,255,0.20)', color: '#FFF' }}>{yoyStr}</span>
                )}
              </div>
              <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em' }}>{m.name}</div>
              <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 22, fontWeight: 600, letterSpacing: '-0.025em', marginTop: 2 }}><MontoAuto v={m.monto} /></div>
              <div style={{ fontFamily: TYPO.fontText, fontSize: 10.5, color: 'rgba(255,255,255,0.75)', marginTop: 1 }}>
                {pct.toFixed(0)}% de la mezcla · {fmt.int(m.piezas)} pz{m.skus ? ` · ${m.skus} SKUs` : ''}
              </div>
              <div style={{ marginTop: 10, height: 5, background: 'rgba(255,255,255,0.20)', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ height: '100%', background: '#FFF', borderRadius: 999, width: `${pct}%`, transition: 'width 400ms' }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ═══════════════ Tabla SKU ═══════════════
function TablaSKU({ clienteKey, theme, P, isDark, apoyosSku, ensPorSku, rows, busqueda, onChangeBusqueda, orden, onToggleSort, maxCelda, mesActual, unidad = 'piezas', onUnidad = () => {}, marcaFilter, onClearMarca, familiaFilter, onClearFamilia, skuOpen, onToggleSku, anio, anioPrev, inventarioSucursalMap, skuMesRaw }) {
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
    <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '12px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
        <h5 style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.015em', margin: 0, color: theme.text }}>
          Detalle por SKU
        </h5>
        {marcaFilter && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: `${marcaColor(marcaFilter)}18`, border: `1px solid ${marcaColor(marcaFilter)}40`, color: marcaColor(marcaFilter), fontFamily: TYPO.fontDisplay, fontSize: 10.5, fontWeight: 600 }}>
            Marca: {marcaFilter}
            <button onClick={onClearMarca} style={{ background: 'transparent', border: 0, cursor: 'pointer', padding: 0, color: 'inherit', fontSize: 14, lineHeight: 1, marginLeft: 2 }} title="Quitar filtro">×</button>
          </span>
        )}
        {familiaFilter && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: `${P.accent}18`, border: `1px solid ${P.accent}40`, color: P.accent, fontFamily: TYPO.fontDisplay, fontSize: 10.5, fontWeight: 600 }}>
            Familia: {familiaFilter}
            <button onClick={onClearFamilia} style={{ background: 'transparent', border: 0, cursor: 'pointer', padding: 0, color: P.accent, fontSize: 14, lineHeight: 1, marginLeft: 2 }} title="Quitar filtro">×</button>
          </span>
        )}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)', border: `1px solid ${theme.border}`, borderRadius: 999, height: 28, fontSize: 11, color: theme.textMuted, flex: 1, maxWidth: 280 }}>
          <Search size={12} />
          <input value={busqueda} onChange={(e) => onChangeBusqueda(e.target.value)}
            placeholder="Buscar SKU, descripción, marca…"
            style={{ border: 0, outline: 0, background: 'transparent', flex: 1, fontFamily: TYPO.fontText, fontSize: 11, color: theme.text }} />
        </div>
        <span style={{ marginLeft: 'auto', fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', fontSize: 10.5, color: theme.textMuted }}>
          <strong style={{ color: theme.text, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}>{rows.length}</strong> SKUs
        </span>
        <SelectorUnidad unidad={unidad} onChange={onUnidad} />
      </div>
      <div ref={cajaRef} className="tabla-sku" data-ocultar="3" style={{ overflowX: 'auto', maxHeight: '65vh' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
          <thead>
            <tr>
              <th style={headStyle(theme)}>SKU</th>
              <th style={headStyle(theme)}>Descripción</th>
              <th style={{ ...headStyle(theme), textAlign: 'center' }}>Roadmap</th>
              {MESES.map((m, i) => (
                <th key={m} style={{ ...headStyle(theme), textAlign: 'right', opacity: i + 1 > mesActual ? 0.5 : 1 }}>{m}</th>
              ))}
              <SortableHeader theme={theme} col="promedio" label="Prom." orden={orden} onToggleSort={onToggleSort} align="right" />
              <SortableHeader theme={theme} col="total" label="Total" orden={orden} onToggleSort={onToggleSort} align="right" />
              <SortableHeader theme={theme} col="invStock" label={<>Inv.<span className="tsku-larga"><br/>Digitalife</span></>} orden={orden} onToggleSort={onToggleSort} align="right" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={4 + MESES.length + 3} style={{ padding: '32px', textAlign: 'center', color: theme.textMuted }}>Sin SKUs para los filtros seleccionados.</td></tr>
            )}
            {rows.slice(0, tope).map((r) => {
              const rmpStyle = r.rdmp ? roadmapChipStyle(r.rdmp, P, theme) : null;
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
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {clickable && <ChevronRight size={11} style={{ color: isOpen ? P.accent : theme.textSubtle, transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform 280ms cubic-bezier(.4,0,.2,1)' }} />}
                      {r.sku}
                      {r.marca && <span title={r.marca} className="tsku-larga" style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.04em', color: marcaColor(r.marca), textTransform: 'uppercase' }}>{String(r.marca).slice(0, 2)}</span>}
                      <PillApoyoSku a={apoyosSku?.get?.(r.sku)} />
                      {ensPorSku?.get?.(r.sku) > 0 && <Pill tone="purple" size="xs" title={`${fmt.int(ensPorSku.get(r.sku))} pz salieron dentro de PCs armadas este año (ya sumadas)`}>{fmt.int(ensPorSku.get(r.sku))}<span className="tsku-larga"> en ensambles</span><span className="tsku-corta"> ens</span></Pill>}
                    </span>
                  </td>
                  <td style={{ ...cellStyle(theme), color: theme.textMuted, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.descripcion}>{r.descripcion}</td>
                  <td style={{ ...cellStyle(theme), textAlign: 'center' }}>
                    {rmpStyle ? <span style={{ display: 'inline-block', fontFamily: TYPO.fontDisplay, fontSize: 9, fontWeight: 700, letterSpacing: '0.04em', padding: '2px 6px', borderRadius: 4, background: rmpStyle.bg, color: rmpStyle.color }}>{r.rdmp}</span>
                      : <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>}
                  </td>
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
                  <td style={{ ...cellStyle(theme, 'right'), fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{r.total > 0 ? fmtU(r.total) : '—'}</td>
                  <td style={{ ...cellStyle(theme, 'right'), fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', fontWeight: 600, color: r.invStock > 0 ? theme.text : theme.textMuted }}>{r.invStock > 0 ? fmt.int(r.invStock) : '—'}</td>
                </tr>
                {isOpen && (
                  <tr>
                    <td colSpan={4 + MESES.length + 3} style={{ padding: 0, border: 0 }}>
                      <SkuDrillInline clienteKey={clienteKey} theme={theme} P={P} isDark={isDark}
                        skuRow={r}
                        anio={anio} anioPrev={anioPrev}
                        skuMesRaw={skuMesRaw}
                        inventarioSucursalMap={inventarioSucursalMap}
                        onClose={() => onToggleSku(r.sku)} />
                    </td>
                  </tr>
                )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        {rows.length > tope && (
          <div style={{ padding: '10px 16px', textAlign: 'center', fontSize: 11, color: theme.textMuted, borderTop: `1px solid ${theme.divider || theme.border}` }}>
            Mostrando {tope} de {rows.length} · <button type="button" onClick={() => setTope((t) => t + 200)} style={{ border: 'none', background: 'none', color: theme.accent || '#007AFF', cursor: 'pointer', fontSize: 11, fontWeight: 600, padding: '6px 4px' }}>Mostrar 200 más</button>
          </div>
        )}
      </div>
    </div>
  );
}

function SortableHeader({ theme, col, label, orden, onToggleSort, align }) {
  const active = orden.col === col;
  const Icon = !active ? ArrowUpDown : orden.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th style={{ ...headStyle(theme), textAlign: align || 'left', cursor: 'pointer' }} onClick={() => onToggleSort(col)}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: active ? theme.text : theme.textMuted }}>{label}<Icon size={10} /></span>
    </th>
  );
}
function headStyle(theme) {
  return {
    position: 'sticky', top: 0, background: theme.surface, textAlign: 'left',
    fontFamily: TYPO.fontDisplay, fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.09em',
    color: theme.textMuted, fontWeight: 600, padding: '7px 4px',
    borderBottom: `1px solid ${theme.border}`, whiteSpace: 'nowrap',
  };
}
function cellStyle(theme, align) {
  return {
    padding: '5px 5px', borderBottom: `1px solid ${theme.divider || theme.border}`,
    verticalAlign: 'middle', textAlign: align || 'left',
  };
}

// ═══════════════ Drill-down inline por SKU ═══════════════
// Muestra: hero mini con marca/desc/roadmap + KPI strip + evolución mensual + inventario por sucursal
function SkuDrillInline({ clienteKey, theme, P, isDark, skuRow, anio, anioPrev, skuMesRaw, inventarioSucursalMap, onClose }) {
  const sku = skuRow.sku;

  // Derivados del SKU
  const stats = useMemo(() => {
    let ytdPiezas = 0, ytdMonto = 0, prevPiezas = 0, prevMonto = 0, ytdEns = 0, ytdEnsMonto = 0;
    const mensual = Array(12).fill(0);
    const mensualMonto = Array(12).fill(0);
    for (const r of skuMesRaw) {
      if (r.sku !== sku) continue;
      const y = Number(r.anio);
      const m = Number(r.mes);
      const pz = Number(r.piezas) || 0;
      const mt = Number(r.monto) || 0;
      if (y === anio) {
        ytdPiezas += pz; ytdMonto += mt;
        ytdEns += Number(r.piezas_ensamble) || 0; ytdEnsMonto += Number(r.monto_ensamble) || 0;
        if (m >= 1 && m <= 12) { mensual[m - 1] += pz; mensualMonto[m - 1] += mt; }
      } else if (y === anioPrev) {
        prevPiezas += pz; prevMonto += mt;
      }
    }
    const yoy = prevMonto > 0 ? ((ytdMonto - prevMonto) / prevMonto * 100) : null;
    const promMensual = mensual.filter((v) => v > 0);
    const promedio = promMensual.length > 0 ? promMensual.reduce((a, b) => a + b, 0) / promMensual.length : 0;
    return { ytdPiezas, ytdMonto, prevPiezas, prevMonto, mensual, mensualMonto, yoy, mesesActivos: promMensual.length, promedio, ytdEns, ytdEnsMonto };
  }, [skuMesRaw, sku, anio, anioPrev]);

  const invSuc = inventarioSucursalMap?.get(sku) || [];
  const invTotal = invSuc.reduce((s, x) => ({ stock: s.stock + x.stock, valor: s.valor + x.valor }), { stock: 0, valor: 0 });

  const heroBg = theme.heroCardBg || (isDark ? '#0F0F0F' : '#000000');
  const drillBg = isDark ? 'rgba(10,132,255,0.05)' : 'rgba(0,122,255,0.04)';
  const drillBorder = isDark ? 'rgba(10,132,255,0.18)' : 'rgba(0,122,255,0.24)';

  return (
    <div style={{
      background: drillBg,
      borderTop: `1px dashed ${drillBorder}`,
      borderBottom: `1px dashed ${drillBorder}`,
      padding: '12px 14px',
      animation: 'soV2SkuSlide 340ms cubic-bezier(.4,0,.2,1)',
      overflow: 'hidden',
    }}>
      <style>{`@keyframes soV2SkuSlide{from{opacity:0; transform:translateY(-6px);} to{opacity:1; transform:translateY(0);}}`}</style>
      <div style={{
        background: theme.surface, borderRadius: 12, overflow: 'hidden',
        boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.30)' : '0 2px 10px rgba(0,0,0,0.08)',
        border: `1px solid ${theme.border}`,
        display: 'flex', flexDirection: 'column',
      }}>
        {/* Hero mini */}
        <div style={{
          background: heroBg, color: '#FFF', padding: '12px 18px',
          display: 'grid', gridTemplateColumns: '1fr auto auto auto auto', gap: 14, alignItems: 'center',
        }}>
          <div style={{ minWidth: 0 }}>
            <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.12em', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>
              Detalle SKU · Sell Out YTD {anio}
            </span>
            <h3 style={{ fontFamily: TYPO.fontDisplay, fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em', margin: '3px 0 3px', color: '#FFF' }}>
              {sku} · {skuRow.descripcion || ''}
            </h3>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', margin: 0 }}>
              <strong style={{ color: marcaColor(skuRow.marca) }}>{skuRow.marca || 'Sin marca'}</strong>
              {skuRow.categoria ? ` · ${skuRow.categoria}` : ''}
              {skuRow.rdmp ? ` · Roadmap ${skuRow.rdmp}` : ''}
            </p>
          </div>
          <DrillHeroStat k="Piezas YTD" v={fmt.int(stats.ytdPiezas)} s={`vs ${fmt.int(stats.prevPiezas)} en ${anioPrev}`} />
          <DrillHeroStat k="Monto YTD" v={<MontoAuto v={stats.ytdMonto} />} s={`${stats.mesesActivos} meses activos`} />
          <DrillHeroStat k="YoY" v={stats.yoy != null ? `${stats.yoy >= 0 ? '+' : ''}${stats.yoy.toFixed(0)}%` : '—'} s="vs 2025" valColor={stats.yoy == null ? undefined : stats.yoy >= 0 ? P.green : P.red} />
          <button onClick={(e) => { e.stopPropagation(); onClose(); }}
            style={{
              background: 'rgba(255,255,255,0.14)', border: 0, color: '#FFF',
              width: 28, height: 28, borderRadius: 999, cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start',
              transition: 'background 200ms cubic-bezier(.4,0,.2,1)',
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.22)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.14)'}
            title="Cerrar drill">✕</button>
        </div>

        {/* Body */}
        <div style={{ padding: '12px 18px 14px', display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
          {/* Evolución mensual del SKU */}
          <div style={{
            background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
            borderRadius: 10, padding: '10px 12px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
              <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600 }}>
                Evolución mensual · piezas {anio}
              </span>
              <span style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 9.5, color: theme.textSubtle || theme.textMuted }}>
                Prom. {fmt.int(Math.round(stats.promedio))} pz/mes
              </span>
            </div>
            <SkuMonthlyChart theme={theme} P={P} isDark={isDark} mensual={stats.mensual} mensualMonto={stats.mensualMonto} />
            {stats.ytdEns > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 8, paddingTop: 8, borderTop: `1px dashed ${theme.divider || theme.border}` }}>
                <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 6, padding: '6px 8px' }}>
                  <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 8.5, textTransform: 'uppercase', letterSpacing: '0.05em', color: theme.textMuted, fontWeight: 600 }}>Venta suelta YTD</div>
                  <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 700, color: theme.text }}>{fmt.int(stats.ytdPiezas - stats.ytdEns)} pz <span style={{ fontSize: 10, fontWeight: 500, color: theme.textMuted }}>· <MontoAuto v={stats.ytdMonto - stats.ytdEnsMonto} /></span></div>
                </div>
                <div style={{ background: theme.surface, border: `1px solid ${P.purple || '#5856D6'}`, borderRadius: 6, padding: '6px 8px' }}>
                  <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 8.5, textTransform: 'uppercase', letterSpacing: '0.05em', color: P.purple || '#5856D6', fontWeight: 600 }}>En ensambles YTD · estimado</div>
                  <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 700, color: theme.text }}>{fmt.int(stats.ytdEns)} pz <span style={{ fontSize: 10, fontWeight: 500, color: theme.textMuted }}>· <MontoAuto v={stats.ytdEnsMonto} /> a precio promedio</span></div>
                </div>
              </div>
            )}
          </div>
          {/* Inventario por sucursal */}
          <div style={{
            background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
            borderRadius: 10, padding: '10px 12px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
              <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600 }}>
                Inventario por sucursal
              </span>
              <span style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 9.5, color: theme.textSubtle || theme.textMuted }}>
                último snapshot
              </span>
            </div>
            {invSuc.length === 0 ? (
              <div style={{ padding: '18px 4px', textAlign: 'center', color: theme.textMuted, fontSize: 10.5, fontStyle: 'italic' }}>Sin stock registrado</div>
            ) : (
              <>
                <CajaMonto style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(invSuc.length, 5)}, minmax(0, 1fr))`, gap: 5 }}>
                  {invSuc.slice(0, 5).map((s, i) => {
                    const isTop = i === 0;
                    const label = (s.sucursal || '').slice(0, 4).toUpperCase();
                    return (
                      <div key={s.sucursal} style={{
                        background: theme.surface, border: `1px solid ${isTop ? P.accent : theme.border}`,
                        borderRadius: 6, padding: '6px 4px', textAlign: 'center',
                        boxShadow: isTop ? `0 0 0 1px ${P.accent}44` : 'none',
                      }}>
                        <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 8.5, textTransform: 'uppercase', letterSpacing: '0.05em', color: theme.textMuted, fontWeight: 600 }}>{label}</div>
                        <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 700, color: theme.text, marginTop: 1, letterSpacing: '-0.01em' }}>{fmt.int(s.stock)}</div>
                        <div style={{ fontSize: 8.5, color: theme.textSubtle || theme.textMuted, fontFamily: '"SF Mono", ui-monospace, monospace' }}>{s.valor > 0 ? <Monto v={s.valor} /> : ''}</div>
                      </div>
                    );
                  })}
                </CajaMonto>
                <div style={{
                  display: 'flex', justifyContent: 'space-between', padding: '6px 0 0', marginTop: 6,
                  borderTop: `1px dashed ${theme.divider || theme.border}`,
                  fontSize: 10, color: theme.textMuted, fontFamily: '"SF Mono", ui-monospace, monospace',
                }}>
                  <span>{invSuc.length} con stock</span>
                  <span>Total <strong style={{ color: theme.text, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}>{fmt.int(invTotal.stock)} pz</strong>{invTotal.valor > 0 ? <> · <strong style={{ color: theme.text, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}><MontoAuto v={invTotal.valor} /></strong></> : null}</span>
                </div>
              </>
            )}
          </div>
          {/* Precio y costo (2026-09-29): costo convenio / facturado + apoyos en Pagos */}
          <div style={{ gridColumn: '1 / -1', minWidth: 0 }}>
            <BloquePrecioCosto clienteKey={clienteKey} sku={sku} anio={anio} P={P} isDark={isDark} />
          </div>
        </div>
      </div>
    </div>
  );
}

function DrillHeroStat({ k, v, s, valColor }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 8.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'rgba(255,255,255,0.55)', fontWeight: 600 }}>{k}</div>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 17, fontWeight: 600, color: valColor || '#FFF', letterSpacing: '-0.015em', fontVariantNumeric: 'tabular-nums' }}>{v}</div>
      {s && <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,0.55)' }}>{s}</div>}
    </div>
  );
}

// Con `cabecera` para que el cursor tenga dónde leerse (compacto la apaga): pastilla del mes con piezas y monto.
function SkuMonthlyChart({ mensual, mensualMonto = [] }) {
  const datos = MESES.map((x, i) => ({ x, piezas: mensual[i] > 0 ? mensual[i] : null, monto: mensual[i] > 0 ? (mensualMonto[i] || 0) : null }));
  const series = [
    { key: 'piezas', label: 'Piezas', tipo: 'principal' },
    { key: 'monto', label: 'Monto', tipo: 'lectura', formato: fmt.money },
  ];
  return <GraficaLineas compacto datos={datos} series={series} formato={(v) => `${fmt.int(v)} pz`} alto={110} mostrarMinMax={false} />;
}


// ═══════════════ Ensambles (2026-09-28) ═══════════════
// Modelos de PC que arma el cliente con componentes nuestros. Piezas reales del archivo semanal; el monto es
// estimado a precio promedio suelto (v_sellout_precio_prom_sku). Estas piezas YA están sumadas al sell out.
function EnsamblesCard({ theme, P, modelos }) {
  const [abierto, setAbierto] = useState(null);
  const totPz = modelos.reduce((s, m) => s + m.piezas, 0), totMonto = modelos.reduce((s, m) => s + m.monto, 0), totEns = modelos.reduce((s, m) => s + m.ensambles, 0);
  const th = { padding: '6px 8px', fontFamily: TYPO.fontDisplay, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: theme.textMuted, borderBottom: `1px solid ${theme.border}`, textAlign: 'right', whiteSpace: 'nowrap' };
  const td = { padding: '6px 8px', borderBottom: `1px solid ${theme.divider || theme.border}`, fontSize: 11.5, fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', textAlign: 'right', whiteSpace: 'nowrap' };
  return (
    <Panel titulo="Ensambles" meta={<>{modelos.length} modelos · {fmt.int(totEns)} PCs armadas · {fmt.int(totPz)} componentes nuestros · <Monto v={totMonto} /> estimado</>} plegable abiertoInicial={false}>
      <div style={{ fontSize: 11, color: theme.textMuted, marginBottom: 6 }}>Componentes nuestros dentro de las PCs que arma Digitalife. Las piezas ya están sumadas al sell out; el monto es estimado al precio promedio al que se vende suelto cada SKU. Clic en un modelo para ver qué lleva.</div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={{ ...th, textAlign: 'left' }}>Modelo</th><th style={th}>PCs</th><th style={{ ...th, textAlign: 'left' }}>Componentes nuestros</th><th style={th}>Piezas</th><th style={th}>Monto est.</th><th style={th}>Último</th></tr></thead>
          <tbody>
            {modelos.map((m) => {
              const on = abierto === m.ensamble;
              return (
                <React.Fragment key={m.ensamble}>
                  <tr onClick={() => setAbierto(on ? null : m.ensamble)} style={{ cursor: 'pointer', background: on ? `${P.accent}12` : 'transparent' }}>
                    <td style={{ ...td, textAlign: 'left', fontWeight: 600, color: theme.text }}>{m.ensamble}</td>
                    <td style={td}>{fmt.int(m.ensambles)}</td>
                    <td style={{ ...td, textAlign: 'left', fontFamily: TYPO.fontText, color: theme.textMuted, whiteSpace: 'normal' }}>{m.componentes.slice(0, 4).map((c) => `${c.sku} ×${fmt.int(c.piezas)}`).join(' · ')}{m.componentes.length > 4 ? ` · +${m.componentes.length - 4}` : ''}</td>
                    <td style={{ ...td, fontWeight: 600, color: theme.text }}>{fmt.int(m.piezas)}</td>
                    <td style={td}>{fmt.money(m.monto)}</td>
                    <td style={{ ...td, color: theme.textMuted }}>{m.ultima ? m.ultima.slice(5, 10).replace('-', '/') : '—'}</td>
                  </tr>
                  {on && m.componentes.map((c) => (
                    <tr key={c.sku} style={{ background: `${P.accent}08` }}>
                      <td style={{ ...td, textAlign: 'left', paddingLeft: 24, color: theme.text }}>{c.sku}</td>
                      <td style={td} />
                      <td style={{ ...td, textAlign: 'left', fontFamily: TYPO.fontText, color: theme.textMuted, whiteSpace: 'normal' }}>{c.descripcion}</td>
                      <td style={td}>{fmt.int(c.piezas)}</td>
                      <td style={td} colSpan={2} />
                    </tr>
                  ))}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
