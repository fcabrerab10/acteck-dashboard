// Inventario v5 (2026-12-09) · los tres bloques que van ARRIBA de «Detalle por SKU», aprobados en la maqueta
// (artifact 45vv4KjBQQqonxtNyELRuL): inventario al cierre de mes año vs año anterior (la lectura cambia al recorrer la
// gráfica), composición como pay y distribución + estatus compactos. Vistas puras: reciben los datos ya armados.
import React, { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import { cachedQuery } from '../../../lib/queries';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Panel, Segmented } from '../../../components/kit';
import { compacto } from '../../../lib/format';
import { CEDIS_CORTO, fmtInt } from './constantes';
import { serieInventarioAnual, lecturaMes, MESES_CORTOS } from './anual';

const RELLENO = 'rgba(120,120,128,0.14)';
const money = (n) => (n == null ? '—' : `$${compacto(n)}`);

/** Libro de los consultores (inventario y días por mes) de los dos años. Sólo internos (RLS). */
export function useInventarioAnual(anio, enabled = true) {
  return useQuery({
    queryKey: ['inventario', 'anual-libro', anio],
    enabled,
    queryFn: async () => {
      const { data, error } = await cachedQuery(supabase.from('libro_financiero').select('anio,mes,clave,valor,libro_anio,libro_mes')
        .eq('hoja', 'inventario').in('anio', [anio - 1, anio]).gte('mes', 1));
      if (error) throw error;
      return data || [];
    },
  });
}

// ── Inventario al cierre de mes · año vs año anterior ─────────────────────────────────────────────────────────────
export function InventarioAnualVista({ serie, anio, sensible = true }) {
  const { theme } = useTheme();
  const [modoSel, setModo] = useState('v');
  const modo = sensible ? modoSel : 'd';
  const [sel, setSel] = useState(null);
  const svg = useRef(null);
  const i = sel ?? Math.max(0, serie.ultimo);
  const L = lecturaMes(serie, i);
  const a = modo === 'v' ? serie.actual.v : serie.actual.d;
  const b = modo === 'v' ? serie.anterior.v : serie.anterior.d;
  const W = 760, H = 170, P = { l: 14, r: 14, t: 12, b: 8 };
  const todos = [...a, ...b].filter((v) => v != null);
  const mn = todos.length ? Math.min(...todos) * 0.9 : 0, mx = todos.length ? Math.max(...todos) * 1.04 : 1;
  const x = (k) => P.l + (k / 11) * (W - P.l - P.r);
  const y = (n) => P.t + (1 - (n - mn) / ((mx - mn) || 1)) * (H - P.t - P.b);
  const linea = (v) => { let d = '', abierto = false; v.forEach((n, k) => { if (n == null) { abierto = false; return; } d += `${abierto ? 'L' : 'M'}${x(k).toFixed(1)} ${y(n).toFixed(1)} `; abierto = true; }); return d; };
  const primero = a.findIndex((n) => n != null);
  const area = serie.ultimo >= 0 && primero >= 0 ? `${linea(a)}L${x(serie.ultimo).toFixed(1)} ${H - P.b} L${x(primero).toFixed(1)} ${H - P.b} Z` : '';
  const mover = (e) => {
    const r = svg.current?.getBoundingClientRect(); if (!r) return;
    const k = Math.max(0, Math.min(11, Math.round((((e.clientX - r.left) / r.width) * W - P.l) / (W - P.l - P.r) * 11)));
    setSel(k);
  };
  const azul = theme.accent || '#007AFF', gris = theme.textMuted;
  const dato = (k, v, color) => (
    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <span style={{ fontSize: 11, color: theme.textMuted, whiteSpace: 'nowrap' }}>{k}</span>
      <span style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 17, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: color || theme.text, whiteSpace: 'nowrap' }}>{v}</span>
    </span>
  );
  const punto = (c) => <i style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 99, background: c, marginRight: 4 }} />;
  const fmtCelda = (v) => (v == null ? '—' : modo === 'v' ? `$${Math.round(v / 1e6)}M` : `${v} d`);
  const pct = L.vsAnterior;
  return (
    <Panel titulo="Inventario al cierre de mes" meta={`${anio} vs ${anio - 1}${sensible ? ' · valor a costo' : ' · días de inventario'}`} padding="8px 14px 10px"
      acciones={sensible ? <Segmented size="sm" value={modo} onChange={setModo} options={[{ id: 'v', label: '$' }, { id: 'd', label: 'Días' }]} /> : null}>
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'flex-end', minHeight: 40, marginBottom: 2, fontFamily: TYPO.fontText }}>
        <span style={{ fontSize: 12, color: theme.textMuted, minWidth: 64, paddingBottom: 3 }}>{L.mes}{L.fuente === 'hoy' ? ' · hoy' : ''}</span>
        {sensible && dato(<>{punto(azul)}{anio}</>, money(L.actual))}
        {sensible && dato(<>{punto(gris)}{anio - 1}</>, money(L.anterior), theme.textMuted)}
        {sensible && dato(`vs ${anio - 1}`, pct == null ? '—' : `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`, pct == null ? theme.textMuted : pct > 0 ? theme.orange : theme.green)}
        {sensible && dato('vs mes anterior', L.vsMesPrevio == null ? '—' : `${L.vsMesPrevio > 0 ? '+' : '−'}$${compacto(Math.abs(L.vsMesPrevio))}`)}
        {dato('Días de inventario', <>{L.dias == null ? '—' : `${L.dias} d`} <small style={{ fontSize: 12, fontWeight: 500, color: theme.textMuted }}>· {anio - 1}: {L.diasAnterior == null ? '—' : `${L.diasAnterior} d`}</small></>)}
      </div>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" height={H} style={{ display: 'block', width: '100%', touchAction: 'pan-y' }}
        onPointerMove={mover} onPointerDown={mover}>
        <defs><linearGradient id="inv-anual" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={azul} stopOpacity="0.32" /><stop offset="1" stopColor={azul} stopOpacity="0" /></linearGradient></defs>
        {area && <path d={area} fill="url(#inv-anual)" />}
        <path d={linea(b)} fill="none" stroke={gris} strokeWidth="1.6" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        <path d={linea(a)} fill="none" stroke={azul} strokeWidth="2.4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <line x1={x(i)} x2={x(i)} y1={P.t} y2={H - P.b} stroke={theme.text} strokeOpacity="0.4" vectorEffect="non-scaling-stroke" />
      </svg>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 4, marginTop: 6, textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontFamily: TYPO.fontText }}>
        {MESES_CORTOS.map((m, k) => (
          <button key={m} type="button" onClick={() => setSel(k)} onMouseEnter={() => setSel(k)}
            style={{ border: 0, font: 'inherit', color: theme.text, cursor: 'default', borderRadius: 9, padding: '3px 0', fontSize: 11, background: k === i ? 'rgba(120,120,128,0.28)' : 'transparent', minWidth: 0 }}>
            {m}
            <b style={{ display: 'block', fontSize: 11.5 }}>{fmtCelda(a[k])}</b>
            <small style={{ color: theme.textMuted, fontSize: 10.5 }}>{fmtCelda(b[k])}</small>
          </button>
        ))}
      </div>
    </Panel>
  );
}

export function InventarioAnual({ anio, mes, medidas, foto, sensible }) {
  const { data: libro = [] } = useInventarioAnual(anio);
  const serie = useMemo(() => serieInventarioAnual({ libro, foto: foto || [], hoy: { anio, mes, valor: medidas?.inv_actual ?? null, dias: medidas?.dias_inv ?? null } }), [libro, foto, anio, mes, medidas]);
  return <InventarioAnualVista serie={serie} anio={anio} sensible={sensible} />;
}

// ── Composición del inventario · pay compacto ─────────────────────────────────────────────────────────────────────
const DIMS = [{ id: 'categoria', label: 'Categoría' }, { id: 'marca', label: 'Marca' }, { id: 'almacen', label: 'Almacén' }];
const COLORES = ['#0A84FF', '#BF5AF2', '#30D158', '#FF9F0A', '#64D2FF', '#FF375F', '#FFD60A', '#8E8E93'];
export function ComposicionPay({ mixes, sensible = true }) {
  const { theme } = useTheme();
  const [dim, setDim] = useState('categoria');
  const { filas, total } = useMemo(() => {
    const l = mixes?.[dim] || [];
    const total = l.reduce((s, r) => s + r.v, 0);
    const top = l.slice(0, 7), resto = l.slice(7);
    const otros = resto.reduce((s, r) => s + r.v, 0);
    return { total, filas: otros > 0 ? [...top, { key: '__otros', label: `Otros (${resto.length})`, v: otros }] : top };
  }, [mixes, dim]);
  const R = 46, C = 2 * Math.PI * R;
  let ac = 0;
  const fmt = (v) => (sensible ? money(v) : `${fmtInt(v)} pz`);
  return (
    <Panel titulo="Composición del inventario" padding="6px 14px 10px" acciones={<Segmented size="sm" value={dim} onChange={setDim} options={DIMS} />}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontFamily: TYPO.fontText }}>
        <svg viewBox="0 0 120 120" width="104" height="104" style={{ flex: 'none' }}>
          {filas.map((r, k) => {
            const f = total > 0 ? r.v / total : 0;
            const seg = <circle key={r.key} cx="60" cy="60" r={R} fill="none" stroke={COLORES[k % COLORES.length]} strokeWidth="17" strokeDasharray={`${Math.max(0, f * C - 1.5).toFixed(2)} ${C}`} strokeDashoffset={(-ac * C).toFixed(2)} transform="rotate(-90 60 60)" />;
            ac += f;
            return seg;
          })}
          <text x="60" y="58" textAnchor="middle" fill={theme.text} fontSize="15" fontWeight="700">{sensible ? `$${Math.round(total / 1e6)}M` : compacto(total)}</text>
          <text x="60" y="72" textAnchor="middle" fill={theme.textMuted} fontSize="9">{sensible ? 'a costo' : 'piezas'}</text>
        </svg>
        <div className="inv-leyenda" style={{ flex: 1, minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0 18px' }}>
          {filas.map((r, k) => (
            <div key={r.key} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, padding: '1.5px 0', minWidth: 0 }}>
              <i style={{ width: 8, height: 8, borderRadius: 99, background: COLORES[k % COLORES.length], flex: 'none' }} />
              <span title={r.label} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</span>
              <span style={{ color: theme.textMuted, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{total > 0 ? ((r.v / total) * 100).toFixed(0) : 0}% · {fmt(r.v)}</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

// ── Distribución y estatus · compacto ─────────────────────────────────────────────────────────────────────────────
export function DistribucionCompacta({ porCedis = [], conteos = {}, cedisFiltro, onCedis, estadoSel, onEstado, soloTransito, onTransito, sensible = true }) {
  const { theme } = useTheme();
  const chip = (id, texto, color, on, onClick) => (
    <button key={id} type="button" onClick={onClick}
      style={{ border: 0, cursor: 'pointer', font: 'inherit', fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, color, background: `${color}${on ? '55' : '2B'}`, outline: on ? `1.5px solid ${color}` : 'none' }}>
      {texto}
    </button>
  );
  return (
    <Panel titulo="Distribución y estatus" meta="tocar filtra la tabla" padding="6px 14px 10px">
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, porCedis.length))}, minmax(0, 1fr))`, gap: 8, fontFamily: TYPO.fontText }}>
        {porCedis.slice(0, 4).map((c) => {
          const on = cedisFiltro === c.cedis;
          return (
            <button key={c.cedis} type="button" onClick={() => onCedis(on ? 'TODOS' : c.cedis)}
              style={{ border: 0, font: 'inherit', color: theme.text, textAlign: 'left', cursor: 'pointer', background: RELLENO, borderRadius: 14, padding: '7px 10px', minWidth: 0, outline: on ? `1.5px solid ${theme.accent}` : 'none' }}>
              <small style={{ color: theme.textMuted, fontSize: 11 }}>{CEDIS_CORTO[c.cedis] || c.cedis}</small>
              <b style={{ display: 'block', fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 15, fontVariantNumeric: 'tabular-nums' }}>{sensible ? money(c.valor) : `${fmtInt(c.piezas)} pz`}</b>
              <small style={{ color: theme.textMuted, fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>{sensible ? `${fmtInt(c.piezas)} pz · ` : ''}{c.share.toFixed(0)}%</small>
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
        {chip('Agotado', `${fmtInt(conteos.agotados)} agotados`, theme.red, estadoSel === 'Agotado', () => onEstado('Agotado'))}
        {chip('Crítica', `${fmtInt(conteos.criticos)} críticos`, theme.red, estadoSel === 'Crítica', () => onEstado('Crítica'))}
        {chip('Sana', `${fmtInt(conteos.sanos)} sanos`, theme.green, estadoSel === 'Sana', () => onEstado('Sana'))}
        {chip('Sobre-stock', `${fmtInt(conteos.sobrestock)} sobre-stock`, theme.orange, estadoSel === 'Sobre-stock', () => onEstado('Sobre-stock'))}
        {chip('transito', `${fmtInt(conteos.transito)} con tránsito`, theme.accent || '#007AFF', !!soloTransito, onTransito)}
      </div>
    </Panel>
  );
}
