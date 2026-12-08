// EnsamblesResumen — cómo se miden los ensambles de Digitalife (2026-12-01; Fernando eligió el híbrido A + C del
// mockup EArYECB16CMyHJeVXZTDLB y pidió «ver si a un mismo ensamble se le pusieron más de un componente»).
//   Tarjeta 1 · PCs armadas del mes: cuántas, componentes nuestros, piezas por PC, monto estimado, tira del año,
//               reparto por nº de componentes nuestros (1 · 2 · 3 o más) y las combinaciones más comunes.
//   Tarjeta 2 · Cuánto de cada familia sale dentro de una PC (piezas por ensamble ÷ piezas totales de la familia).
// PCs = equipos (gabinetes del pedido o, sin gabinete, la familia con más piezas; `v_sellout_ensambles_pc`), no folios; datos de `v_sellout_ensambles_combo_mes` (una consulta chica por
// año) y de las filas SKU × mes que la pantalla ya tiene. `resumenEnsambles` es puro (pruebas en test-ensambles-resumen).
import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Panel } from '../../../components/kit';
import { MontoAuto } from '../../../components/kit/Monto';
import { int, moneyCompact } from '../../../lib/format';

const N = (v) => Number(v) || 0;
const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** combos = filas de v_sellout_ensambles_combo_mes del año · skuMes = filas sku × mes con piezas y piezas_ensamble. */
export function resumenEnsambles({ combos = [], skuMes = [], familiaDe = () => '', anio, mes }) {
  const delMes = combos.filter((r) => N(r.anio) === anio && N(r.mes) === mes);
  const pcs = delMes.reduce((s, r) => s + N(r.pcs), 0);
  const piezas = delMes.reduce((s, r) => s + N(r.piezas), 0);
  const pedidos = delMes.reduce((s, r) => s + N(r.pedidos), 0);
  const tramo = (r) => (N(r.componentes) >= 3 ? 3 : N(r.componentes));
  const porComponentes = [1, 2, 3].map((n) => { const v = delMes.filter((r) => tramo(r) === n).reduce((s, r) => s + N(r.pcs), 0); return { n, pcs: v, pct: pcs > 0 ? (v / pcs) * 100 : 0 }; });
  const conVarios = porComponentes[1].pcs + porComponentes[2].pcs;
  const mapa = new Map();
  for (const r of delMes) { if (N(r.componentes) < 2) continue; mapa.set(r.combo, (mapa.get(r.combo) || 0) + N(r.pcs)); }
  const combinaciones = [...mapa.entries()].map(([combo, v]) => ({ combo, pcs: v })).sort((a, b) => b.pcs - a.pcs).slice(0, 5);
  const serie = Array.from({ length: 12 }, (_, i) => combos.filter((r) => N(r.anio) === anio && N(r.mes) === i + 1).reduce((s, r) => s + N(r.pcs), 0));
  const anterior = mes > 1 ? serie[mes - 2] : null;
  const fam = new Map();
  for (const r of skuMes) {
    if (N(r.anio) !== anio || N(r.mes) !== mes) continue;
    const f = familiaDe(r.sku) || 'Sin familia';
    const x = fam.get(f) || { familia: f, ens: 0, total: 0 };
    x.ens += N(r.piezas_ensamble); x.total += N(r.piezas); fam.set(f, x);
  }
  const familias = [...fam.values()].filter((x) => x.ens > 0 && x.total > 0).map((x) => ({ ...x, pct: (x.ens / x.total) * 100 })).sort((a, b) => b.ens - a.ens).slice(0, 7);
  return { pcs, pedidos, piezas, porPc: pcs > 0 ? piezas / pcs : null, porComponentes, conVarios, pctVarios: pcs > 0 ? (conVarios / pcs) * 100 : null, combinaciones, serie, anterior, familias };
}

export function EnsamblesResumenVista({ r, mes, anio, montoMes = null, cliente = 'Digitalife' }) {
  const { theme } = useTheme();
  const morado = theme.purple || '#AF52DE', accent = theme.accent || '#007AFF';
  const num = { fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums' };
  const eyebrow = { fontFamily: TYPO.fontDisplay, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: theme.textMuted };
  const pista = (pct, color) => <span style={{ display: 'block', height: 6, borderRadius: 99, background: theme.border, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${Math.max(2, Math.min(100, pct))}%`, borderRadius: 99, background: color }} /></span>;
  const tope = Math.max(1, ...r.serie.slice(0, mes));
  const delta = r.anterior > 0 ? ((r.pcs - r.anterior) / r.anterior) * 100 : null;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 10, alignItems: 'start' }}>
      <Panel titulo="PCs armadas" meta={`${MES[mes - 1]} ${anio} · componentes nuestros dentro de equipos de ${cliente}`}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div style={{ ...num, fontSize: 28, fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1, color: theme.text }}>{int(r.pcs)} <span style={{ fontSize: 12, fontWeight: 400, color: theme.textMuted, letterSpacing: 0 }}>PCs{delta != null ? ` · ${delta >= 0 ? '+' : ''}${Math.round(delta)}% vs ${MES[mes - 2]}` : ''}</span></div>
            <div style={{ ...num, fontSize: 11.5, color: theme.textMuted, marginTop: 6 }}>{r.pedidos > 0 ? `en ${int(r.pedidos)} pedidos · ` : ''}{int(r.piezas)} componentes nuestros · {r.porPc != null ? r.porPc.toFixed(1) : '—'} por PC{montoMes > 0 ? <> · <MontoAuto v={montoMes} chico /> estimado</> : ''}</div>
          </div>
          <div title="PCs armadas por mes" style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 40 }}>
            {r.serie.slice(0, mes).map((v, i) => <span key={i} title={`${MES[i]}: ${int(v)} PCs`} style={{ width: 9, height: `${Math.max(6, (v / tope) * 100)}%`, borderRadius: 3, background: i === mes - 1 ? accent : theme.border }} />)}
          </div>
        </div>
        <div style={{ ...eyebrow, marginTop: 14, marginBottom: 6 }}>Componentes nuestros por PC</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {r.porComponentes.map((x) => (
            <div key={x.n} style={{ display: 'grid', gridTemplateColumns: '96px 1fr 92px', gap: 8, alignItems: 'center', fontSize: 11.5 }}>
              <span style={{ color: theme.text }}>{x.n === 1 ? '1 componente' : x.n === 2 ? '2 componentes' : '3 o más'}</span>
              {pista(x.pct, x.n === 1 ? (theme.textSubtle || theme.textMuted) : accent)}
              <span style={{ ...num, textAlign: 'right', fontWeight: 600, color: theme.text }}>{int(x.pcs)} <span style={{ fontWeight: 400, fontSize: 10, color: theme.textMuted }}>{Math.round(x.pct)}%</span></span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11, color: theme.textMuted, marginTop: 8 }}>{r.pcs > 0 ? `${int(r.conVarios)} de ${int(r.pcs)} PCs (${Math.round(r.pctVarios)}%) llevan dos o más componentes nuestros.` : 'Sin PCs armadas en el mes.'}</div>
        {r.combinaciones.length > 0 && (<>
          <div style={{ ...eyebrow, marginTop: 12, marginBottom: 4 }}>Combinaciones más comunes</div>
          {r.combinaciones.map((c) => (
            <div key={c.combo} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 11.5, padding: '4px 0', borderTop: `1px solid ${theme.divider || theme.border}` }}>
              <span style={{ color: theme.text, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c.combo}>{c.combo}</span>
              <span style={{ ...num, fontWeight: 600, color: theme.text, whiteSpace: 'nowrap' }}>{int(c.pcs)} PCs</span>
            </div>
          ))}
        </>)}
      </Panel>

      <Panel titulo="Cuánto de cada familia se va en PCs" meta={`${MES[mes - 1]} ${anio} · piezas que salen dentro de un equipo`}>
        {r.familias.length === 0 && <div style={{ fontSize: 11.5, color: theme.textMuted }}>Ninguna familia salió por ensamble en el mes.</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {r.familias.map((f) => (
            <div key={f.familia} style={{ display: 'grid', gridTemplateColumns: '128px 1fr 96px', gap: 8, alignItems: 'center', fontSize: 11.5 }}>
              <span style={{ color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={f.familia}>{f.familia}</span>
              {pista(f.pct, morado)}
              <span style={{ ...num, textAlign: 'right', fontWeight: 600, color: theme.text }}>{Math.round(f.pct)}% <span style={{ fontWeight: 400, fontSize: 10, color: theme.textMuted }}>{int(f.ens)} de {int(f.total)}</span></span>
            </div>
          ))}
        </div>
        {r.familias[0] && <div style={{ fontSize: 11, color: theme.textMuted, marginTop: 10 }}>{Math.round(r.familias[0].pct / 10)} de cada 10 piezas de {r.familias[0].familia.toLowerCase()} que salen de {cliente} salen dentro de una PC.</div>}
      </Panel>
    </div>
  );
}

export default function EnsamblesResumen({ clienteKey = 'digitalife', anio, mes, skuMes, familiaDe, montoMes }) {
  const { data: combos = [] } = useQuery({
    queryKey: ['ensambles-combo', clienteKey, anio], staleTime: 5 * 60 * 1000,
    queryFn: async () => { const { data, error } = await supabase.from('v_sellout_ensambles_combo_mes').select('anio,mes,componentes,combo,pcs,piezas,pedidos').eq('cliente', clienteKey).eq('anio', anio); if (error) throw error; return data || []; },
  });
  const r = useMemo(() => resumenEnsambles({ combos, skuMes, familiaDe, anio, mes }), [combos, skuMes, familiaDe, anio, mes]);
  if (!combos.length) return null;
  return <EnsamblesResumenVista r={r} mes={mes} anio={anio} montoMes={montoMes} />;
}
