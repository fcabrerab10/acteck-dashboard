// Pagos · Hoja de control (2026-12-21). La hoja que Fernando lleva por cliente y año, copiada tal cual a
// `pagos_hoja_control` (scripts/cargar-hoja-control.mjs): tabla del año, condiciones, saldo de cada fondo y eventos
// pagados con folio. Los saldos son los de la hoja, no se recalculan. Una sola vista para web y celular (`movil`).
import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Segmented, Cargando } from '../../../components/kit';
import { Cifras, RELLENO } from '../../../components/kit/EstiloV5';
import { CLIENTE_LABEL, CLIENTE_COLOR } from './reglas';
import { resumenHoja, formatoColumna, etiquetaColumna } from './hojaControl';

const CLIENTES = ['digitalife', 'pcel', 'dicotech'];
const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dinero = (n) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('es-MX')}`;
const pct = (n) => `${(n * 100).toFixed(Math.abs(n * 100 - Math.round(n * 100)) < 0.005 ? 0 : 2)}%`;
const titulo = (t) => { const s = String(t || '').toLowerCase().replace(/\bmkt\b/g, 'MKT').replace(/acteck/g, 'Acteck').replace(/\bq([1-4])\b/g, 'Q$1'); return s.charAt(0).toUpperCase() + s.slice(1); };

export function useHojasControl() {
  return useQuery({
    queryKey: ['pagos', 'hoja-control'], staleTime: 10 * 60 * 1000,
    queryFn: async () => { const { data, error } = await supabase.from('pagos_hoja_control').select('cliente,anio,datos,cargado_at'); if (error) throw error; return data || []; },
  });
}

function pintar(v, formato) {
  if (v == null) return '—';
  if (typeof v === 'number') return formato === 'pct' ? pct(v) : formato === 'entero' ? String(Math.round(v)) : formato === 'texto' ? String(v) : dinero(v);
  const m = /^(20\d\d)-(\d\d)$/.exec(v);
  if (m) return `${MES3[Number(m[2]) - 1]} ${m[1].slice(2)}`;
  const s = String(v);
  return s === s.toUpperCase() && s.length > 3 ? titulo(s) : s;
}

/** Tabla de la hoja tal cual: cols = etiquetas de la hoja; filas = arreglos de valores (o { tipo, v }). */
function TablaHoja({ cols, filas, soloCols = null, theme, angosta = false }) {
  const idx = cols.map((_, i) => i).filter((i) => !soloCols || soloCols(cols[i], i));
  const th = { fontSize: 11, fontWeight: 500, color: theme.textMuted, padding: '4px 8px', whiteSpace: 'nowrap', textAlign: 'right' };
  const td = { padding: angosta ? '4px 5px' : '4px 8px', whiteSpace: 'nowrap', textAlign: 'right', fontSize: 12, fontVariantNumeric: 'tabular-nums' };
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%' }}>
        <thead><tr>{idx.map((i, k) => <th key={i} style={{ ...th, textAlign: k === 0 ? 'left' : 'right' }} title={cols[i]}>{etiquetaColumna(cols[i])}</th>)}</tr></thead>
        <tbody>
          {filas.map((f, r) => {
            const v = Array.isArray(f) ? f : f.v, total = !Array.isArray(f) && f.tipo !== 'mes';
            return (
              <tr key={r}>
                {idx.map((i, k) => {
                  const fmt = k === 0 ? 'texto' : formatoColumna(cols[i]);
                  const neg = typeof v[i] === 'number' && v[i] < 0 && fmt === 'dinero';
                  return (
                    <td key={i} style={{ ...td, textAlign: k === 0 || fmt === 'texto' && k < 1 ? 'left' : 'right', fontWeight: total ? 600 : 400, background: total ? RELLENO : undefined,
                      borderRadius: total ? (k === 0 ? '10px 0 0 10px' : k === idx.length - 1 ? '0 10px 10px 0' : 0) : 0, color: neg ? (theme.red || '#FF3B30') : undefined,
                      maxWidth: k === 0 ? (angosta ? 118 : 260) : undefined, overflow: k === 0 ? 'hidden' : undefined, textOverflow: k === 0 ? 'ellipsis' : undefined }} title={k === 0 ? String(v[i] ?? '') : undefined}>
                      {k === 0 && total && !Array.isArray(f) ? (f.tipo === 'anio' ? 'Año' : 'Trimestre') : pintar(v[i], fmt)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Cuadro({ t, sub, children }) {
  const { theme } = useTheme();
  return (
    <div style={{ background: RELLENO, borderRadius: 22, padding: '12px 12px 10px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', padding: '0 4px' }}>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 13.5, fontWeight: 600 }}>{t}</span>
        {sub ? <span style={{ fontSize: 11, color: theme.textMuted }}>{sub}</span> : null}
      </div>
      {children}
    </div>
  );
}

/** Vista pura (SSR). hojas = filas de pagos_hoja_control. */
export function HojaControlVista({ hojas = [], cliente, onCliente, movil = false, anioInicial = null, embebido = false }) {
  const { theme } = useTheme();
  const aniosDe = (c) => hojas.filter((h) => h.cliente === c).map((h) => h.anio).sort((a, b) => b - a);
  const conHoja = CLIENTES.filter((c) => aniosDe(c).length);
  const sel = conHoja.includes(cliente) ? cliente : conHoja[0];
  const anios = aniosDe(sel);
  const [anioSel, setAnio] = useState(anioInicial);
  const anio = anios.includes(anioSel) ? anioSel : anios[0];
  const hoja = hojas.find((h) => h.cliente === sel && h.anio === anio);
  const R = useMemo(() => (hoja ? resumenHoja(hoja.datos) : null), [hoja]);
  const filasClientes = useMemo(() => conHoja.map((c) => { const h = hojas.find((x) => x.cliente === c && x.anio === anio) || null; return { c, r: h ? resumenHoja(h.datos) : null }; }), [hojas, anio, conHoja.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!hoja) return <div style={{ padding: 16, fontSize: 12.5, color: theme.textMuted }}>Todavía no hay hoja de control cargada.</div>;
  const d = hoja.datos, rojo = theme.red || '#FF3B30';
  const soloMovil = movil ? (label) => /^MES$|^FACT|^%|\(\$\)|\$\)/i.test(String(label).trim()) : null;
  const num = { fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontWeight: 700, fontVariantNumeric: 'tabular-nums' };

  return (
    <div style={{ margin: movil ? '0 8px' : 0, padding: embebido ? 0 : movil ? 10 : 16, borderRadius: movil ? 24 : 28, background: embebido ? 'transparent' : theme.surface, color: theme.text, fontFamily: TYPO.fontText, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 16, fontWeight: 600 }}>Hoja de control {anio}</span>
        <Segmented size="sm" value={String(anio)} onChange={(v) => setAnio(Number(v))} options={anios.map((a) => ({ id: String(a), label: String(a) }))} />
      </div>

      {/* Los tres clientes en un renglón cada uno */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filasClientes.map(({ c, r }) => (
          <button key={c} type="button" onClick={() => onCliente?.(c)} style={{ display: 'grid', gridTemplateColumns: movil ? '1fr 1fr' : '150px repeat(4, minmax(0, 1fr))', gap: 8, alignItems: 'center', textAlign: 'left', border: 0, cursor: 'pointer',
            background: c === sel ? 'rgba(120,120,128,0.24)' : RELLENO, color: theme.text, borderRadius: 16, padding: '9px 12px', fontFamily: TYPO.fontText, fontSize: 12 }}>
            <b style={{ fontSize: 14, fontWeight: 600 }}><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: CLIENTE_COLOR[c], marginRight: 6 }} />{CLIENTE_LABEL[c]}</b>
            {r ? <>
              <span><span style={{ color: theme.textMuted }}>alcance </span><span style={num}>{r.alcance != null ? pct(Math.round(r.alcance * 1000) / 1000) : '—'}</span></span>
              <span><span style={{ color: theme.textMuted }}>generó </span><span style={num}>{dinero(r.generado)}</span></span>
              <span><span style={{ color: theme.textMuted }}>se le dio </span><span style={num}>{dinero(r.dado)}</span></span>
              <span><span style={{ color: theme.textMuted }}>saldo de fondos </span><span style={{ ...num, color: r.saldo < 0 ? rojo : undefined }}>{dinero(r.saldo)}</span></span>
            </> : <span style={{ color: theme.textMuted, gridColumn: movil ? 'auto' : 'span 4' }}>sin hoja de {anio}</span>}
          </button>
        ))}
      </div>

      <Cifras movil={movil} cifras={[
        { pro: true, eti: `saldo de fondos de ${CLIENTE_LABEL[sel]}`, v: dinero(R.saldo), color: R.saldo < 0 ? rojo : undefined,
          nota: R.fondos.map((f) => `${titulo(f.titulo)} ${dinero(f.saldo)}`).join(' · ') },
        { eti: `alcance ${anio}`, v: R.alcance != null ? pct(Math.round(R.alcance * 1000) / 1000) : '—', sub: `${dinero(R.facturado || 0)} de ${dinero(R.cuota || 0)}` },
        { eti: 'generó', v: dinero(R.generado), sub: `${R.fondos.length} fondo${R.fondos.length === 1 ? '' : 's'}` },
        { eti: 'se le dio', v: dinero(R.dado), sub: `${R.eventos} evento${R.eventos === 1 ? '' : 's'} con folio` },
      ]} />

      <Cuadro t={`Año ${anio}`} sub={movil ? 'facturación, alcance y lo que generó' : 'cuota, facturación, lo que se descuenta y lo que generó cada fondo'}>
        <TablaHoja cols={d.meses.cols} filas={d.meses.filas} soloCols={soloMovil} theme={theme} />
      </Cuadro>

      <div style={{ display: 'grid', gridTemplateColumns: movil ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: 10 }}>
        {d.fondos.map((f, i) => <Cuadro key={`f${i}`} t={titulo(f.titulo)} sub="saldo de la hoja"><TablaHoja cols={f.cols} filas={f.filas} theme={theme} angosta={movil} soloCols={movil ? (l) => !/SALDO A INICIO|INICIO DE MES/i.test(l) : null} /></Cuadro>)}
        {d.condiciones.map((c, i) => <Cuadro key={`c${i}`} t={titulo(c.titulo)} sub="alcance → % de cada fondo"><TablaHoja cols={c.cols} filas={c.filas} theme={theme} angosta={movil} /></Cuadro>)}
      </div>

      {d.eventos.map((e, i) => (
        <Cuadro key={`e${i}`} t={`Pagos · ${titulo(e.titulo).replace(/^Administracion (de )?/i, '').replace(/\(eventos generales\)/i, '').trim()}`} sub={`${e.filas.length} evento${e.filas.length === 1 ? '' : 's'}`}>
          <TablaHoja cols={e.cols} filas={e.filas} soloCols={movil ? (l) => !/NUMERO DE PAGOS/i.test(l) : null} theme={theme} angosta={movil} />
        </Cuadro>
      ))}

      <span style={{ fontSize: 11, color: theme.textMuted, padding: '0 4px' }}>
        Copiada de tu hoja de control{hoja.cargado_at ? ` el ${new Date(hoja.cargado_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}. Los saldos son los de la hoja; no se recalculan aquí.
      </span>
    </div>
  );
}

export default function PanelHojaControl({ cliente, onCliente, movil = false, embebido = false }) {
  const { data, isLoading, error } = useHojasControl();
  const { theme } = useTheme();
  if (isLoading) return <Cargando minHeight={220} />;
  if (error) return <div style={{ padding: 16, fontSize: 12, color: theme.red || '#FF3B30' }}>No se pudo leer la hoja de control: {String(error.message || error)}</div>;
  return <HojaControlVista hojas={data || []} cliente={cliente} onCliente={onCliente} movil={movil} embebido={embebido} />;
}
