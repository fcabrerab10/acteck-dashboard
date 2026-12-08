// Bloques (Panel) del Home V3 · presentación pura sobre el resultado de calc.js. Sólo kit + theme/TYPO.
import React, { useState } from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { moneyCompact as $c, money as $, int, fecha, fechaCorta } from '../../../lib/format';
import { Panel, TablaCompacta, HeatCell, Pill, Boton, GraficaLineas, SelectorTrimestres, etiquetaTrimestres } from '../../../components/kit';
import { MESES, META_INV_DIAS } from './config';
import Monto, { MontoAuto } from '../../../components/kit/Monto';
import { useMinutasCliente } from '../../agenda5/base/datos';
import { normalizarMarca, toneMarca } from '../../../lib/marcas';

const signo = (v, d = 1) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`);
const toneRatio = (v) => (v == null ? 'gray' : v >= 80 ? 'green' : v >= 60 ? 'orange' : 'red');
const TONO_ESTADO = { pendiente: 'orange', en_curso: 'blue', esperando_info: 'purple', completado: 'green', activo: 'green', en_proceso: 'blue', pagado: 'green' };

// Mini estadística (k arriba, v abajo) para las filas de sumas dentro de un Panel.
export function Stat(props) {
  const { k, sub, color, monto, signo: conSigno } = props;
  const v = 'monto' in props ? <MontoAuto v={monto} signo={conSigno} /> : props.v;
  const { theme } = useTheme();
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 8.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600, whiteSpace: 'nowrap' }}>{k}</div>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.015em', color: color || theme.text, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{v}</div>
      {sub && <div style={{ fontSize: 9.5, color: theme.textMuted, whiteSpace: 'nowrap' }}>{sub}</div>}
    </div>
  );
}
const FilaStats = ({ children }) => <div data-caja="" style={{ display: 'flex', gap: 18, flexWrap: 'wrap', padding: '2px 2px 10px' }}>{children}</div>;

// ── Sell In vs Sell Out mensual · GraficaLineas del kit (SI principal, SO línea verde, SI año anterior, cuotas) · trimestres combinables · sumas
export function GraficaSiSo({ serie, rango, setRango, anio }) {
  const { theme } = useTheme();
  const { data, sums, meses = [] } = serie;
  const sel = new Set(meses);
  const atenuados = data.map((d, i) => (sel.has(d.m) ? null : i)).filter((i) => i != null);
  const series = [
    { key: 'si', label: `Sell In ${anio}`, tipo: 'principal' },
    { key: 'so', label: 'Sell Out', tipo: 'linea', color: theme.green },
    { key: 'siPrev', label: `Sell In ${anio - 1}`, tipo: 'anterior' },
    { key: 'cuota', label: 'Cuota ideal', tipo: 'cuota' },
    { key: 'cuotaMin', label: 'Cuota mín', tipo: 'cuota', dash: '1 3' },
  ];
  const resumen = `${etiquetaTrimestres(rango)} · ${$c(sums.si)} · ${meses.length} ${meses.length === 1 ? 'mes' : 'meses'}`;
  return (
    <Panel titulo="Sell In vs Sell Out" meta={`${anio} · mensual vs cuota y ${anio - 1}`} acciones={<SelectorTrimestres value={rango} onChange={setRango} resumen={resumen} />}>
      <FilaStats>
        <Stat k={`Sell In ${anio}`} monto={sums.si} sub={<>{anio - 1}: <MontoAuto v={sums.siPrev} chico /></>} />
        <Stat k="Δ YoY" v={signo(sums.yoy)} color={sums.yoy == null ? theme.textMuted : sums.yoy >= 0 ? theme.green : theme.red} />
        <Stat k="Cuota mín" monto={sums.cuotaMin} sub={`Δ ${signo(sums.vsMin)}`} color={sums.vsMin == null ? undefined : sums.vsMin >= 0 ? theme.green : theme.orange} />
        <Stat k="Cuota ideal" monto={sums.cuota} sub={`Δ ${signo(sums.vsIdeal)}`} color={sums.vsIdeal == null ? undefined : sums.vsIdeal >= 0 ? theme.green : theme.orange} />
        <Stat k="Sell Out" monto={sums.so} sub={sums.ratio != null ? `ratio SO/SI ${Math.round(sums.ratio)}%${sums.ratioPrev != null ? ` · ${signo(sums.ratio - sums.ratioPrev)} pp vs ${anio - 1}` : ''}` : 'sin ratio'} />
      </FilaStats>
      <GraficaLineas datos={data.map((d) => ({ x: d.mes, m: d.m, si: d.si, so: d.so, siPrev: d.siPrev, cuota: d.cuota, cuotaMin: d.cuotaMin }))} series={series}
        formato={$c} alto={220} mesesAtenuados={atenuados} mesActivo={data.reduce((acc, d, i) => (d.si != null ? i : acc), -1)} />
    </Panel>
  );
}

// ── Sell In vs Sell Out por marca o por sucursal (HeatCell + ratio)
export function SplitTabla({ filas, cfg, rango, setRango }) {
  const maxSi = Math.max(1, ...filas.map((f) => f.si)), maxSo = Math.max(1, ...filas.map((f) => f.so));
  const sucursal = cfg.split === 'sucursal';
  const cols = [
    { key: 'label', label: sucursal ? 'Sucursal' : 'Marca', align: 'left', render: (f) => <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>{f.label}{sucursal && <Pill size="xs" tone={f.tipo === 'fisica' ? 'blue' : 'gray'}>{f.tipo === 'fisica' ? 'Física' : 'Virtual'}</Pill>}</span> },
    { key: 'si', label: sucursal ? 'Sell In prop.' : 'Sell In', render: (f) => <HeatCell v={f.si} max={maxSi} fmt={$c} /> },
    { key: 'so', label: 'Sell Out', render: (f) => <HeatCell v={f.so} max={maxSo} fmt={$c} /> },
    { key: 'ratio', label: 'SO/SI', render: (f) => <Pill tone={toneRatio(f.ratio)}>{f.ratio == null ? '—' : `${Math.round(f.ratio)}%`}</Pill> },
  ];
  return (
    <Panel titulo={`Sell In vs Sell Out por ${sucursal ? 'sucursal' : 'marca'}`} meta={sucursal ? 'SI repartido según el peso de cada sucursal en el SO' : 'ratio SO/SI'} acciones={<SelectorTrimestres value={rango} onChange={setRango} />}>
      <TablaCompacta columnas={cols} filas={filas} rowKey={(f) => f.key} dense vacio="Sin datos de sell in/out para este rango." />
    </Panel>
  );
}

// ── Top SKUs por sell-out (piezas) · últimos 4 meses con HeatCell
export function TopSkusTabla({ top, onNavegar }) {
  const max = Math.max(1, ...top.filas.flatMap((f) => top.meses.map((m) => f[`m${m}`] || 0)));
  const conMonto = top.filas.some((f) => f.monto > 0);
  const cols = [
    { key: 'sku', label: 'SKU', align: 'left', mono: true, bold: true },
    { key: 'marca', label: 'Marca', align: 'left', render: (f) => <Pill size="xs" tone={toneMarca(f.marca)}>{normalizarMarca(f.marca) || f.marca}</Pill> },
    ...top.meses.map((m) => ({ key: `m${m}`, label: MESES[m - 1], render: (f) => <HeatCell v={f[`m${m}`]} max={max} /> })),
    { key: 'total', label: 'Pzs', bold: true, render: (f) => int(f.total) },
    ...(conMonto ? [{ key: 'monto', label: 'Monto', render: (f) => $c(f.monto) }] : []),
  ];
  return (
    <Panel titulo="Top SKUs · sell-out" meta="piezas por mes" acciones={onNavegar && <Boton onClick={onNavegar}>Ver Sell Out</Boton>}>
      <TablaCompacta columnas={cols} filas={top.filas} rowKey={(f) => f.sku} dense vacio="Sin sell-out por SKU este año." />
    </Panel>
  );
}

// ── Inventario del cliente · snapshot + días + SKUs críticos
export function InventarioPanel({ r, onNavegar }) {
  const { theme } = useTheme();
  const dias = r.diasInv;
  const cols = [
    { key: 'sku', label: 'SKU', align: 'left', mono: true, bold: true },
    { key: 'titulo', label: 'Producto', align: 'left', maxWidth: 220 },
    { key: 'prom', label: 'Rotación/mes', render: (f) => int(f.prom) },
    { key: 'stock', label: 'Stock', render: (f) => int(f.stock) },
    { key: 'dias', label: 'Cobertura', render: (f) => <Pill tone={f.dias < 7 ? 'red' : f.dias < 15 ? 'orange' : 'yellow'}>{f.dias}d</Pill> },
  ];
  return (
    <Panel titulo="Inventario del cliente" meta={r.inv.semana ? `semana ${r.inv.semana} · ${r.inv.anio}` : 'sin snapshot'} acciones={onNavegar && <Boton onClick={onNavegar}>Ver detalle</Boton>}>
      <FilaStats>
        <Stat k="Valor" monto={r.inv.valor} sub={`${int(r.inv.stock)} pzs · ${int(r.inv.skus)} SKUs con stock`} />
        <Stat k="Días de inventario" v={dias != null ? `${dias}d` : '—'} sub={`meta ${META_INV_DIAS}d${dias != null && dias > META_INV_DIAS ? ` · ▲${dias - META_INV_DIAS}d` : ''}`} color={dias == null ? theme.textMuted : dias > META_INV_DIAS ? theme.orange : theme.green} />
        <Stat k="Cobertura" v={dias == null ? '—' : dias <= 30 ? 'Riesgo stockout' : dias <= 90 ? 'Óptimo' : dias <= 150 ? 'Alto' : 'Sobreinventario'} color={dias == null ? theme.textMuted : dias <= 30 ? theme.red : dias <= 90 ? theme.green : theme.orange} />
        {r.inv.transito > 0 && <Stat k="Tránsito del cliente" v={`${int(r.inv.transito)} pzs`} />}
        <Stat k="SKUs críticos" v={String(r.criticos.length)} sub="< 30 días de cobertura" color={r.criticos.length ? theme.red : theme.green} />
      </FilaStats>
      {r.criticos.length > 0 && <TablaCompacta columnas={cols} filas={r.criticos} rowKey={(f) => f.sku} dense />}
    </Panel>
  );
}

// ── Crédito y cobranza · saldo, DSO, aging (click en un tramo → top 3 facturas)
export function CobranzaPanel({ r, onNavegar }) {
  const { theme } = useTheme();
  const [abierto, setAbierto] = useState(null);
  const c = r.cartera, b = c.buckets;
  const tramos = [['d1_30', '1-30 d', theme.orange], ['d31_60', '31-60 d', theme.orange], ['d61_90', '61-90 d', theme.red], ['mas90', '+90 d', theme.red]];
  const monto = (k) => b[k].reduce((s, f) => s + f.saldo, 0);
  const maxB = Math.max(1, ...tramos.map(([k]) => monto(k)));
  return (
    <Panel titulo="Crédito y cobranza" meta={c.corte ? `corte ${fecha(c.corte)}` : 'sin estado de cuenta'} acciones={onNavegar && <Boton onClick={onNavegar}>Ver cartera</Boton>}>
      <FilaStats>
        <Stat k="Saldo actual" monto={c.total || c.saldo} sub={<><MontoAuto v={c.alDia} chico /> al día</>} />
        <Stat k="Vencido" monto={c.vencido} sub={c.total > 0 ? `${Math.round((c.vencido / c.total) * 100)}% del saldo` : ''} color={c.vencido > 0 ? theme.red : theme.green} />
        <Stat k="Por vencer" monto={c.aVencer} />
        <Stat k="DSO" v={c.dso != null ? `${c.dso} d` : '—'} color={c.dso == null ? theme.textMuted : c.dso <= 60 ? theme.green : c.dso <= 90 ? theme.orange : theme.red} />
        {c.notasCredito > 0 && <Stat k="Notas de crédito" monto={c.notasCredito} />}
        {c.cobranzaMes != null && <Stat k="Cobranza est. mes" monto={c.cobranzaMes} sub="fact. + Δ saldo" />}
      </FilaStats>
      <div data-caja>
      {tramos.map(([k, label, col]) => (
        <div key={k} onClick={() => setAbierto(abierto === k ? null : k)} style={{ display: 'grid', gridTemplateColumns: '60px 1fr 28px 86px', gap: 8, alignItems: 'center', padding: '4px 6px', borderRadius: 6, cursor: 'pointer', fontSize: 10.5, background: abierto === k ? theme.surfaceHover : 'transparent' }}>
          <span style={{ color: theme.textMuted, fontWeight: 500 }}>{label}</span>
          <span style={{ height: 4, background: theme.border, borderRadius: 999, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${Math.min(100, (monto(k) / maxB) * 100)}%`, background: col, borderRadius: 999 }} /></span>
          <span style={{ fontFamily: TYPO.fontDisplay, color: theme.textMuted, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{b[k].length || '—'}</span>
          <span style={{ fontFamily: TYPO.fontDisplay, fontWeight: 600, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}><MontoAuto v={monto(k)} /></span>
        </div>
      ))}
      </div>
      {abierto && b[abierto].length > 0 && (
        <TablaCompacta dense columnas={[{ key: 'folio', label: 'Factura', align: 'left', mono: true }, { key: 'dias', label: 'Atraso', render: (f) => `${f.dias}d` }, { key: 'saldo', label: 'Saldo', render: (f) => $(f.saldo) }]} filas={b[abierto].slice(0, 3)} rowKey={(f, i) => i} />
      )}
    </Panel>
  );
}

// ── Pendientes activos + últimas minutas (resumen, sólo lectura)
export function PendientesMinutas({ d }) {
  const { theme } = useTheme();
  const [minuta, setMinuta] = useState(null);
  const pend = d.pendientes.filter((p) => p.estado !== 'completado').slice(0, 6);
  return (
    <Panel titulo="Pendientes y minutas" meta={`${pend.length} activos · ${d.minutas.length} minutas recientes`}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        <div>
          {pend.length === 0 && <div style={{ fontSize: 11, color: theme.textMuted, padding: '6px 0' }}>Sin pendientes activos.</div>}
          {pend.map((p) => (
            <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, padding: '5px 0', borderBottom: `1px solid ${theme.border}`, fontSize: 11.5 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 500, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.titulo || p.descripcion}</div>
                <div style={{ fontSize: 10, color: theme.textMuted }}>{[p.responsable, p.fecha_entrega ? `entrega ${fechaCorta(p.fecha_entrega)}` : null].filter(Boolean).join(' · ')}</div>
              </div>
              <Pill size="xs" tone={TONO_ESTADO[p.estado] || 'gray'}>{String(p.estado || 'pendiente').replace('_', ' ')}</Pill>
            </div>
          ))}
        </div>
        <div>
          {d.minutas.length === 0 && <div style={{ fontSize: 11, color: theme.textMuted, padding: '6px 0' }}>Sin minutas registradas.</div>}
          {d.minutas.map((m) => (
            <div key={m.id} style={{ padding: '5px 0', borderBottom: `1px solid ${theme.border}`, fontSize: 11.5 }}>
              <div onClick={() => setMinuta(minuta === m.id ? null : m.id)} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, cursor: 'pointer' }}>
                <span style={{ fontWeight: 500, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.titulo || `Reunión ${fecha(m.fecha_reunion)}`}</span>
                <span style={{ fontSize: 10, color: theme.textMuted, whiteSpace: 'nowrap' }}>{fechaCorta(m.fecha_reunion)} · {m.fuente === 'plaud' ? 'Plaud' : 'Manual'}</span>
              </div>
              {minuta === m.id && <div style={{ marginTop: 6, fontSize: 11, color: theme.textMuted, whiteSpace: 'pre-wrap', maxHeight: 180, overflow: 'auto', lineHeight: 1.5 }}>{m.contenido}</div>}
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

// ── Marketing · próximas actividades + inversión del año
export function MarketingPanel({ r, anio, onNavegar }) {
  const { theme } = useTheme();
  const m = r.marketing;
  return (
    <Panel titulo="Marketing" meta={<>{m.activas} activas · {m.total} actividades {anio} · inversión <Monto v={m.inversion} /></>} acciones={onNavegar && <Boton onClick={onNavegar}>Ver marketing</Boton>}>
      {m.proximas.length === 0 && <div style={{ fontSize: 11, color: theme.textMuted }}>Sin actividades próximas ni activas.</div>}
      {m.proximas.map((a) => (
        <div key={a.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 10, alignItems: 'center', padding: '5px 0', borderBottom: `1px solid ${theme.border}`, fontSize: 11.5 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 500, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nombre}</div>
            <div style={{ fontSize: 10, color: theme.textMuted }}>{[a.tipo, a.fecha ? fecha(a.fecha) : a.mes ? MESES[Number(a.mes) - 1] : null, a.inversion ? $c(a.inversion) : null].filter(Boolean).join(' · ')}</div>
          </div>
          <Pill size="xs" tone={TONO_ESTADO[a.estatus] || 'gray'}>{a.estatus}</Pill>
        </div>
      ))}
    </Panel>
  );
}

// ── Secundario (plegado): proyección de cierre, brecha y sugerido de reposición
export function Secundario({ r, anio, mesActual }) {
  const { theme } = useTheme();
  const p = r.proyeccion, colP = p.pct == null ? theme.textMuted : p.pct >= 100 ? theme.green : p.pct >= 90 ? theme.orange : theme.red;
  const brechaMin = r.ytd - r.cuotaMinYtd, brechaIdeal = r.ytd - r.cuotaYtd;
  return (
    <Panel titulo="Proyección, brecha y reposición" meta={p.estacional ? `estacional: ${anio - 1} × ${p.growth != null ? signo((p.growth - 1) * 100) : '—'}` : 'ritmo mixto (40% YTD · 60% últimos 3 meses)'} plegable abiertoInicial={false}>
      <FilaStats>
        <Stat k="Cuota anual" monto={p.cuotaAnual} />
        <Stat k={`Real YTD (al ${MESES[mesActual - 1]})`} monto={p.ytd} sub={p.cuotaAnual > 0 ? `${Math.round((p.ytd / p.cuotaAnual) * 100)}% de la anual` : ''} />
        <Stat k="Proyección cierre" monto={p.proyAnual} sub={p.pct != null ? `${Math.round(p.pct)}% de cuota anual` : ''} color={colP} />
        <Stat k="Brecha proyectada" monto={p.brecha} signo sub={p.brecha < 0 && p.mesesRestantes ? <>falta <MontoAuto v={p.ritmoNecesario} chico />/mes</> : ''} color={p.brecha >= 0 ? theme.green : theme.red} />
      </FilaStats>
      <FilaStats>
        <Stat k="Brecha YTD vs mín" monto={brechaMin} signo sub={<>cuota mín YTD <MontoAuto v={r.cuotaMinYtd} chico /></>} color={brechaMin >= 0 ? theme.green : theme.red} />
        <Stat k="Brecha YTD vs ideal" monto={brechaIdeal} signo sub={<>cuota ideal YTD <MontoAuto v={r.cuotaYtd} chico /></>} color={brechaIdeal >= 0 ? theme.green : theme.red} />
        <Stat k="Sugerido reposición" monto={r.sugerido.monto} sub={`${int(r.sugerido.piezas)} pzs en ${r.sugerido.skus} SKUs · rotación 3m × 3 − stock, topado a disponible Acteck`} color={r.sugerido.monto > 0 ? theme.accent : theme.textMuted} />
      </FilaStats>
    </Panel>
  );
}

// ── Últimas minutas y acuerdos (Agenda V4 · 2026-09-21) ──────────────────────
// Las últimas 5 reuniones con minuta de ESTE cliente (agenda_reuniones) con sus acuerdos abiertos.
// Al tocar una se abre la Agenda con esa minuta: evento global `acteck:navegar`
// { pagina:'agenda', extra:{ reunionId } } → App.jsx lo pasa como `inicial` a Agenda.jsx.
export function MinutasCliente({ clienteKey }) {
  const { theme } = useTheme();
  const { minutas, cargando } = useMinutasCliente(clienteKey);
  const abrir = (r) => window.dispatchEvent(new CustomEvent('acteck:navegar', { detail: { pagina: 'agenda', clienteKey: null, extra: { reunionId: r.id, vista: 'reuniones' } } }));
  const abiertos = minutas.reduce((n, r) => n + r.abiertos, 0);
  return (
    <Panel titulo="Últimas minutas y acuerdos" meta={cargando ? 'cargando…' : `${minutas.length} reunión${minutas.length === 1 ? '' : 'es'}${abiertos ? ` · ${abiertos} acuerdo${abiertos === 1 ? '' : 's'} abierto${abiertos === 1 ? '' : 's'}` : ' · todo cerrado'}`}>
      {!cargando && !minutas.length && <div style={{ fontSize: 11.5, color: theme.textMuted, padding: '4px 0' }}>Sin reuniones registradas para este cliente. Créalas en la Agenda.</div>}
      {minutas.map((r) => (
        <div key={r.id} onClick={() => abrir(r)} role="button"
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: `1px solid ${theme.border}`, cursor: 'pointer' }}>
          <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 10.5, color: theme.textMuted, width: 58, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{fechaCorta(r.fecha)}</span>
          <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 500, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.titulo}</span>
          {r.abiertos > 0
            ? <Pill size="xs" tone="orange">{r.abiertos} abierto{r.abiertos === 1 ? '' : 's'}</Pill>
            : <Pill size="xs" tone="green">cerrada</Pill>}
          <span style={{ fontSize: 10, color: theme.textMuted, whiteSpace: 'nowrap' }}>{r.total} punto{r.total === 1 ? '' : 's'}</span>
        </div>
      ))}
    </Panel>
  );
}
