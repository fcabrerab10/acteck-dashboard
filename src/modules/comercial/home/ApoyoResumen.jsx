// Apoyo comercial del cliente, por tipo (Resumen v5 · 2026-12-15). Sólo lo ve la gente interna: los clientes con usuario
// propio no. Cada tipo se abre para ver sus conceptos y su mes a mes. Misma fuente que el Sell in consolidado
// (v_bonificaciones_concepto_mes: cuadra con la medida [Bonificaciones]).
import React, { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { usePerfil } from '../../../lib/perfilContext';
import { RELLENO } from '../../../components/kit/EstiloV5';
import { MontoAuto } from '../../../components/kit/Monto';
import { compacto } from '../../../lib/format.js';
import { useApoyoComercial } from '../sellin/datos';
import { apoyoPorTipo } from './apoyoTipos';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const esInterno = (perfil) => !!perfil && (perfil.es_super_admin === true || (perfil.tipo || 'interno') !== 'externo');

function MesAMes({ meses, mesMax, color, theme }) {
  const max = Math.max(...meses.map((v) => Math.abs(v)), 1);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 4 }}>
      {meses.map((v, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, opacity: i < mesMax ? 1 : 0.35, minWidth: 0 }}>
          <div style={{ height: 30, width: '100%', display: 'flex', alignItems: 'flex-end' }}>
            <span style={{ display: 'block', width: '100%', borderRadius: 4, height: `${Math.max(v ? 8 : 0, (Math.abs(v) / max) * 100)}%`, background: v < 0 ? theme.red : color }} />
          </div>
          <span style={{ fontSize: 10, color: theme.text, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{Math.abs(v) >= 1 ? `${v < 0 ? '−' : ''}$${compacto(Math.abs(v))}` : '—'}</span>
          <span style={{ fontSize: 10, color: theme.textMuted }}>{MESES[i]}</span>
        </div>
      ))}
    </div>
  );
}

export default function ApoyoResumen({ clienteKey, anio, mes, base = 0 }) {
  const { theme } = useTheme();
  const perfil = usePerfil();
  const interno = esInterno(perfil);
  const { data } = useApoyoComercial(anio, clienteKey, interno);
  const [abierto, setAbierto] = useState(null);
  const a = useMemo(() => apoyoPorTipo(data?.filas || [], anio, mes, base), [data, anio, mes, base]);
  if (!interno || !a.tipos.length) return null;
  const COLOR = { precios: theme.accent, marketing: theme.purple || '#AF52DE', rebate: theme.green, promos: theme.orange, otros: theme.textMuted };
  const max = Math.max(...a.tipos.map((t) => Math.abs(t.monto)), 1);
  return (
    <div style={{ background: RELLENO, borderRadius: 22, padding: 14, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 14, fontWeight: 600 }}>Apoyo comercial · {anio}</span>
        <span style={{ fontSize: 12, color: theme.textMuted }}><MontoAuto v={a.total} chico />{a.pctBase != null ? ` · ${a.pctBase.toFixed(1)}% de lo facturado` : ''} · sólo interno</span>
      </div>
      {a.tipos.map((t) => {
        const ab = abierto === t.id;
        const nMeses = (c) => c.meses.filter((v) => Math.abs(v) >= 1).length;
        return (
          <div key={t.id} style={{ borderRadius: 14, background: ab ? theme.surface : 'transparent', padding: ab ? '6px 10px 10px' : '0 10px' }}>
            <button type="button" onClick={() => setAbierto(ab ? null : t.id)} aria-expanded={ab}
              style={{ all: 'unset', cursor: 'pointer', display: 'grid', gridTemplateColumns: '14px minmax(120px, 1.1fr) minmax(0, 1.6fr) 96px 40px', gap: 8, alignItems: 'center', width: '100%', padding: '5px 0', fontSize: 12.5, boxSizing: 'border-box' }}>
              <ChevronRight size={13} style={{ color: theme.textMuted, transform: ab ? 'rotate(90deg)' : 'none', transition: 'transform 150ms' }} />
              <span style={{ minWidth: 0 }}><span style={{ fontWeight: 600 }}>{t.label}</span> <span style={{ color: theme.textMuted, fontSize: 11.5 }}>· {t.nota}</span></span>
              <span aria-hidden="true" style={{ height: 7, borderRadius: 9, background: 'rgba(120,120,128,0.24)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', borderRadius: 9, width: `${(Math.abs(t.monto) / max) * 100}%`, background: COLOR[t.id] }} /></span>
              <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}><MontoAuto v={t.monto} chico /></span>
              <span style={{ textAlign: 'right', color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}>{Math.round(t.pct)}%</span>
            </button>
            {ab ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6 }}>
                <MesAMes meses={t.meses} mesMax={mes} color={COLOR[t.id]} theme={theme} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {t.conceptos.map((c) => (
                    <div key={c.codigo} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12 }}>
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c.concepto}>{c.concepto} <span style={{ color: theme.textMuted }}>· {nMeses(c)} {nMeses(c) === 1 ? 'mes' : 'meses'}</span></span>
                      <span style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}><MontoAuto v={c.monto} chico /></span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
