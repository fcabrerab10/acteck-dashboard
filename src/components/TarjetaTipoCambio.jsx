// Tarjeta «Tipo de cambio» (estilo v5): el FIX de hoy, cómo ha variado (30 d · 90 d · inicio de año · un año) y el
// trazo de 12 meses que se lee recorriéndolo con el cursor o el dedo. Datos: src/lib/tipoCambio.js (tabla tipo_cambio).
import React, { useRef, useState } from 'react';
import { useTheme } from '../lib/themeContext';
import { TYPO } from '../lib/themeTokens';
import { FUENTE_TC } from '../lib/tipoCambio';

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaCorta = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return `${d} ${MES[m - 1]} ${String(y).slice(2)}`; };
const CORTA = { d30: '30 d', d90: '90 d', anio: 'ene', a1: '1 año' };
const pct = (p) => `${p > 0 ? '+' : ''}${(p * 100).toFixed(1)}%`;

export function TarjetaTipoCambioVista({ variacion, style }) {
  const { theme } = useTheme();
  const ref = useRef(null);
  const [i, setI] = useState(null);
  const base = { background: 'rgba(120,120,128,0.12)', borderRadius: 22, padding: '13px 14px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, color: theme.text, fontFamily: TYPO.fontText, ...style };
  const eti = { fontSize: 12, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  if (!variacion) return <div style={base}><span style={eti}>Tipo de cambio</span><span style={{ fontSize: 12, color: theme.textMuted }}>Sin tipo de cambio cargado.</span></div>;
  const { serie, min, max, contra } = variacion;
  const W = 240, H = 46, n = serie.length;
  const rango = (max.valor - min.valor) || 1;
  const x = (k) => (n > 1 ? (k / (n - 1)) * W : W);
  const y = (v) => 4 + (1 - (v - min.valor) / rango) * (H - 8);
  const linea = serie.map((r, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(r.valor).toFixed(1)}`).join(' ');
  const sel = i != null && serie[i] ? serie[i] : null;
  const mover = (e) => {
    const c = ref.current?.getBoundingClientRect();
    if (!c || !n) return;
    setI(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - c.left) / c.width) * (n - 1)))));
  };
  const visto = sel || { fecha: variacion.fecha, valor: variacion.hoy };
  // Dólar más caro = lo importado cuesta más en pesos (rojo); más barato, verde.
  const tono = (d) => (Math.abs(d) < 0.005 ? theme.textMuted : d > 0 ? theme.red : theme.green);
  return (
    <div style={base}>
      <span style={eti}>Tipo de cambio · {FUENTE_TC} · {fechaCorta(visto.fecha)}</span>
      <span style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 21, fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>
        ${visto.valor.toFixed(2)}
        {sel ? <span style={{ fontSize: 11.5, fontWeight: 500, marginLeft: 6, color: tono(variacion.hoy - sel.valor) }}>hoy {pct((variacion.hoy - sel.valor) / sel.valor)}</span> : null}
      </span>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Tipo de cambio de los últimos 12 meses"
        onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setI(null)}
        style={{ width: '100%', height: H, display: 'block', touchAction: 'pan-y', cursor: 'crosshair' }}>
        <path d={`${linea} L${W},${H} L0,${H} Z`} fill={theme.accent} opacity="0.12" />
        <path d={linea} fill="none" stroke={theme.accent} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        {sel ? <line x1={x(i)} x2={x(i)} y1="0" y2={H} stroke={theme.text} strokeWidth="1" opacity="0.45" vectorEffect="non-scaling-stroke" /> : null}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}>
        <span title={fechaCorta(min.fecha)} style={{ whiteSpace: 'nowrap' }}>12 m · mín ${min.valor.toFixed(2)}</span><span title={fechaCorta(max.fecha)} style={{ whiteSpace: 'nowrap' }}>máx ${max.valor.toFixed(2)}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '2px 12px', marginTop: 2 }}>
        {contra.filter((c) => c.id !== 'ayer').map((c) => (
          <div key={c.id} title={`${c.label}: $${c.valor.toFixed(4)}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 11.5, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
            <span style={{ color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis' }}>{CORTA[c.id] || c.label} <span style={{ color: theme.text }}>${c.valor.toFixed(2)}</span></span>
            <b style={{ color: tono(c.delta) }}>{pct(c.pct)}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export default TarjetaTipoCambioVista;
