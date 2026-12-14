// SellInPcel · rediseño Apple V2
// ─ Hero editorial narrativo con 3 stats
// ─ 4 KPI cards planas (MTD · YTD · YoY · MoM)
// ─ Timeline lineal 3 líneas + filtros Q + sums row
// ─ Composición familia (barras planas ordenadas)
// ─ Tabla SKU con Sell In + Sell Out + Roadmap chip + Heat

import { esSkuProducto } from '../../lib/sku';
import { compacto } from '../../lib/format.js';
import Monto, { CajaMonto, MontoAuto, HERO_REJILLA } from '../../components/kit/Monto';
import { useCajaTactil, filasIniciales } from '../../lib/useCajaTactil';
import React, { useEffect, useMemo, useState } from 'react';
import { useUnidadDetalle, fmtUnidad, SelectorUnidad } from './sellin/unidad.jsx';
import { supabase } from '../../lib/supabase';
import { formatMXN } from '../../lib/utils';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { Cargando, Panel, GraficaLineas, SelectorTrimestres, usePersistTrimestres, etiquetaTrimestres } from '../../components/kit';
import SinAcceso from '../../components/SinAcceso';
import { usePerfil } from '../../lib/perfilContext';
import { puedeVerPestanaCliente } from '../../lib/permisos';
import { ChevronRight, Search, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { fetchAll as fetchAllCentral } from '../../lib/queries';
import ApoyoComercial from './sellin/ApoyoComercial';

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const MESES_LARGO = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const Q_MESES = { Q1: [1,2,3], Q2: [4,5,6], Q3: [7,8,9], Q4: [10,11,12], anio: [1,2,3,4,5,6,7,8,9,10,11,12] };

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
  return fetchAllCentral(table, select, applyFilter);
}

// ═══════════════════════════════════════════════════════════════════
// Componente principal
// ═══════════════════════════════════════════════════════════════════
export default function SellInPcel({ clienteKey }) {
  const perfil = usePerfil();
  if (!puedeVerPestanaCliente(perfil, clienteKey, 'sellIn')) {
    return <SinAcceso motivo={`No tienes acceso a Sell In de ${clienteKey || 'este cliente'}.`} />;
  }
  const { theme } = useTheme();
  const P = paletteFromTheme(theme);
  const isDark = theme.mode === 'dark';

  const anio = new Date().getFullYear();
  const anioPrev = anio - 1;
  const mesActual = new Date().getMonth() + 1;

  const [loading, setLoading] = useState(true);
  const [facturacion, setFacturacion] = useState([]);
  const [roadmap, setRoadmap] = useState([]);
  const [cuotas, setCuotas] = useState([]);
  const [selloutDet, setSelloutDet] = useState([]);
  // rango es un Set de trimestres seleccionados: subset de {'Q1','Q2','Q3','Q4'}
  // Un set vacío significa "Año completo"
  const [rango, setRango] = usePersistTrimestres(`sellIn:${clienteKey}`, () => new Set([getCurrentQ(mesActual)]));
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState({ col: null, dir: null }) /* sin elegir columna = orden del roadmap */;
  const [familiaFilter, setFamiliaFilter] = useState(null); // click en familia filtra la tabla

  function getCurrentQ(m) {
    if (m <= 3) return 'Q1';
    if (m <= 6) return 'Q2';
    if (m <= 9) return 'Q3';
    return 'Q4';
  }

  // Meses seleccionados a partir del Set de rangos
  const mesesRango = useMemo(() => {
    if (!rango || rango.size === 0) return Q_MESES.anio;
    const set = new Set();
    for (const q of rango) (Q_MESES[q] || []).forEach(m => set.add(m));
    return Array.from(set).sort((a, b) => a - b);
  }, [rango]);

  useEffect(() => {
    setLoading(true);
    (async () => {
      const anioIni = `${anioPrev}-01-01`;
      const [fact, rdmp, ct, sod] = await Promise.all([
        fetchAll('facturacion_clientes', 'sku,anio,mes,piezas,monto',
          (q) => q.eq('cliente_key', clienteKey).in('anio', [anioPrev, anio])),
        fetchAll('v_skus_producto', 'sku,marca,descripcion,categoria,familia,rdmp,sort_order'),
        fetchAll('cuotas_mensuales', 'mes,anio,cuota_min,cuota_ideal',
          (q) => q.eq('cliente', clienteKey).eq('anio', anio)),
        // PCEL: sell out por sku/mes desde la view agregada (no hay sellout_detalle)
        fetchAll('v_sellout_pcel_sku_mes', 'sku,anio,mes,piezas,monto',
          (q) => q.in('anio', [anioPrev, anio])),
      ]);
      setFacturacion(fact);
      setRoadmap(rdmp);
      setCuotas(ct);
      setSelloutDet(sod);
      setLoading(false);
    })();
  }, [clienteKey, anio, anioPrev]);

  const roadmapMap = useMemo(() => {
    const m = new Map();
    for (const r of roadmap) m.set(r.sku, r);
    return m;
  }, [roadmap]);

  const cuotaPorMes = useMemo(() => {
    const m = new Map();
    for (const c of cuotas) m.set(Number(c.mes), { min: Number(c.cuota_min) || 0, ideal: Number(c.cuota_ideal) || 0 });
    return m;
  }, [cuotas]);

  // Agregados por mes/año (Sell In)
  const mensualPorAnio = useMemo(() => {
    const m = { [anioPrev]: Array(12).fill(0), [anio]: Array(12).fill(0) };
    const p = { [anioPrev]: Array(12).fill(0), [anio]: Array(12).fill(0) };
    for (const r of facturacion) {
      const y = Number(r.anio), i = Number(r.mes) - 1;
      if (i < 0 || i > 11) continue;
      if (m[y]) { m[y][i] += Number(r.monto) || 0; p[y][i] += Number(r.piezas) || 0; }
    }
    return { monto: m, piezas: p };
  }, [facturacion, anio, anioPrev]);

  // Sell Out por sku + agregado (PCEL: view agregada por sku/mes)
  const selloutBySku = useMemo(() => {
    const map = new Map();
    for (const r of selloutDet) {
      if (Number(r.anio) !== anio) continue;
      const sku = String(r.sku || '').trim();
      if (!sku) continue;
      if (!map.has(sku)) map.set(sku, { monto: 0, piezas: 0 });
      const s = map.get(sku);
      s.monto += Number(r.monto) || 0;
      s.piezas += Number(r.piezas) || 0;
    }
    return map;
  }, [selloutDet, anio]);

  // KPIs
  const mesActualData = {
    monto: mensualPorAnio.monto[anio][mesActual - 1],
    piezas: mensualPorAnio.piezas[anio][mesActual - 1],
    prevMonto: mensualPorAnio.monto[anioPrev][mesActual - 1],
    prevPiezas: mensualPorAnio.piezas[anioPrev][mesActual - 1],
    cuota: cuotaPorMes.get(mesActual),
  };
  const totalYTD = useMemo(() => {
    let monto = 0, piezas = 0;
    for (let i = 0; i < mesActual; i++) {
      monto += mensualPorAnio.monto[anio][i];
      piezas += mensualPorAnio.piezas[anio][i];
    }
    return { monto, piezas };
  }, [mensualPorAnio, anio, mesActual]);
  const cuotaYTD = useMemo(() => {
    let min = 0, ideal = 0;
    for (let i = 0; i < mesActual; i++) {
      const c = cuotaPorMes.get(i + 1);
      if (c) { min += c.min; ideal += c.ideal; }
    }
    return { min, ideal };
  }, [cuotaPorMes, mesActual]);

  const pctMTD = mesActualData.cuota?.ideal ? (mesActualData.monto / mesActualData.cuota.ideal * 100) : null;
  const pctMTDmin = mesActualData.cuota?.min ? (mesActualData.monto / mesActualData.cuota.min * 100) : null;
  const pctYTD = cuotaYTD.ideal ? (totalYTD.monto / cuotaYTD.ideal * 100) : null;
  const pctYTDmin = cuotaYTD.min ? (totalYTD.monto / cuotaYTD.min * 100) : null;

  // Proyección mes actual anualizada: si estamos a mitad de Jul, escalamos al mes completo
  const hoyDate = new Date();
  const diasTranscurridos = (hoyDate.getFullYear() === anio && hoyDate.getMonth() + 1 === mesActual) ? hoyDate.getDate() : new Date(anio, mesActual, 0).getDate();
  const diasDelMes = new Date(anio, mesActual, 0).getDate();
  const factorProy = diasTranscurridos > 0 ? diasDelMes / diasTranscurridos : 1;
  const sellInMesProyectado = mesActualData.monto * factorProy;
  const yoyProyectado = mesActualData.prevMonto > 0 ? ((sellInMesProyectado - mesActualData.prevMonto) / mesActualData.prevMonto * 100) : null;
  const yoyMonto = mesActualData.prevMonto ? ((mesActualData.monto - mesActualData.prevMonto) / mesActualData.prevMonto * 100) : null;
  const yoyPiezasDelta = mesActualData.prevPiezas ? mesActualData.piezas - mesActualData.prevPiezas : null;
  const momIdx = mesActual - 2;
  const momPrevMonto = momIdx < 0 ? mensualPorAnio.monto[anioPrev][11] : mensualPorAnio.monto[anio][momIdx];
  const momPrevPiezas = momIdx < 0 ? mensualPorAnio.piezas[anioPrev][11] : mensualPorAnio.piezas[anio][momIdx];
  const momPct = momPrevMonto ? ((mesActualData.monto - momPrevMonto) / momPrevMonto * 100) : null;
  const momPiezasDelta = momPrevPiezas ? mesActualData.piezas - momPrevPiezas : null;
  const momLabel = momIdx < 0 ? `${MESES_LARGO[11]} ${anioPrev}` : MESES_LARGO[momIdx];

  // Timeline data
  const timelineMeses = useMemo(() => {
    return Q_MESES.anio.map(m => ({
      mes: m,
      label: MESES[m - 1],
      sellIn: mensualPorAnio.monto[anio][m - 1],
      sellInPrev: mensualPorAnio.monto[anioPrev][m - 1],
      cuota: cuotaPorMes.get(m)?.ideal || 0,       // 30M · meta ideal
      cuotaMin: cuotaPorMes.get(m)?.min || 0,      // 25M · mínimo
      actual: m === mesActual,
      futuro: m > mesActual,
    }));
  }, [mensualPorAnio, anio, anioPrev, cuotaPorMes, mesActual]);

  const timelineSums = useMemo(() => {
    let s2026 = 0, s2025 = 0, cuota = 0, cuotaMin = 0;
    mesesRango.forEach(m => {
      s2026 += mensualPorAnio.monto[anio][m - 1];
      s2025 += mensualPorAnio.monto[anioPrev][m - 1];
      cuota += cuotaPorMes.get(m)?.ideal || 0;
      cuotaMin += cuotaPorMes.get(m)?.min || 0;
    });
    const deltaYoY = s2025 > 0 ? ((s2026 - s2025) / s2025 * 100) : null;
    const deltaCuota = cuota > 0 ? ((s2026 - cuota) / cuota * 100) : null;
    const deltaCuotaMin = cuotaMin > 0 ? ((s2026 - cuotaMin) / cuotaMin * 100) : null;
    return { s2026, s2025, cuota, cuotaMin, deltaYoY, deltaCuota, deltaCuotaMin };
  }, [mensualPorAnio, cuotaPorMes, mesesRango, anio, anioPrev]);

  // Familias YTD
  const familiasYTD = useMemo(() => {
    const map = new Map();
    for (const r of facturacion) {
      if (Number(r.anio) !== anio || Number(r.mes) > mesActual) continue;
      const rm = roadmapMap.get(r.sku);
      const raw = (rm?.familia || 'Sin familia').trim();
      const norm = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
      if (!map.has(norm)) map.set(norm, { name: norm, monto: 0, piezas: 0, skus: new Set() });
      const it = map.get(norm);
      it.monto += Number(r.monto) || 0;
      it.piezas += Number(r.piezas) || 0;
      it.skus.add(r.sku);
    }
    const arr = Array.from(map.values()).map((v) => ({ ...v, skus: v.skus.size })).sort((a, b) => b.monto - a.monto);
    const palette = [P.accent, P.orange, P.green, P.purple, P.pink, P.teal, P.indigo, theme.textMuted];
    return arr.slice(0, 8).map((v, i) => ({ ...v, color: palette[i % palette.length] }));
  }, [facturacion, roadmapMap, anio, mesActual, P, theme]);

  // Sell In matriz mensual + totales + Sell Out YTD por SKU
  const [unidad, setUnidad] = useUnidadDetalle(); // piezas | monto (preferencia compartida)
  const filasSKU = useMemo(() => {
    const acc = new Map();
    // Matriz Sell In por mes (piezas) + montoSI YTD
    for (const r of facturacion) {
      if (Number(r.anio) !== anio) continue;
      const sku = r.sku;
      if (!acc.has(sku)) acc.set(sku, { sku, piezas: Array(12).fill(0), montos: Array(12).fill(0), montoSI: 0, piezasSI: 0, montoSO: 0, piezasSO: 0 });
      const it = acc.get(sku);
      const mIdx = Number(r.mes) - 1;
      if (mIdx >= 0 && mIdx < 12) { it.piezas[mIdx] += Number(r.piezas) || 0; it.montos[mIdx] += Number(r.monto) || 0; }
      it.montoSI += Number(r.monto) || 0;
      it.piezasSI += Number(r.piezas) || 0;
    }
    // Sell Out por sku (join)
    selloutBySku.forEach((v, sku) => {
      if (!acc.has(sku)) acc.set(sku, { sku, piezas: Array(12).fill(0), montos: Array(12).fill(0), montoSI: 0, piezasSI: 0, montoSO: 0, piezasSO: 0 });
      const it = acc.get(sku);
      it.montoSO = v.monto;
      it.piezasSO = v.piezas;
    });
    // Enriquecer con roadmap + calcular promedio y total
    const q = busqueda.trim().toUpperCase();
    const rows = [];
    acc.forEach((it) => {
      const rm = roadmapMap.get(it.sku) || {};
      const descripcion = rm.descripcion || '';
      const marca = rm.marca || '';
      const categoriaRaw = rm.categoria || '';
      const categoria = categoriaRaw ? categoriaRaw.charAt(0).toUpperCase() + categoriaRaw.slice(1).toLowerCase() : '';
      const familia = rm.familia || 'Sin familia';
      const rdmp = rm.rdmp || '';
      if (q) {
        const hay = `${it.sku} ${descripcion} ${marca} ${categoria}`.toUpperCase();
        if (!hay.includes(q)) return;
      }
      // Filtro por familia (click en Composición por familia)
      if (familiaFilter) {
        const famNorm = (familia || 'Sin familia').trim();
        const famCap = famNorm.charAt(0).toUpperCase() + famNorm.slice(1).toLowerCase();
        if (famCap !== familiaFilter) return;
      }
      // Total = sum meses; Promedio = avg de meses cerrados con venta
      const serieU = unidad === 'monto' ? it.montos : it.piezas; // unidad activa del switch
      const total = serieU.reduce((a, b) => a + b, 0);
      const cerrados = serieU.slice(0, mesActual - 1);
      const conVenta = cerrados.filter((v) => v > 0);
      const promedio = conVenta.length ? conVenta.reduce((a, b) => a + b, 0) / conVenta.length : 0;
      const ratio = it.montoSI > 0 ? (it.montoSO / it.montoSI * 100) : null;
      rows.push({ ...it, descripcion, marca, categoria, familia, rdmp, total, promedio, ratio });
    });
    // Sort
    // Sólo SKUs de producto: fuera refacciones, cajas y variantes («AC-925235_1», «100»…).
    for (let i = rows.length - 1; i >= 0; i--) if (!esSkuProducto(rows[i].sku) && !roadmapMap.has(rows[i].sku)) rows.splice(i, 1);
    // Sin columna elegida: orden del roadmap (lo que no esté en la lista, al final por clave).
    rows.sort((a, b) => ((roadmapMap.get(a.sku)?.sort_order ?? 1e9) - (roadmapMap.get(b.sku)?.sort_order ?? 1e9)) || String(a.sku).localeCompare(String(b.sku)));
    if (orden.col && orden.dir) {
      const factor = orden.dir === 'asc' ? 1 : -1;
      const isString = ['sku', 'descripcion', 'marca', 'categoria', 'familia', 'rdmp'].includes(orden.col);
      const mesMatch = /^mes-(\d+)$/.exec(orden.col);
      if (isString) {
        rows.sort((a, b) => String(a[orden.col] || '').localeCompare(String(b[orden.col] || '')) * factor);
      } else if (mesMatch) {
        const i = Number(mesMatch[1]);
        const k = unidad === 'monto' ? 'montos' : 'piezas';
        rows.sort((a, b) => ((a[k][i] || 0) - (b[k][i] || 0)) * factor);
      } else {
        rows.sort((a, b) => ((a[orden.col] || 0) - (b[orden.col] || 0)) * factor);
      }
    }
    return rows;
  }, [facturacion, selloutBySku, roadmapMap, busqueda, orden, anio, mesActual, familiaFilter, unidad]);

  const toggleSort = (col) => {
    setOrden((prev) => {
      if (prev.col !== col) return { col, dir: 'desc' };
      if (prev.dir === 'desc') return { col, dir: 'asc' };
      return { col: null, dir: null };
    });
  };

  // Estilos base
  const heroBg = theme.heroCardBg || (isDark ? '#0A0A0C' : '#1C1C1E');

  if (loading) {
    return <Cargando pantalla="sellIn" label="Cargando Sell In…" sub={`Trayendo facturación de ${clienteKey}`} minHeight={480} />;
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
            <span style={{ width: 7, height: 7, borderRadius: 999, background: '#EF4444' }} />
            Sell In · {MESES_LARGO[mesActual - 1]} {anio}
          </span>
          <h2 style={{ fontFamily: TYPO.fontDisplay, fontSize: 20, fontWeight: 600, margin: '3px 0 2px', color: '#FFF', letterSpacing: '-0.025em' }}>
            {narrativa(pctMTD)}
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11.5, maxWidth: 400, lineHeight: 1.4, margin: 0 }}>
            {subnarrativa(mesActualData.monto, mesActualData.cuota?.ideal, familiasYTD[0], yoyMonto)}
          </p>
        </div>
        <HeroStat k={`MTD ${MESES[mesActual - 1]}`} v={<Monto v={mesActualData.monto} />} sub={pctMTD != null ? `${Math.round(pctMTD)}% cuota` : ''} />
        <HeroStat k={`YTD ${anio}`} v={<Monto v={totalYTD.monto} />} sub={pctYTD != null ? `${Math.round(pctYTD)}% cuota` : ''} />
        <HeroStat k="YoY" v={yoyMonto != null ? `${yoyMonto >= 0 ? '+' : ''}${yoyMonto.toFixed(0)}%` : '—'} sub={`vs ${anioPrev}`} valColor={yoyMonto == null ? undefined : yoyMonto >= 0 ? P.green : P.red} />
      </CajaMonto>

      {/* KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
        <KpiCard theme={theme} P={P}
          eyebrow={`MTD · ${MESES[mesActual - 1]}`}
          badge={pctMTD != null ? { l: `${Math.round(pctMTD)}% ideal`, tone: pctMTD >= 100 ? 'good' : pctMTD >= 85 ? 'neutral' : 'warn' } : null}
          title="vs cuota mensual"
          big={<Monto v={mesActualData.monto} />}
          bigSmall={mesActualData.cuota?.min ? <>/ <Monto v={mesActualData.cuota.min} chico /> mín · <Monto v={mesActualData.cuota.ideal} chico /> ideal</> : ''}
          sub={<>{fmt.int(mesActualData.piezas)} pzs · {pctMTDmin != null ? <><strong style={{ color: pctMTDmin >= 100 ? P.green : pctMTDmin >= 85 ? theme.text : P.orange, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}>{Math.round(pctMTDmin)}%</strong> mín</> : ''}{yoyPiezasDelta != null ? <> · <strong style={{ color: yoyPiezasDelta >= 0 ? P.green : P.red, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}>{yoyPiezasDelta >= 0 ? '+' : ''}{fmt.int(yoyPiezasDelta)}</strong>pz vs {anioPrev}</> : ''}</>}
          progress={pctMTD}
          progressSecondary={pctMTDmin}
        />
        <KpiCard theme={theme} P={P}
          eyebrow={`YTD Sell In · ${anio}`}
          badge={pctYTD != null ? { l: `${Math.round(pctYTD)}% ideal`, tone: pctYTD >= 100 ? 'good' : pctYTD >= 85 ? 'neutral' : 'warn' } : null}
          title="Facturación acumulada"
          big={<Monto v={totalYTD.monto} />}
          bigSmall={cuotaYTD.min ? <>/ <Monto v={cuotaYTD.min} chico /> mín · <Monto v={cuotaYTD.ideal} chico /> ideal</> : ''}
          sub={<>{fmt.int(totalYTD.piezas)} pzs · {filasSKU.length} SKUs · {pctYTDmin != null ? <><strong style={{ color: pctYTDmin >= 100 ? P.green : pctYTDmin >= 85 ? theme.text : P.orange, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}>{Math.round(pctYTDmin)}%</strong> mín</> : ''}</>}
          progress={pctYTD}
          progressSecondary={pctYTDmin}
        />
        <KpiCard theme={theme} P={P}
          eyebrow={`YoY · ${MESES[mesActual - 1]}`}
          title={`vs ${anioPrev}`}
          big={yoyMonto != null ? `${yoyMonto >= 0 ? '+' : ''}${yoyMonto.toFixed(1)}%` : '—'}
          bigColor={yoyMonto == null ? theme.text : yoyMonto >= 0 ? P.green : P.red}
          sub={<>
            <div><strong style={{ color: theme.text, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}><Monto v={mesActualData.monto} chico /></strong> vs <Monto v={mesActualData.prevMonto} chico /></div>
            {yoyProyectado != null && factorProy > 1.05 && (
              <div style={{ marginTop: 2 }}>
                Proyec. mes completo: <strong style={{ color: yoyProyectado >= 0 ? P.green : P.red, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}>{yoyProyectado >= 0 ? '+' : ''}{yoyProyectado.toFixed(1)}%</strong>
                <span style={{ color: theme.textSubtle || theme.textMuted }}> (<Monto v={sellInMesProyectado} chico />)</span>
              </div>
            )}
          </>}
        />
        <KpiCard theme={theme} P={P}
          eyebrow={`MoM · vs ${momLabel}`}
          title="vs mes anterior"
          big={momPct != null ? `${momPct >= 0 ? '+' : ''}${momPct.toFixed(1)}%` : '—'}
          bigColor={momPct == null ? theme.text : momPct >= 0 ? P.green : P.red}
          sub={<><strong style={{ color: theme.text, fontFamily: TYPO.fontDisplay, fontWeight: 600 }}><Monto v={mesActualData.monto} chico /></strong> vs <Monto v={momPrevMonto} chico />{momPiezasDelta != null ? ` · ${momPiezasDelta >= 0 ? '+' : ''}${fmt.int(momPiezasDelta)}pz` : ''}</>}
        />
      </div>

      {/* Fila: Timeline lineal + Composición familia */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', gap: 10 }}>
        <TimelineLineal mesesRango={mesesRango} theme={theme} P={P} data={timelineMeses} sums={timelineSums} rango={rango} onChangeRango={setRango} anio={anio} anioPrev={anioPrev} mesActual={mesActual} />
        <FamiliaCard theme={theme} P={P} familias={familiasYTD} totalYTD={totalYTD} selected={familiaFilter} onSelect={setFamiliaFilter} />
      </div>

      {/* Tabla SKU */}
      <TablaSKU theme={theme} P={P}
        rows={filasSKU}
        busqueda={busqueda} onChangeBusqueda={setBusqueda}
        orden={orden} onToggleSort={toggleSort}
        familiaFilter={familiaFilter} onClearFamilia={() => setFamiliaFilter(null)}
        unidad={unidad} onUnidad={setUnidad}
      />

      {/* Apoyo comercial: bonificaciones por concepto (erp_ventas · rama SERVICIOS) */}
      <ApoyoComercial anio={anio} mes={mesActual} clienteKey={clienteKey} />
    </div>
  );
}

// ═══════════════ Helpers UI ═══════════════
function narrativa(pct) {
  if (pct == null) return 'Sin datos de sell in para este mes';
  if (pct >= 100) return `MTD ${(pct - 100).toFixed(1)}% arriba de cuota`;
  if (pct >= 85) return `MTD al ${Math.round(pct)}% de cuota`;
  return 'Falta un empujón para cerrar la cuota';
}
function subnarrativa(monto, cuota, marca, yoy) {
  const parts = [];
  if (monto > 0) parts.push(`${fmt.money(monto)} facturados`);
  if (cuota > 0) parts.push(`de ${fmt.money(cuota)} meta`);
  if (yoy != null) parts.push(`${yoy >= 0 ? '+' : ''}${yoy.toFixed(0)}% YoY`);
  if (marca) parts.push(`${marca.name} lideró`);
  return parts.length > 0 ? parts.join(' · ') : 'Carga la facturación para ver el resumen aquí.';
}

function HeroStat({ k, v, sub, valColor }) {
  return (
    <div style={{ textAlign: 'right' }}>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'rgba(255,255,255,0.5)', fontWeight: 600 }}>{k}</div>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 20, fontWeight: 600, letterSpacing: '-0.025em', color: valColor || '#FFF', marginTop: 2 }}>{v}</div>
      {sub && <div style={{ fontFamily: TYPO.fontText, fontSize: 10, color: 'rgba(255,255,255,0.5)', marginTop: 1 }}>{sub}</div>}
    </div>
  );
}

function KpiCard({ theme, P, eyebrow, badge, title, big, bigSmall, bigColor, sub, progress, progressSecondary }) {
  const [hover, setHover] = useState(false);
  const badgeTone = badge?.tone;
  const badgeBg = badgeTone === 'good' ? `${P.green}22` : badgeTone === 'warn' ? `${P.orange}22` : `${theme.text}0F`;
  const badgeCol = badgeTone === 'good' ? P.green : badgeTone === 'warn' ? P.orange : theme.textMuted;
  const progColor = progress == null ? theme.textMuted : progress >= 100 ? P.green : progress >= 85 ? theme.text : P.orange;
  return (
    <CajaMonto
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: theme.surface, border: `1px solid ${theme.border}`,
        borderRadius: 12, padding: '12px 14px', cursor: 'pointer',
        transition: 'transform 200ms, box-shadow 200ms',
        transform: hover ? 'translateY(-1px)' : 'none',
        boxShadow: hover ? '0 4px 12px rgba(0,0,0,0.06)' : 'none',
        position: 'relative',
      }}
    >
      <ChevronRight size={13} style={{ position: 'absolute', top: 10, right: 12, color: theme.textSubtle || theme.textMuted }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.08em', color: theme.textMuted, fontWeight: 600 }}>{eyebrow}</span>
        {badge && (
          <span style={{ padding: '2px 6px', borderRadius: 999, background: badgeBg, color: badgeCol, fontFamily: TYPO.fontDisplay, fontSize: 8.5, fontWeight: 700, letterSpacing: '0.06em' }}>{badge.l}</span>
        )}
      </div>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 12, fontWeight: 600, letterSpacing: '-0.005em', margin: '0 0 8px', color: theme.text }}>{title}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 22, fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1, color: bigColor || theme.text }}>{big}</div>
        {bigSmall && <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 500, color: theme.textMuted }}>{bigSmall}</div>}
      </div>
      {sub && <div style={{ fontFamily: TYPO.fontText, fontSize: 10.5, color: theme.textMuted, marginTop: 4 }}>{sub}</div>}
      {progress != null && (
        <div style={{ marginTop: 8, position: 'relative', height: progressSecondary != null ? 8 : 3, background: `${theme.text}0F`, borderRadius: 999, overflow: 'hidden' }}>
          {progressSecondary != null && (
            <div title="vs cuota mínima" style={{ position: 'absolute', top: 0, left: 0, height: 3, width: `${Math.min(100, Math.max(0, progressSecondary))}%`, background: progressSecondary >= 100 ? P.green : progressSecondary >= 85 ? theme.text : P.orange, borderRadius: 999, transition: 'width 400ms', opacity: 0.55 }} />
          )}
          <div title="vs cuota ideal" style={{ position: 'absolute', bottom: 0, left: 0, height: 3, width: `${Math.min(100, Math.max(0, progress))}%`, background: progColor, borderRadius: 999, transition: 'width 400ms' }} />
        </div>
      )}
    </CajaMonto>
  );
}

// ═══════════════ Timeline Lineal ═══════════════
function TimelineLineal({ theme, P, data, sums, rango, onChangeRango, anio, anioPrev, mesActual, mesesRango = [], cuotaSimple = false }) {
  // Serie completa del año: los meses fuera de los trimestres marcados se atenúan (no desaparecen).
  const datos = data.map((d) => ({ x: d.label, mes: d.mes, actual: d.futuro ? null : d.sellIn, anterior: d.sellInPrev, cuota: d.cuota > 0 ? d.cuota : null, cuotaMin: d.cuotaMin > 0 ? d.cuotaMin : null }));
  const series = [
    { key: 'actual', label: `SI ${anio}`, tipo: 'principal' },
    { key: 'anterior', label: `SI ${anioPrev}`, tipo: 'anterior' },
    { key: 'cuota', label: cuotaSimple ? 'Cuota' : 'Cuota ideal', tipo: 'cuota' },
    ...(cuotaSimple ? [] : [{ key: 'cuotaMin', label: 'Cuota mín', tipo: 'cuota', dash: '1 3' }]),
  ];
  const sel = new Set(mesesRango);
  const atenuados = datos.map((d, i) => (sel.has(d.mes) ? null : i)).filter((i) => i != null);
  const mesActivo = datos.findIndex((d) => d.mes === mesActual);
  const resumen = `${etiquetaTrimestres(rango)} · ${fmt.money(sums.s2026)} · ${mesesRango.length} ${mesesRango.length === 1 ? 'mes' : 'meses'}`;
  return (
    <Panel titulo="Evolución mensual · Sell In" meta="combina trimestres para sumar"
      acciones={<SelectorTrimestres value={rango} onChange={onChangeRango} resumen={resumen} />}>
      <div data-caja="" style={{ display: 'flex', gap: 12, padding: '2px 0 8px', flexWrap: 'wrap', borderBottom: `1px solid ${theme.divider || theme.border}`, marginBottom: 6 }}>
        <SumStat theme={theme} k={<><Dot color={theme.textMuted} dashed />SI {anioPrev}</>} v={<MontoAuto v={sums.s2025} />} vColor={theme.textMuted} />
        <SumStat theme={theme} k={<><Dot color={P.accent} />SI {anio}</>} v={<MontoAuto v={sums.s2026} />} vColor={theme.text} />
        {!cuotaSimple && <SumStat theme={theme} k={<><Dot color={P.green} dashed />Cuota mín</>} v={<MontoAuto v={sums.cuotaMin} />} vColor={theme.text} />}
        <SumStat theme={theme} k={<><Dot color={P.green} dashed />{cuotaSimple ? 'Cuota' : 'Cuota ideal'}</>} v={<MontoAuto v={sums.cuota} />} vColor={theme.text} />
        {sums.deltaYoY != null && (
          <SumStat theme={theme} k="Δ YoY" v={`${sums.deltaYoY >= 0 ? '+' : ''}${sums.deltaYoY.toFixed(1)}%`} vColor={sums.deltaYoY >= 0 ? P.green : P.red} />
        )}
        {!cuotaSimple && sums.deltaCuotaMin != null && (
          <SumStat theme={theme} k="Δ vs mín" v={`${sums.deltaCuotaMin >= 0 ? '+' : ''}${sums.deltaCuotaMin.toFixed(1)}%`} vColor={sums.deltaCuotaMin >= 0 ? P.green : P.red} />
        )}
        {sums.deltaCuota != null && (
          <SumStat theme={theme} k={cuotaSimple ? 'Δ vs cuota' : 'Δ vs ideal'} v={`${sums.deltaCuota >= 0 ? '+' : ''}${sums.deltaCuota.toFixed(1)}%`} vColor={sums.deltaCuota >= 0 ? P.green : P.red} />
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

// ═══════════════ Familia Card · donut ring + leyenda ═══════════════
function FamiliaCard({ theme, P, familias, totalYTD, selected, onSelect }) {
  const total = familias.reduce((s, f) => s + f.monto, 0);
  const anySelected = selected != null;
  // Donut geometry
  const size = 240, cx = size / 2, cy = size / 2, rOuter = 108, rInner = 76;
  const arcs = [];
  if (total > 0) {
    let acc = 0;
    for (const f of familias) {
      const startAng = (acc / total) * Math.PI * 2 - Math.PI / 2;
      acc += f.monto;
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
  const top1 = familias[0];
  return (
    <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '14px 16px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6, gap: 8 }}>
        <h5 style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.015em', margin: 0, color: theme.text }}>
          Composición por familia · YTD
        </h5>
        {anySelected && (
          <button onClick={() => onSelect(null)}
            style={{
              background: 'transparent', border: 0, cursor: 'pointer',
              fontFamily: TYPO.fontText, fontSize: 10.5, fontWeight: 500, color: P.accent,
              padding: '2px 8px', borderRadius: 999,
            }}
            title="Quitar filtro"
          >Ver todas ›</button>
        )}
      </div>
      {familias.length === 0 ? (
        <div style={{ padding: '30px 4px', textAlign: 'center', color: theme.textMuted, fontSize: 11 }}>Sin datos aún</div>
      ) : (
        <div className="dona-leyenda" style={{ display: 'grid', gridTemplateColumns: `${size + 12}px minmax(0, 1fr)`, gap: 18, alignItems: 'center', marginTop: 4, flex: 1 }}>
          {/* Ring */}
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
            {/* Centro */}
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
              {anySelected ? (() => {
                const f = familias.find(x => x.name === selected);
                const pct = f && total > 0 ? (f.monto / total * 100) : 0;
                return (
                  <>
                    <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600 }}>{selected}</div>
                    <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: theme.text, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{pct.toFixed(0)}%</div>
                    <div style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 12, color: theme.textMuted, marginTop: 2 }}>{f ? fmt.money(f.monto) : '—'}</div>
                  </>
                );
              })() : (
                <>
                  <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600 }}>YTD</div>
                  <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 28, fontWeight: 700, letterSpacing: '-0.025em', color: theme.text, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}><MontoAuto v={totalYTD.monto} /></div>
                  <div style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 12, color: theme.textMuted, marginTop: 2 }}>{familias.length} familias</div>
                </>
              )}
            </div>
          </div>
          {/* Leyenda · las filas se distribuyen para llenar la altura disponible */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignSelf: 'stretch', height: '100%' }}>
            <div style={{ fontFamily: TYPO.fontText, fontSize: 10, color: theme.textSubtle || theme.textMuted, fontStyle: 'italic', marginBottom: 2 }}>click filtra tabla</div>
            {familias.map((f, i) => {
              const isActive = selected === f.name;
              const isDim = anySelected && !isActive;
              const pct = total > 0 ? (f.monto / total * 100) : 0;
              return (
                <div key={f.name}
                  onClick={() => onSelect(isActive ? null : f.name)}
                  style={{
                    display: 'grid', gridTemplateColumns: '12px minmax(0, 1fr) auto auto', gap: 10, alignItems: 'center',
                    padding: '6px 10px', margin: '0 -10px', borderRadius: 8,
                    cursor: 'pointer', opacity: isDim ? 0.45 : 1,
                    background: isActive ? `${f.color}18` : 'transparent',
                    transition: 'background 160ms, opacity 160ms',
                    flex: 1, minHeight: 34,
                  }}
                  onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = `${theme.text}05`; }}
                  onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}>
                  <span style={{ width: 12, height: 12, borderRadius: 4, background: f.color }} />
                  <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: isActive ? 700 : 600, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                  <span style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 11.5, color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}>{pct.toFixed(1)}%</span>
                  <span style={{ fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 12, color: theme.text, fontWeight: 600, textAlign: 'right', minWidth: 64, fontVariantNumeric: 'tabular-nums' }}>{fmt.money(f.monto)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════ Tabla SKU ═══════════════
// Devuelve las columnas originales del SellInCliente: Marca · SKU · Descripción
// · Categoría · Roadmap · 12 meses (piezas SI heat map) · Promedio · Total
// Al final agrega Sell Out YTD: Pzs SO · Monto SO · Ratio SO/SI
function TablaSKU({ theme, P, rows, busqueda, onChangeBusqueda, orden, onToggleSort, familiaFilter, onClearFamilia, unidad = 'piezas', onUnidad = () => {} }) {
  const [tope, setTope] = useState(filasIniciales); // rendimiento: se montan 120 filas (40 con dedo) y «Mostrar más» añade de 200 en 200
  const cajaRef = useCajaTactil();
  const fmtU = fmtUnidad(unidad);
  const isDark = theme.mode === 'dark';
  // Max celda (piezas mensuales) para heat coloring
  const maxCelda = useMemo(() => {
    let m = 0;
    for (const r of rows) for (const v of (unidad === 'monto' ? r.montos : r.piezas)) if (v > m) m = v;
    return m || 1;
  }, [rows, unidad]);

  // Heat pill · Apple iOS blue con 4 intensidades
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

  const roadmapChip = (r) => {
    if (!r) return null;
    const key = String(r).toUpperCase();
    const map = {
      RMI:  { bg: `${P.teal}22`,   color: P.teal },
      RML:  { bg: `${P.purple}22`, color: P.purple },
      RMS:  { bg: `${P.pink}22`,   color: P.pink },
      '2026': { bg: `${P.orange}22`, color: P.orange },
    };
    const style = map[key] || { bg: `${theme.text}0F`, color: theme.textMuted };
    return (
      <span style={{ padding: '2px 6px', borderRadius: 4, fontFamily: TYPO.fontDisplay, fontSize: 9, fontWeight: 700, letterSpacing: '0.04em', ...style }}>
        {r}
      </span>
    );
  };

  return (
    <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: `1px solid ${theme.divider || theme.border}`, flexWrap: 'wrap' }}>
        <h5 style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.015em', margin: 0, color: theme.text }}>
          Detalle por SKU
        </h5>
        {familiaFilter && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '4px 10px 4px 10px', borderRadius: 999,
            background: `${P.accent}18`, border: `1px solid ${P.accent}40`,
            color: P.accent, fontFamily: TYPO.fontDisplay, fontSize: 10.5, fontWeight: 600,
          }}>
            Familia: {familiaFilter}
            <button onClick={onClearFamilia}
              style={{
                background: 'transparent', border: 0, cursor: 'pointer', padding: 0,
                color: P.accent, fontSize: 14, lineHeight: 1, marginLeft: 2,
              }}
              title="Quitar filtro"
            >×</button>
          </span>
        )}
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px',
          background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
          border: `1px solid ${theme.border}`, borderRadius: 999, height: 28,
          fontSize: 11, color: theme.textMuted, flex: 1, maxWidth: 280,
        }}>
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
      <div ref={cajaRef} className="tabla-sku" data-ocultar="3 4" style={{ overflow: 'auto', maxHeight: '65vh' }}>
        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontVariantNumeric: 'tabular-nums' }}>
          <thead>
            <tr>
              <SortableHeader theme={theme} col="sku" label="SKU" orden={orden} onToggleSort={onToggleSort} align="left" width={118} />
              <SortableHeader theme={theme} col="descripcion" label="Descripción" orden={orden} onToggleSort={onToggleSort} align="left" />
              <SortableHeader theme={theme} col="categoria" label="Categoría" orden={orden} onToggleSort={onToggleSort} align="left" width={110} />
              <SortableHeader theme={theme} col="rdmp" label="Roadmap" orden={orden} onToggleSort={onToggleSort} align="left" width={80} />
              {MESES.map((m, i) => (
                <SortableHeader key={m} theme={theme} col={`mes-${i}`} label={m} orden={orden} onToggleSort={onToggleSort} align="right" width={38} />
              ))}
              <SortableHeader theme={theme} col="promedio" label="Prom." orden={orden} onToggleSort={onToggleSort} align="right" width={54} />
              <SortableHeader theme={theme} col="total" label="Total" orden={orden} onToggleSort={onToggleSort} align="right" width={62} />
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, tope).map((r) => {
              return (
                <tr key={r.sku} style={{ borderTop: `1px solid ${theme.divider || theme.border}` }}>
                  <td style={{ ...cellStyle(theme, 'left'), display: 'flex', alignItems: 'center', gap: 6 }}>{r.sku}{r.marca && <span title={r.marca} style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.04em', color: theme.textMuted, textTransform: 'uppercase' }}>{String(r.marca).slice(0, 2)}</span>}</td>
                  <td style={{ ...cellStyle(theme, 'left'), maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.descripcion}>{r.descripcion || '—'}</td>
                  <td style={cellStyle(theme, 'left')}>{r.categoria || '—'}</td>
                  <td style={cellStyle(theme, 'left')}>{roadmapChip(r.rdmp) || '—'}</td>
                  {(unidad === 'monto' ? r.montos : r.piezas).map((v, i) => {
                    const h = heatCell(v);
                    return (
                      <td key={i} style={{ ...cellStyle(theme, 'right'), padding: '3px 3px', fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums' }}>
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
                </tr>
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

function SortableHeader({ theme, col, label, orden, onToggleSort, align, width }) {
  const active = orden.col === col;
  const Icon = !active ? ArrowUpDown : orden.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th style={{
      position: 'sticky', top: 0, background: theme.surface, zIndex: 1,
      textAlign: align, padding: '7px 6px',
      fontFamily: TYPO.fontDisplay, fontWeight: 600, fontSize: 9.5,
      textTransform: 'uppercase', letterSpacing: '0.06em', color: theme.textMuted,
      borderBottom: `1px solid ${theme.border}`, whiteSpace: 'nowrap', width,
    }}>
      <button onClick={() => onToggleSort(col)}
        style={{
          background: 'transparent', border: 0, padding: 0,
          fontFamily: 'inherit', fontSize: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit',
          color: active ? theme.text : 'inherit', fontWeight: active ? 700 : 600,
          cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
        }}>
        {label}
        <Icon size={11} />
      </button>
    </th>
  );
}

function cellStyle(theme, align) {
  return {
    padding: '5px 7px', fontSize: 11.5, fontFamily: TYPO.fontText, color: theme.text,
    textAlign: align, whiteSpace: 'nowrap',
  };
}
