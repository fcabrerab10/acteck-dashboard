// Sell in · «Día a día» (5.0.90 · 2026-12-28; maqueta aprobada por Fernando: «con la pura gráfica basta… el promedio
// de días, el día más alto, el día más bajo, y compararlo con el mes anterior»). El mes elegido contra el anterior,
// alineados por día hábil; debajo cuatro cifras, cada una con su dato del mes anterior. Sin faltante ni cuota.
// Una sola vista para web y celular (`movil`). `DiaADiaVista` es pura (SSR y pruebas).
import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { moneyCompact, pct } from '../../../lib/format';
import { GraficaLineas, Segmented } from '../../../components/kit';
import { armarDiaADia, mesAnterior } from './ritmoDiario';

const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const RELLENO = 'rgba(120,120,128,0.12)';
const VISTAS = [{ id: 'acum', label: 'Acumulado' }, { id: 'dia', label: 'Por día' }];

export function useDiaADia(anio, mes, enabled = true) {
  const p = mesAnterior(anio, mes);
  return useQuery({
    queryKey: ['sellin', 'dia-a-dia', anio, mes],
    enabled,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const leer = async (a, m) => { const { data, error } = await supabase.from('v_sellin_empresa_dia').select('anio,mes,dia,fact_neta').eq('anio', a).eq('mes', m); if (error) throw error; return data || []; };
      const [x, y] = await Promise.all([leer(anio, mes), leer(p.anio, p.mes)]);
      return [...x, ...y];
    },
  });
}

export function DiaADiaVista({ d, movil = false, vista = 'acum', onVista }) {
  const { theme } = useTheme();
  const A = d.actual, B = d.anterior, a = d.a, b = d.b;
  const la = MES[A.mes - 1], lb = MES[B.mes - 1];
  const series = [
    { key: vista === 'acum' ? 'acum' : 'dia', label: la, tipo: 'principal' },
    { key: vista === 'acum' ? 'acumAnt' : 'diaAnt', label: `${lb}, mismo día hábil`, tipo: 'anterior' },
  ];
  // En el acumulado, un arranque apenas negativo (devoluciones del día 1) estiraba el eje hasta −40M: se pinta desde 0.
  const datos = vista === 'acum' ? d.datos.map((r) => ({ ...r, acum: r.acum == null ? null : Math.max(0, r.acum), acumAnt: r.acumAnt == null ? null : Math.max(0, r.acumAnt) })) : d.datos;
  const tenue = { fontSize: 11.5, color: theme.textMuted, fontVariantNumeric: 'tabular-nums', lineHeight: 1.35 };
  const dif = a && b && b.promedio ? (a.promedio / b.promedio - 1) * 100 : null;
  const cifras = !a ? [] : [
    { eti: 'promedio por día hábil', v: a.promedio, sub: b ? <>{lb.toLowerCase()} {moneyCompact(b.promedio)}{dif != null ? <span style={{ color: dif >= 0 ? theme.green : theme.red }}> · {dif >= 0 ? '+' : '−'}{pct(Math.abs(dif), 0)}</span> : null}</> : null, pro: true },
    { eti: 'día más alto', v: a.max.v, sub: <>{a.max.dia} {la.toLowerCase()}{b ? ` · en ${lb.toLowerCase()} ${moneyCompact(b.max.v)} el ${b.max.dia}` : ''}</> },
    { eti: 'día más bajo', v: a.min.v, sub: <>{a.min.dia} {la.toLowerCase()}{b ? ` · en ${lb.toLowerCase()} ${moneyCompact(b.min.v)} el ${b.min.dia}` : ''}</> },
    { eti: `acumulado al día hábil ${a.n}`, v: a.total, sub: b ? <>{lb.toLowerCase()} {moneyCompact(b.total)}{d.bMes ? ` · cerró en ${moneyCompact(d.bMes.total)}` : ''}</> : null },
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
      <div style={{ background: RELLENO, borderRadius: 22, padding: movil ? '12px 10px 8px' : '14px 16px 10px', minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
          <span style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 14, fontWeight: 600 }}>
            {MES_L[A.mes - 1].replace(/^./, (c) => c.toUpperCase())} día a día, contra {MES_L[B.mes - 1]}
            <span style={{ fontWeight: 400, color: theme.textMuted, fontSize: 12 }}> · día hábil {A.hasta} de {A.dias.length}</span>
          </span>
          <Segmented value={vista} onChange={onVista} options={VISTAS} />
        </div>
        {a ? <GraficaLineas datos={datos} series={series} alto={movil ? 190 : 230} compacto={movil} mostrarMinMax={false} desdeCero={vista === 'acum'} mesActivo={Math.max(0, A.hasta - 1)} />
          : <div style={{ padding: '28px 0', textAlign: 'center', color: theme.textMuted, fontSize: 13 }}>Este mes todavía no tiene días hábiles.</div>}
        <div style={{ ...tenue, marginTop: 4 }}>El eje son días hábiles (lunes a viernes). Lo facturado en fin de semana se suma al viernes anterior.</div>
      </div>
      {cifras.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${movil ? 150 : 200}px), 1fr))`, gap: 10 }}>
          {cifras.map((c) => (
            <div key={c.eti} style={{ background: c.pro ? theme.text : RELLENO, color: c.pro ? theme.bg : theme.text, borderRadius: 22, padding: '13px 14px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 12, color: c.pro ? 'inherit' : theme.textMuted, opacity: c.pro ? 0.68 : 1 }}>{c.eti}</span>
              <span style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 22, fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{moneyCompact(c.v)}</span>
              {c.sub ? <span style={{ ...tenue, color: c.pro ? 'inherit' : theme.textMuted, opacity: c.pro ? 0.72 : 1 }}>{c.sub}</span> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DiaADia({ anio, mes, movil = false }) {
  const { theme } = useTheme();
  const [vista, setVista] = useState('acum');
  const q = useDiaADia(anio, mes);
  const d = useMemo(() => (q.data ? armarDiaADia(q.data, { anio, mes, hoy: new Date() }) : null), [q.data, anio, mes]);
  if (q.error) return <div style={{ fontSize: 12.5, color: theme.red, padding: 8 }}>No se pudo cargar el día a día.</div>;
  if (!d) return <div className="kit-sk" role="status" aria-busy="true" style={{ height: movil ? 300 : 340, borderRadius: 22, background: RELLENO }} />;
  return <DiaADiaVista d={d} movil={movil} vista={vista} onVista={setVista} />;
}
