// Bloques (Panel) de Inicio · presentación pura sobre el resultado de calc.js. Sólo kit + theme/TYPO.
import React, { useMemo, useRef } from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { moneyCompact as $c, money as $, int, pct, pp, fechaCorta, relativo } from '../../../lib/format';
import { Panel, TablaCompacta, Pill, Boton, toast, GraficaLineas, Segmented } from '../../../components/kit';
import Monto, { CabeCtx, MontoAuto, useCabe } from '../../../components/kit/Monto';
import { useBandejaHoy, completarItem } from '../../agenda5/base/datos';
import { FilaItem } from '../../agenda5/base/comun';
import { isoDia as isoDiaAgenda } from '../../agenda5/base/calculo';
import { accionAlerta, ejecutarAccion, SEV_LABEL } from '../../../lib/alertas';
import { formatFrescura } from '../../../lib/frescura';
import { MESES, CLIENTE_NOMBRE, canalLabel, PAGINAS } from './config';

const signo = (v, d = 1) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`);
const toneDe = (v) => (v == null ? 'gray' : v >= 0 ? 'green' : 'red');
const toneCuota = (v) => (v == null ? 'gray' : v >= 100 ? 'green' : v >= 85 ? 'blue' : v >= 60 ? 'orange' : 'red');
const SEV_TONE = { critica: 'red', alta: 'orange', media: 'yellow', info: 'gray' };

// Mini estadística (k arriba, v abajo) para las filas de sumas dentro de un Panel. Con `monto` (número en pesos) la
// cifra sale completa si cabe en su fila y abreviada si no (todas las de la fila deciden juntas).
export function Stat(props) {
  const { k, sub, color, monto, chico } = props;
  const v = 'monto' in props ? <MontoAuto v={monto} chico={chico} /> : props.v;
  const { theme } = useTheme();
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 8.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: theme.textMuted, fontWeight: 600, whiteSpace: 'nowrap' }}>{k}</div>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.015em', color: color || theme.text, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{v}</div>
      {sub && <div style={{ fontSize: 9.5, color: theme.textMuted, whiteSpace: 'nowrap' }}>{sub}</div>}
    </div>
  );
}
const FilaStats = ({ children, style }) => <div data-caja="" style={{ display: 'flex', gap: 18, flexWrap: 'wrap', padding: '2px 2px 8px', ...style }}>{children}</div>;

// ── Ventas y margen · últimos 12 meses (Fact Neta + Contribución en barras, MC % en línea) + deducciones del periodo
export function GraficaVentas({ r, onNavegar }) {
  const { theme } = useTheme();
  const orange = theme.orange;
  const c = r.cur, p = r.prev;
  const periodo = r.modo === 'mes' ? `${r.mesL} ${r.anio}` : `YTD ${r.anio}`;
  return (
    <Panel titulo={r.sensible ? "Ventas y margen" : "Ventas"} meta={r.sensible ? "últimos 12 meses · Fact Neta, Contribución y MC %" : "últimos 12 meses · Fact Neta"} acciones={onNavegar && <Boton onClick={onNavegar}>Ver Visión General</Boton>}>
      <GraficaLineas datos={r.serie.map((x) => (r.sensible ? { x: x.label, fn: x.fn, c: x.c, mc: x.mc } : { x: x.label, fn: x.fn }))}
        series={r.sensible
          ? [{ key: 'fn', label: 'Fact Neta', tipo: 'principal' }, { key: 'c', label: 'Contribución', tipo: 'linea', color: theme.green }, { key: 'mc', label: 'MC %', tipo: 'linea', color: orange, dash: '4 3', eje: 'der', formato: (v) => pct(v) }]
          : [{ key: 'fn', label: 'Fact Neta', tipo: 'principal' }]}
        formato={$c} alto={200} mesActivo={r.serie.findIndex((x) => x.actual)} />
      <FilaStats style={{ padding: '10px 2px 0', borderTop: `1px solid ${theme.border}`, marginTop: 6 }}>
        <Stat k={`Deducciones · ${periodo}`} monto={c.lost} sub={c.lostPct != null ? `${pct(c.lostPct)} de la bruta${p.lostPct != null ? ` · ${pp(c.lostPct - p.lostPct)} vs ${r.anio - 1}` : ''}` : ''} color={theme.red} />
        <Stat k="Devoluciones" monto={c.devoluciones} sub={p.devoluciones ? <>{r.anio - 1}: <MontoAuto v={p.devoluciones} chico /></> : null} />
        <Stat k="RMA's" monto={c.rmas} sub={p.rmas ? <>{r.anio - 1}: <MontoAuto v={p.rmas} chico /></> : null} />
        <Stat k="Bonificaciones" monto={c.bonificaciones} sub={p.bonificaciones ? <>{r.anio - 1}: <MontoAuto v={p.bonificaciones} chico /></> : null} />
        <Stat k="Ticket promedio" v={c.ticket != null ? $(c.ticket) : '—'} sub={c.ticket != null ? `${int(c.piezas)} pzs netas` : 'sin unidades en el ERP'} />
      </FilaStats>
    </Panel>
  );
}

// Impacto en dinero / contexto de una alerta según su tipo y meta.
function impactoAlerta(a) {
  const m = a.meta || {};
  switch (a.tipo) {
    case 'rebate_por_generar':     return { monto: Number(a.valor) || null, txt: m.sell_in ? `sobre ${$c(m.sell_in)} de sell in` : null };
    case 'devoluciones_anormales': return { monto: m.devoluciones_rmas != null ? Number(m.devoluciones_rmas) : null, txt: m.ratio_pct != null ? `${pct(m.ratio_pct)} de la bruta · base ${pct(m.base_pct)}` : null };
    case 'stock_vs_transito':      return { monto: null, txt: [m.stock != null ? `${int(m.stock)} pzs` : null, m.cobertura_dias != null ? `${Math.round(m.cobertura_dias)}d cobertura` : null, m.po ? `PO ${m.po}${m.eta ? ` · ETA ${fechaCorta(m.eta)}` : ''}` : null].filter(Boolean).join(' · ') };
    case 'cuota_en_riesgo':        return { monto: m.faltante != null ? Number(m.faltante) : null, txt: m.pct != null ? `${pct(m.pct, 0)} de cuota` : null };
    default:                       return { monto: a.valor != null && Number(a.valor) > 1000 ? Number(a.valor) : null, txt: null };
  }
}

// ── Requiere decisión · alertas críticas y altas (máx 5) con impacto y acción directa
export function DecisionPanel({ r, onNavegar, onNotificaciones, max }) {
  const { theme } = useTheme();
  const lista = r.decision.slice(0, max), total = r.decision.length;
  const abrir = (a) => ejecutarAccion(a, onNavegar);
  // Botón de acción: la del cron (alertas.accion) si trae etiqueta propia; rebate → "Generar" en Pagos del cliente.
  const accionDe = (a) => {
    if (a.tipo === 'rebate_por_generar') return { label: 'Generar', run: () => onNavegar?.(a.cliente_key || 'dicotech', PAGINAS.pagosCliente) };
    const acc = a.accion && typeof a.accion === 'object' ? accionAlerta(a) : null;
    return acc?.label ? { label: acc.label, run: () => abrir(a) } : null;
  };
  return (
    <Panel titulo="Requiere decisión" meta={total ? `${total} crítica${total === 1 ? '' : 's'} y alta${total === 1 ? '' : 's'} activas` : 'sin alertas críticas ni altas'}
      acciones={onNotificaciones && <Boton onClick={onNotificaciones}>Notificaciones</Boton>}>
      {lista.length === 0 && <div style={{ fontSize: 11.5, color: theme.textMuted, padding: '4px 0' }}>Nada urgente. {r.alertas.length ? `${r.alertas.length} avisos de menor severidad en Notificaciones.` : ''}</div>}
      {lista.map((a) => {
        const imp = impactoAlerta(a), acc = accionDe(a);
        return (
          <div key={a.id} onClick={() => abrir(a)} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto auto', gap: 10, alignItems: 'center', padding: '6px 4px', borderBottom: `1px solid ${theme.border}`, cursor: 'pointer', borderRadius: 6 }}
            onMouseEnter={(e) => { e.currentTarget.style.background = theme.surfaceHover || 'transparent'; }} onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}>
            <Pill size="xs" tone={SEV_TONE[a.severidad] || 'gray'} dot>{SEV_LABEL[a.severidad] || a.severidad}</Pill>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.titulo}</div>
              <div style={{ fontSize: 10.5, color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {[a.cliente_key ? CLIENTE_NOMBRE[a.cliente_key] || a.cliente_key : null, imp.txt || a.detalle].filter(Boolean).join(' · ')}
              </div>
            </div>
            <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: a.severidad === 'critica' ? theme.red : theme.text, whiteSpace: 'nowrap', textAlign: 'right' }}>{imp.monto != null ? $c(imp.monto) : ''}</div>
            <div onClick={(e) => e.stopPropagation()}>{acc ? <Boton primario onClick={acc.run}>{acc.label}</Boton> : <span style={{ fontSize: 11, color: theme.textMuted }}>›</span>}</div>
          </div>
        );
      })}
      {r.alertas.length > lista.length && onNotificaciones && (
        <div onClick={onNotificaciones} style={{ paddingTop: 8, fontSize: 11.5, fontWeight: 500, color: theme.accent, cursor: 'pointer' }}>
          Ver las {r.alertas.length} en Notificaciones ›
        </div>
      )}
    </Panel>
  );
}

// ── Tarjetas por cliente · % cuota del periodo, MC, sell-out último mes cerrado y alerta más severa
export function ClientesGrid({ r, onNavegar }) {
  const { theme } = useTheme();
  const periodo = r.modo === 'mes' ? r.mesL : `YTD ${r.anio}`;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 8 }}>
      {r.clientes.map((c) => {
        const col = c.pct == null ? theme.textMuted : c.pct >= 100 ? theme.green : c.pct >= 85 ? theme.text : theme.orange;
        return (
          <div key={c.key} onClick={onNavegar ? () => onNavegar(c.key, PAGINAS.homeCliente) : undefined}
            style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '12px 14px', cursor: onNavegar ? 'pointer' : 'default', minWidth: 0, fontFamily: TYPO.fontText }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, letterSpacing: '-0.01em', color: theme.text }}>{c.nombre}</span>
              {c.alerta
                ? <Pill size="xs" tone={SEV_TONE[c.alerta.severidad] || 'gray'} dot title={c.alerta.titulo}>{c.nAlertas > 1 ? `${c.nAlertas} alertas · ${SEV_LABEL[c.alerta.severidad]}` : SEV_LABEL[c.alerta.severidad]}</Pill>
                : <Pill size="xs" tone="green">sin alertas</Pill>}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 22, fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1, color: theme.text, fontVariantNumeric: 'tabular-nums' }}><MontoAuto v={c.fact} /></span>
              <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 12, fontWeight: 600, color: col, fontVariantNumeric: 'tabular-nums' }}>{c.pct != null ? `${Math.round(c.pct)}% cuota` : 'sin cuota'}</span>
            </div>
            <div style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 3, fontVariantNumeric: 'tabular-nums' }}>
              {periodo}{c.cuota ? <> · de <MontoAuto v={c.cuota} chico /></> : ''}{c.yoy != null ? ` · ${signo(c.yoy, 0)} ${r.yoyLabel}` : ''}
            </div>
            <div style={{ marginTop: 8, height: 3, background: `${theme.text}0F`, borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, c.pct ?? 0))}%`, background: col, borderRadius: 999 }} />
            </div>
            <div style={{ display: 'flex', gap: 14, marginTop: 10 }}>
              {r.sensible
                ? <Stat k="MC" v={c.mc != null ? pct(c.mc) : '—'} sub={c.dMc != null ? `${pp(c.dMc)} YoY` : null} color={c.mc == null ? theme.textMuted : c.dMc == null || c.dMc >= 0 ? theme.text : theme.orange} />
                : <Stat k={`${r.anio - 1}`} monto={c.factPrev} chico sub={c.yoy != null ? `${signo(c.yoy, 0)} ${r.yoyLabel}` : null} />}
              <Stat k={c.sellout ? `Sell Out · ${MESES[c.sellout.mes - 1]}` : 'Sell Out'} monto={c.sellout ? c.sellout.monto : null} chico sub={c.sellout?.yoy != null ? `${signo(c.sellout.yoy, 0)} YoY` : 'sin mes cerrado'} color={c.sellout?.yoy == null ? undefined : c.sellout.yoy >= 0 ? theme.green : theme.red} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Canales · Fact Neta del periodo vs cuota (cuotas_canales) y MC por canal
export function CanalesPanel({ r, onNavegar }) {
  const { theme } = useTheme();
  const periodo = r.modo === 'mes' ? `${r.mesL} ${r.anio}` : `YTD ${r.anio}`;
  const hayCuota = r.canales.some((c) => c.cuota != null);
  const cols = [
    { key: 'canal', label: 'Canal', align: 'left', render: (c) => canalLabel(c.canal) },
    { key: 'fact', label: 'Fact Neta', bold: true, render: (c) => $c(c.fact) },
    { key: 'share', label: '% total', render: (c) => (r.totalCanales ? pct((c.fact / r.totalCanales) * 100, 0) : '—') },
    ...(hayCuota ? [{ key: 'cuota', label: 'Cuota', render: (c) => (c.cuota != null ? $c(c.cuota) : '—') }] : []),
    { key: 'pct', label: hayCuota ? '% cuota' : r.yoyLabel, title: hayCuota ? 'Venta neta del canal ÷ su cuota' : undefined, render: (c) => (hayCuota
      ? <Pill tone={toneCuota(c.pct)}>{c.pct != null ? `${Math.round(c.pct)}%` : '—'}</Pill>
      : <Pill tone={toneDe(c.yoy)}>{signo(c.yoy, 0)}</Pill>) },
    ...(hayCuota ? [{ key: 'yoy', label: r.yoyLabel, render: (c) => <span style={{ color: c.yoy == null ? theme.textMuted : c.yoy >= 0 ? theme.green : theme.red }}>{signo(c.yoy, 0)}</span> }] : []),
    ...(r.sensible ? [
      { key: 'mc', label: 'MC', render: (c) => <Pill tone={c.mc == null ? 'gray' : c.margenObjetivo != null ? (c.mc >= c.margenObjetivo ? 'green' : 'orange') : c.mc >= 30 ? 'green' : c.mc >= 20 ? 'blue' : 'orange'}>{c.mc != null ? pct(c.mc) : '—'}</Pill> },
      { key: 'dMc', label: 'Δ MC', render: (c) => <span style={{ color: c.dMc == null ? theme.textMuted : c.dMc >= 0 ? theme.green : theme.red }}>{c.dMc != null ? pp(c.dMc) : '—'}</span> },
    ] : []),
  ];
  return (
    <Panel titulo={`Canales · ${periodo} vs cuota`} meta={hayCuota ? (r.modo === 'mes' ? 'cuota anual ÷ 12' : `cuota anual × ${r.mesActual}/12`) : 'sin cuotas por canal cargadas · se muestra YoY'} acciones={onNavegar && <Boton onClick={onNavegar}>Ver Sell In</Boton>}>
      <TablaCompacta columnas={cols} filas={r.canales} rowKey={(c) => c.canal} dense vacio="Sin ventas por canal en este periodo." />
    </Panel>
  );
}

// ── Próximos 7 días (pagos, arribos, marketing, eventos) + últimos cambios (auditoría, última carga ERP)
export function AgendaPanel({ r, frescuraErp, onNavegar }) {
  const { theme } = useTheme();
  const total = r.agenda.reduce((s, i) => s + (i.tipo === 'Pago' ? i.monto : 0), 0);
  return (
    <Panel titulo="Próximos 7 días y últimos cambios" meta={<>{r.agenda.length} evento{r.agenda.length === 1 ? '' : 's'}{total ? <> · <Monto v={total} /> en pagos</> : null}</>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        <div>
          {r.agenda.length === 0 && <div style={{ fontSize: 11, color: theme.textMuted, padding: '6px 0' }}>Sin pagos, arribos ni actividades en los próximos 7 días.</div>}
          {r.agenda.slice(0, 8).map((i) => (
            <div key={i.id} onClick={onNavegar && i.pagina ? () => onNavegar(i.clienteKey ?? null, i.pagina) : undefined}
              style={{ display: 'grid', gridTemplateColumns: '44px auto minmax(0,1fr) auto', gap: 8, alignItems: 'center', padding: '5px 0', borderBottom: `1px solid ${theme.border}`, fontSize: 11.5, cursor: onNavegar && i.pagina ? 'pointer' : 'default' }}>
              <span style={{ fontFamily: TYPO.fontDisplay, fontWeight: 600, color: theme.text, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{fechaCorta(i.fecha)}</span>
              <Pill size="xs" tone={i.tone}>{i.tipo}</Pill>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 500, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.titulo}</div>
                {i.sub && <div style={{ fontSize: 10, color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.sub}</div>}
              </div>
              <span style={{ fontFamily: TYPO.fontDisplay, fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{i.monto ? $c(i.monto) : ''}</span>
            </div>
          ))}
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '5px 0', borderBottom: `1px solid ${theme.border}`, fontSize: 11.5 }}>
            <span style={{ fontWeight: 500, color: theme.text }}>Última carga del ERP</span>
            <span style={{ fontSize: 10.5, color: frescuraErp?.estado === 'atrasada' ? theme.orange : theme.textMuted, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
              {frescuraErp?.ultima_carga ? `${formatFrescura(frescuraErp.ultima_carga)}${frescuraErp.periodo_max ? ` · hasta ${frescuraErp.periodo_max}` : ''}` : 'sin registro'}
            </span>
          </div>
          {r.auditoria.length === 0 && <div style={{ fontSize: 11, color: theme.textMuted, padding: '6px 0' }}>Sin cambios recientes registrados.</div>}
          {r.auditoria.map((a) => (
            <div key={a.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 8, padding: '5px 0', borderBottom: `1px solid ${theme.border}`, fontSize: 11.5 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 500, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {String(a.operacion || '').toLowerCase() === 'insert' ? 'Alta' : String(a.operacion || '').toLowerCase() === 'delete' ? 'Baja' : 'Cambio'} en {String(a.tabla || '').replace(/_/g, ' ')}
                  {a.cambios?.nombre || a.cambios?.concepto || a.cambios?.titulo ? ` · ${a.cambios.nombre || a.cambios.concepto || a.cambios.titulo}` : ''}
                </div>
                <div style={{ fontSize: 10, color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{[a.cliente_key ? CLIENTE_NOMBRE[a.cliente_key] || a.cliente_key : null, a.usuario_email].filter(Boolean).join(' · ')}</div>
              </div>
              <span style={{ fontSize: 10.5, color: theme.textMuted, whiteSpace: 'nowrap' }}>{relativo(a.creado_at)}</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

// ── "Hoy" · bandeja compacta arriba de las cifras + "Ver Agenda".
// V4 (2026-09-21): los pendientes van uno a uno, pero los avisos del sistema por SKU (inventario,
// ventas, forecast…) se AGRUPAN en una sola línea por área: Karolina veía 90 alertas de SKUs de la
// empresa aquí. El detalle sigue completo en la campana, que es su lugar.
const AREA_AVISO = { Alertas: 'del sistema', Tracking: 'de pedidos y arribos', Importador: 'de cargas de datos', Calendario: 'del calendario', Google: 'de Google' };
const PAGINA_AREA = { Alertas: 'inicio', Tracking: 'ordenesCompra', Importador: 'actualizacion', Calendario: 'visionGeneral', Google: 'agenda' };

/** Avisos del sistema agrupados por fuente: [{ fuente, n, criticos, pagina }]. Lógica pura (se prueba). */
export function agruparAvisos(avisos = []) {
  const m = new Map();
  for (const a of avisos) {
    const k = a.fuente || 'Alertas';
    if (!m.has(k)) m.set(k, { fuente: k, n: 0, criticos: 0, pagina: PAGINA_AREA[k] || 'inicio' });
    const g = m.get(k);
    g.n += 1;
    if (a.severidad === 'critica' || a.severidad === 'alta') g.criticos += 1;
  }
  return [...m.values()].sort((a, b) => b.criticos - a.criticos || b.n - a.n);
}

export function HoyPanel({ onNavegar, max = 6 }) {
  const { theme } = useTheme();
  const { bandeja: b, avisos, personasPorId, porId, hoy, cargando } = useBandejaHoy({ ligero: true });
  const hoyIso = isoDiaAgenda(hoy);
  const pendientes = useMemo(() => [...b.vencidas, ...b.hoy], [b]);
  const grupos = useMemo(() => agruparAvisos(avisos.filter((x) => x.fecha === hoyIso || x.severidad === 'critica' || x.severidad === 'alta')), [avisos, hoyIso]);
  const nAvisos = grupos.reduce((n, g) => n + g.n, 0);
  if (cargando || (!pendientes.length && !nAvisos)) return null;
  const ir = () => onNavegar?.(null, 'agenda');
  const toggle = async (item, hecha) => { try { await completarItem(item, hecha); } catch (e) { toast.error(e.message); } };
  return (
    <Panel titulo="Hoy" meta={`${b.vencidas.length ? `${b.vencidas.length} vencido${b.vencidas.length === 1 ? '' : 's'} · ` : ''}${b.hoy.length} para hoy${nAvisos ? ` · ${nAvisos} aviso${nAvisos === 1 ? '' : 's'} del sistema` : ''}`} padding="0"
      acciones={<Boton onClick={ir}>Ver Agenda</Boton>}>
      {pendientes.slice(0, max).map((it) => (
        <FilaItem key={it.id} item={it} personasPorId={personasPorId} porId={porId} hoy={hoy} onToggle={toggle} onAbrir={ir} compacta />
      ))}
      {pendientes.length > max && <div onClick={ir} style={{ padding: '6px 12px', fontSize: 11, color: theme.accent, cursor: 'pointer' }}>+{pendientes.length - max} pendientes más en la Agenda</div>}
      {grupos.map((g) => (
        <div key={g.fuente} onClick={() => onNavegar?.(null, g.pagina)} role="button"
          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderTop: `1px solid ${theme.border}`, cursor: 'pointer', fontSize: 12 }}>
          <span style={{ width: 7, height: 7, borderRadius: 999, flexShrink: 0, background: g.criticos ? theme.red : theme.orange }} />
          <span style={{ flex: 1, color: theme.text }}>{g.n} aviso{g.n === 1 ? '' : 's'} {AREA_AVISO[g.fuente] || g.fuente.toLowerCase()}{g.criticos ? ` · ${g.criticos} urgente${g.criticos === 1 ? '' : 's'}` : ''}</span>
          <span style={{ fontSize: 11, color: theme.accent }}>ver ›</span>
        </div>
      ))}
    </Panel>
  );
}

// ── Frente al año anterior (2026-10-01, Fernando: «que me pueda mover entre los meses para saber cómo nos ha ido
// frente al año anterior»). Gráfica de los 12 meses del año elegido contra el anterior (+ cuota) y tabla mes a mes;
// clic en un mes (gráfica o fila) cambia el período de toda la pestaña.
export function ComparativoAnual({ r, mesSel, onMes }) {
  const { theme } = useTheme();
  const c = r.comparativo;
  const datos = c.meses.map((m) => ({ x: m.label, fn: m.fn || null, prev: m.prev || null, cuota: m.cuota }));
  const series = [
    { key: 'fn', label: String(r.anio), tipo: 'principal' },
    { key: 'prev', label: String(r.anio - 1), tipo: 'anterior' },
    ...(c.cuotaAnual ? [{ key: 'cuota', label: 'Cuota', tipo: 'cuota' }] : []),
  ];
  const idxActivo = mesSel === 'anio' ? null : mesSel - 1;
  const meta = c.mesesConDatos
    ? `${c.mesesArriba} de ${c.mesesConDatos} meses arriba de ${r.anio - 1}${c.mejor ? ` · mejor ${c.mejor.label} ${signo(c.mejor.yoy, 0)}` : ''}${c.peor && c.peor !== c.mejor ? ` · peor ${c.peor.label} ${signo(c.peor.yoy, 0)}` : ''}`
    : `sin ventas en ${r.anio}`;
  const filas = c.meses.filter((m) => m.conDatos || m.mes <= (c.ultimoMesConDatos || 0));
  const cols = [
    { key: 'label', label: 'Mes', align: 'left', width: 64, render: (m) => <span style={{ fontWeight: m.mes === mesSel ? 700 : 500, color: m.mes === mesSel ? theme.accent : theme.text }}>{m.label}{m.enCurso ? ' ·' : ''}</span> },
    { key: 'fn', label: String(r.anio), bold: true, render: (m) => (m.fn ? $c(m.fn) : '—') },
    { key: 'prev', label: String(r.anio - 1), render: (m) => <span style={{ color: theme.textMuted }}>{m.prev ? $c(m.prev) : '—'}</span> },
    { key: 'yoy', label: 'Δ', width: 70, render: (m) => (m.yoy == null ? <span style={{ color: theme.textMuted }}>—</span> : <Pill size="xs" tone={toneDe(m.yoy)}>{signo(m.yoy, 0)}</Pill>) },
    ...(c.cuotaAnual ? [{ key: 'pct', label: '% cuota', title: 'Venta neta del mes (ya sin notas de crédito ni bonificaciones) ÷ cuota del mes', width: 72, render: (m) => (m.pct == null ? <span style={{ color: theme.textMuted }}>—</span> : <Pill size="xs" tone={toneCuota(m.pct)}>{Math.round(m.pct)}%</Pill>) }] : []),
    ...(r.sensible ? [
      { key: 'mc', label: 'MC', width: 60, render: (m) => (m.mc == null ? '—' : pct(m.mc)) },
      { key: 'dMc', label: 'Δ MC', width: 64, render: (m) => <span style={{ color: m.dMc == null ? theme.textMuted : m.dMc >= 0 ? theme.green : theme.red }}>{m.dMc != null ? pp(m.dMc) : '—'}</span> },
    ] : []),
  ];
  const tot = c.anual, totP = c.anualPrev;
  return (
    <Panel titulo={`${r.anio} frente a ${r.anio - 1}`} meta={meta}
      acciones={mesSel !== 'anio' && onMes ? <Boton size="sm" onClick={() => onMes('anio')}>Ver el año completo</Boton> : null}>
      <GraficaLineas datos={datos} series={series} formato={$c} alto={190} mesActivo={idxActivo} onClickMes={onMes ? (i) => onMes(i + 1) : undefined} />
      <div style={{ marginTop: 8 }}>
        <TablaCompacta columnas={cols} filas={filas} rowKey={(m) => m.mes} dense maxHeight={320} vacio={`Sin ventas registradas en ${r.anio}.`}
          onRowClick={onMes ? (m) => onMes(m.mes) : undefined} rowStyle={(m) => (m.mes === mesSel ? { background: `${theme.accent}14` } : null)} />
      </div>
      <FilaStats style={{ padding: '10px 2px 0', borderTop: `1px solid ${theme.border}`, marginTop: 8 }}>
        <Stat k={c.hastaMes < 12 ? `Ene–${c.meses[c.hastaMes - 1].label} ${r.anio}` : `Total ${r.anio}`} monto={tot.fact_neta} sub={c.yoyAnual != null ? <>{signo(c.yoyAnual, 0)} vs {c.hastaMes < 12 ? `ene–${c.meses[c.hastaMes - 1].label.toLowerCase()} ` : ''}{r.anio - 1} (<MontoAuto v={totP.fact_neta} chico />)</> : <>{r.anio - 1}: <MontoAuto v={totP.fact_neta} chico /></>} color={c.yoyAnual == null ? undefined : c.yoyAnual >= 0 ? theme.green : theme.red} />
        {c.cuotaAnual ? <Stat k="Cuota anual" monto={c.cuotaAnual} sub={tot.fact_neta ? <>{Math.round((tot.venta_neta / c.cuotaAnual) * 100)}% alcanzado · <MontoAuto v={tot.venta_neta} chico /> netos</> : null} /> : null}
        {r.sensible && <Stat k={`MC ${r.anio}`} v={tot.mc != null ? pct(tot.mc) : '—'} sub={tot.mc != null && totP.mc != null ? `${pp(tot.mc - totP.mc)} vs ${r.anio - 1}` : null} />}
        <Stat k="Piezas netas" v={int(tot.piezas)} sub={totP.piezas ? `${r.anio - 1}: ${int(totP.piezas)}` : null} />
      </FilaStats>
      <div style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 6 }}>Toca un mes en la gráfica o en la tabla para ver toda la pestaña en ese mes. El mes en curso (·) se compara a mismo día del año anterior.</div>
    </Panel>
  );
}

// ═══ Inicio del negocio (2026-10-02) ═══
// Fernando: «cuando quiero ver el negocio quiero ver sell in, sell out, inventario y lo que viene en camino; el
// selector que sólo muestre el mes elegido; la cuota como barra que se llena y cambia de color, con monto y %».

/** Barra de cuota: se llena conforme se alcanza y cambia de color (rojo < 60 · naranja < 85 · azul < 100 · verde). */
// El renglón de la barra mide por su cuenta (no crece de alto: si la cifra completa lo parte en dos, va abreviada).
function CajaBarra({ children, style }) {
  const ref = useRef(null);
  const cabe = useCabe(ref);
  return <div ref={ref} style={style}><CabeCtx.Provider value={cabe}>{children}</CabeCtx.Provider></div>;
}

export function BarraCuota({ valor, cuota, label = 'cuota', inverso = false, alto = 8, unidad = '' }) {
  const { theme } = useTheme();
  if (!cuota) return null;
  const p = Math.max(0, (valor / cuota) * 100);
  const color = p >= 100 ? theme.green : p >= 85 ? (inverso ? '#5AC8FA' : theme.accent) : p >= 60 ? theme.orange : theme.red;
  // Dentro del Hero (tarjeta inversa) el texto es claro en temas claros y OSCURO en temas oscuros (el hero es blanco).
  const heroClaro = theme.mode === 'dark';
  const muted = inverso ? (heroClaro ? 'rgba(29,29,31,0.66)' : 'rgba(255,255,255,0.65)') : theme.textMuted;
  const texto = inverso ? (theme.textOnInverse || '#FFF') : theme.text;
  return (
    <div style={{ minWidth: 0 }}>
      <CajaBarra style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 11, color: muted, fontVariantNumeric: 'tabular-nums' }}>
        <span title={unidad ? 'Venta neta = facturación bruta − devoluciones − notas de crédito − bonificaciones' : undefined}><b style={{ color: texto, fontWeight: 600 }}><Monto v={valor} /></b>{unidad ? ` ${unidad}` : ''} de <Monto v={cuota} /> de {label}</span>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 700, color }}>{Math.round(p)}%</span>
      </CajaBarra>
      <div style={{ marginTop: 4, height: alto, borderRadius: 999, background: inverso ? (heroClaro ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.14)') : `${theme.text}12`, overflow: 'hidden', position: 'relative' }}>
        <div style={{ height: '100%', width: `${Math.min(100, p)}%`, background: color, borderRadius: 999, transition: 'width 420ms cubic-bezier(0.32,0.72,0,1), background 220ms' }} />
        {p > 100 && <div style={{ position: 'absolute', top: 0, right: 0, height: '100%', width: 2, background: '#FFF' }} />}
      </div>
    </div>
  );
}

/** Selector de período: botón «Sep 2026 ▾» que abre un menú con los meses del año (y «Año»), más el año. */
export function SelectorPeriodo({ anio, mes, anioHoy, mesHoy, anios, onChange }) {
  const { theme } = useTheme();
  const [abierto, setAbierto] = React.useState(false);
  const [anioMenu, setAnioMenu] = React.useState(anio);
  React.useEffect(() => { setAnioMenu(anio); }, [anio, abierto]);
  const label = mes === 'anio' ? `Año ${anio}` : `${MESES[mes - 1]} ${anio}`;
  const cerrar = () => setAbierto(false);
  React.useEffect(() => { if (!abierto) return undefined; const h = (e) => { if (!e.target.closest?.('[data-selector-periodo]')) cerrar(); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, [abierto]);
  const item = (on) => ({ padding: '6px 10px', borderRadius: 8, fontFamily: TYPO.fontDisplay, fontSize: 12.5, fontWeight: on ? 700 : 500, color: on ? '#FFF' : theme.text, background: on ? theme.accent : 'transparent', cursor: 'pointer', textAlign: 'center', border: 0 });
  return (
    <div data-selector-periodo style={{ position: 'relative' }}>
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-haspopup="menu" aria-expanded={abierto}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 10px 0 12px', borderRadius: 9, border: `1px solid ${theme.border}`, background: theme.surface, color: theme.text, fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontVariantNumeric: 'tabular-nums' }}>
        {label}<span style={{ fontSize: 10, color: theme.textMuted }}>▾</span>
      </button>
      {abierto && (
        <div role="menu" style={{ position: 'absolute', right: 0, top: 36, zIndex: 40, width: 300, padding: 10, borderRadius: 12, background: theme.surface, border: `1px solid ${theme.border}`, boxShadow: '0 12px 32px rgba(0,0,0,0.18)' }}>
          <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
            {anios.map((a) => <button key={a} type="button" style={{ ...item(a === anioMenu), flex: 1 }} onClick={() => setAnioMenu(a)}>{a}</button>)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
            {MESES.map((l, i) => {
              const m = i + 1; const futuro = anioMenu === anioHoy && m > mesHoy;
              return <button key={m} type="button" disabled={futuro} style={{ ...item(anioMenu === anio && mes === m), opacity: futuro ? 0.3 : 1, cursor: futuro ? 'default' : 'pointer' }} onClick={() => { onChange(anioMenu, m); cerrar(); }}>{l}</button>;
            })}
          </div>
          <button type="button" style={{ ...item(anioMenu === anio && mes === 'anio'), width: '100%', marginTop: 6, border: `1px solid ${theme.border}` }} onClick={() => { onChange(anioMenu, 'anio'); cerrar(); }}>Año {anioMenu} completo</button>
        </div>
      )}
    </div>
  );
}

// ── Sell out del período por cuenta (consolidado) + evolución 12 m sell out vs sell in
export function SellOutPanel({ r, onNavegar }) {
  const { theme } = useTheme();
  const s = r.sellOut;
  const periodo = r.modo === 'mes' ? `${r.mesL} ${r.anio}` : (r.anio === new Date().getFullYear() ? `YTD ${r.anio}` : `${r.anio}`);
  const cols = [
    { key: 'nombre', label: 'Cuenta', align: 'left', render: (x) => <span style={{ fontWeight: 500 }}>{x.nombre}{x.propio ? <Pill size="xs" tone="blue" style={{ marginLeft: 6 }}>propio</Pill> : null}</span> },
    { key: 'cur', label: 'Sell out', bold: true, render: (x) => $c(x.cur) },
    { key: 'share', label: '% total', width: 64, render: (x) => (s.total ? pct((x.cur / s.total) * 100, 0) : '—') },
    { key: 'yoy', label: `vs ${r.anio - 1}`, width: 74, render: (x) => (x.yoy == null ? <span style={{ color: theme.textMuted }}>—</span> : <Pill size="xs" tone={toneDe(x.yoy)}>{signo(x.yoy, 0)}</Pill>) },
    { key: 'sellIn', label: 'Sell in', render: (x) => (x.sellIn ? $c(x.sellIn) : '—') },
    { key: 'soSi', label: 'SO / SI', width: 64, render: (x) => (x.soSi == null ? '—' : <span style={{ color: x.soSi >= 1 ? theme.green : x.soSi < 0.6 ? theme.orange : theme.text }}>{x.soSi.toFixed(2)}</span>) },
    { key: 'inv', label: 'Inv. cuenta', render: (x) => (x.inv != null ? $c(x.inv) : <span style={{ color: theme.textMuted }}>—</span>) },
  ];
  return (
    <Panel titulo={`Sell out · ${periodo}`} meta={<>{s.nCuentas} cuenta{s.nCuentas === 1 ? '' : 's'} con venta · <Monto v={s.total} />{s.yoy != null ? ` · ${signo(s.yoy, 0)} vs ${r.anio - 1}` : ''}{s.soSi != null ? ` · SO/SI ${s.soSi.toFixed(2)}` : ''}</>}
      acciones={onNavegar && <Boton size="sm" onClick={onNavegar}>Sell Out consolidado</Boton>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.4fr)', gap: 12, alignItems: 'start' }}>
        <div>
          <GraficaLineas datos={s.serie.map((x) => ({ x: x.label, so: x.so || null, si: x.si || null }))}
            series={[{ key: 'so', label: 'Sell out', tipo: 'principal' }, { key: 'si', label: 'Sell in', tipo: 'linea', color: theme.textMuted, dash: '4 3' }]}
            formato={$c} alto={190} mesActivo={s.serie.findIndex((x) => x.actual)} compacto />
          <FilaStats style={{ padding: '8px 2px 0' }}>
            <Stat k="Sell out" monto={s.total} sub={s.prev ? <>{r.anio - 1}: <MontoAuto v={s.prev} chico /></> : null} />
            <Stat k="Sell in a cuentas" monto={s.sellIn} sub={s.soSi != null ? `SO/SI ${s.soSi.toFixed(2)}` : null} />
            {s.invCuentas > 0 && <Stat k="Inventario en cuentas" monto={s.invValor} sub={`${s.invCuentas} cuenta${s.invCuentas === 1 ? '' : 's'} reportan`} />}
          </FilaStats>
        </div>
        <TablaCompacta columnas={cols} filas={s.cuentas} rowKey={(x) => x.cuenta} dense maxHeight={300} vacio="Sin sell out en este período." />
      </div>
    </Panel>
  );
}

// ── Mix del período por canal · marca · categoría (barras con share, Δ vs año anterior y cuota por canal)
export function MixPanel({ r, onNavegar }) {
  const { theme } = useTheme();
  const [dim, setDim] = React.useState('canal');
  const filas = r.mixes[dim] || [];
  const max = Math.max(1, ...filas.map((x) => x.cur));
  const periodo = r.modo === 'mes' ? `${r.mesL} ${r.anio}` : (r.anio === new Date().getFullYear() ? `YTD ${r.anio}` : `${r.anio}`);
  const hayCuota = dim === 'canal' && filas.some((x) => x.cuota != null);
  return (
    <Panel titulo={`Mix de sell in · ${periodo}`} meta={`${filas.length} ${dim === 'canal' ? 'canales' : dim === 'marca' ? 'marcas' : 'categorías'}${hayCuota ? ' · cuota por canal' : ''}`}
      acciones={<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Segmented size="sm" value={dim} onChange={setDim} options={[{ id: 'canal', label: 'Canal' }, { id: 'marca', label: 'Marca' }, { id: 'categoria', label: 'Categoría' }]} />{onNavegar && <Boton size="sm" onClick={onNavegar}>Sell In</Boton>}</div>}>
      <div className="caja-alta" style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 360, overflowY: 'auto' }}>
        {filas.slice(0, 14).map((x) => (
          <div key={x.key} style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 1.2fr) minmax(0, 2fr) 70px 64px 60px', gap: 10, alignItems: 'center', fontSize: 11.5 }}>
            <span style={{ fontWeight: 500, color: theme.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={x.key}>{dim === 'canal' ? canalLabel(x.key) : x.key}</span>
            <div style={{ height: 8, background: `${theme.text}10`, borderRadius: 999, overflow: 'hidden' }}><div style={{ height: '100%', width: `${(x.cur / max) * 100}%`, background: hayCuota && x.pct != null ? (x.pct >= 100 ? theme.green : x.pct >= 85 ? theme.accent : x.pct >= 60 ? theme.orange : theme.red) : theme.accent, borderRadius: 999 }} /></div>
            <span style={{ fontFamily: TYPO.fontDisplay, fontWeight: 600, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{$c(x.cur)}</span>
            <span style={{ color: theme.textMuted, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{x.share != null ? `${x.share.toFixed(0)}%` : '—'}</span>
            <span style={{ textAlign: 'right' }}>{hayCuota ? (x.pct != null ? <Pill size="xs" tone={toneCuota(x.pct)} title={`venta neta ÷ cuota ${$c(x.cuota)}`}>{Math.round(x.pct)}%</Pill> : <span style={{ color: theme.textMuted }}>—</span>) : (x.yoy != null ? <Pill size="xs" tone={toneDe(x.yoy)}>{signo(x.yoy, 0)}</Pill> : <span style={{ color: theme.textMuted }}>—</span>)}</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 8 }}>{hayCuota ? 'Barra coloreada por % de cuota del canal (venta neta ÷ cuota anual prorrateada al período). ' : ''}{r.sensible && filas.length ? `MC del período: ${filas.slice(0, 3).map((x) => `${dim === 'canal' ? canalLabel(x.key) : x.key} ${x.mc != null ? pct(x.mc) : '—'}`).join(' · ')}` : ''}</div>
    </Panel>
  );
}

// ── Inventario comercial · qué llega y cuándo · camino del producto
export function InventarioPanel({ r, onNavegar }) {
  const { theme } = useTheme();
  const inv = r.inv, ec = r.enCamino;
  const maxMes = Math.max(1, ...ec.porMes.map((m) => m.valor));
  const maxCam = Math.max(1, ...r.camino.map((m) => m.valor));
  const col = { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 };
  const tit = { fontFamily: TYPO.fontDisplay, fontSize: 12, fontWeight: 600, color: theme.text, marginBottom: 2 };
  const fila = (label, valor, sub, pctBar, color) => (
    <div key={label} style={{ fontSize: 11.5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ color: theme.text, fontWeight: 500 }}>{label}</span><span style={{ fontFamily: TYPO.fontDisplay, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{valor}</span></div>
      {pctBar != null && <div style={{ height: 5, background: `${theme.text}10`, borderRadius: 999, overflow: 'hidden', marginTop: 3 }}><div style={{ height: '100%', width: `${pctBar}%`, background: color || theme.accent, borderRadius: 999 }} /></div>}
      {sub && <div style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 2 }}>{sub}</div>}
    </div>
  );
  return (
    <Panel titulo="Inventario y en camino" meta={<><Monto v={inv.valor} /> en almacenes comerciales · <Monto v={ec.valor} /> en camino en {ec.pos} PO</>}
      acciones={onNavegar && <Boton size="sm" onClick={onNavegar}>Inventario</Boton>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        <div style={col}>
          <div style={tit}>Inventario comercial</div>
          {fila('Inv Actual', r.sensible ? $c(inv.valor) : int(inv.piezas), `${int(inv.piezas)} pz · ${int(inv.skus)} SKUs con stock`)}
          {fila('Días de inventario', inv.cobertura != null ? `${inv.cobertura} d` : '—', 'al ritmo de los 3 meses cerrados', inv.cobertura != null ? Math.min(100, (inv.cobertura / 180) * 100) : null, inv.cobertura > 120 ? theme.orange : inv.cobertura < 30 ? theme.red : theme.green)}
          {inv.skusAgotados != null && fila('Agotados con demanda', int(inv.skusAgotados), 'SKUs sin stock que sí vendieron en 90 d', null)}
          {inv.invTotal != null && r.sensible && fila('Inv Total', $c(inv.invTotal), inv.diasInvTotal != null ? `${inv.diasInvTotal} d contando todos los almacenes` : null)}
        </div>
        <div style={col}>
          <div style={tit}>Qué llega y cuándo</div>
          {ec.porMes.length === 0 && <div style={{ fontSize: 11.5, color: theme.textMuted }}>Sin embarques en camino.</div>}
          {ec.porMes.slice(0, 6).map((m) => fila(m.label, $c(m.valor), `${int(m.piezas)} pz · ${m.pos} PO`, (m.valor / maxMes) * 100, m.key === 'sin ETA' ? theme.textMuted : theme.accent))}
          {ec.atrasados.pos > 0 && <div style={{ fontSize: 11, color: theme.red, marginTop: 2 }}>{ec.atrasados.pos} PO con ETA vencida · {$c(ec.atrasados.valor)}</div>}
          {ec.proximos[0] && <div style={{ fontSize: 10.5, color: theme.textMuted }}>Próximo: PO {ec.proximos[0].po} · {fechaCorta(ec.proximos[0].eta)} · {int(ec.proximos[0].piezas)} pz · {ec.proximos[0].skus} SKUs</div>}
        </div>
        <div style={col}>
          <div style={tit}>Camino del producto</div>
          {r.camino.length === 0 && <div style={{ fontSize: 11.5, color: theme.textMuted }}>Sin datos del Master Embarques.</div>}
          {r.camino.map((m) => fila(m.label, $c(m.valor), `${int(m.piezas)} pz · ${m.pos} PO`, (m.valor / maxCam) * 100, m.key === 'transito' ? theme.green : theme.accent))}
        </div>
      </div>
    </Panel>
  );
}

// ═══ Inicio por objetivos (3.93.0 · 2026-10-08) ═══
// Fernando: «me gusta la propuesta B, pero quiero dejar claro el objetivo de la pestaña por prioridad: 1. cómo vamos en
// este mes, 2. cómo vamos en el año, 3. información de toma de decisiones y el resumen del negocio».

/** Cabecera de sección numerada: deja claro a qué pregunta responde cada bloque. */
export function SeccionTitulo({ n, titulo, sub }) {
  const { theme } = useTheme();
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '8px 2px 0' }}>
      <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 11, fontWeight: 700, color: theme.accent, letterSpacing: '0.06em' }}>{n}</span>
      <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em', color: theme.text }}>{titulo}</span>
      {sub && <span style={{ fontSize: 11.5, color: theme.textMuted }}>{sub}</span>}
    </div>
  );
}

/** Tarjeta que cuenta un tema por sí sola: cifra, dato chico, frase y su trazo de 12 meses. */
// `monto` (pesos) en vez de `big`: completo y sin centavos si cabe (kit/Monto.jsx). El dato chico va debajo de la cifra
// y el trazo se encoge (110 → 48 px) para dejarle lugar al número completo en tarjetas angostas (Duo abierto).
export function TarjetaNarrativa(props) {
  const { eyebrow, badge, big, monto, small, frase, serie = [], color, formato = $c, onClick, medida } = props;
  const { theme } = useTheme();
  const raiz = useRef(null);
  const cabe = useCabe(raiz, { alto: false });
  const datos = (serie || []).filter((p) => p && p.v != null).map((p) => ({ x: p.x, v: p.v }));
  return (
    <div ref={raiz} role={onClick ? 'button' : undefined} onClick={onClick} title={medida}
      style={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '12px 14px', minWidth: 0, cursor: onClick ? 'pointer' : 'default', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.08em', color: theme.textMuted, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{eyebrow}</span>
        {badge && <Pill tone={badge.tone || 'gray'} size="xs">{badge.l}</Pill>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ minWidth: 0, flex: '0 1 auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 24, fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1, color: theme.text, fontVariantNumeric: 'tabular-nums' }}>{'monto' in props ? <CabeCtx.Provider value={cabe}><Monto v={monto} /></CabeCtx.Provider> : big}</span>
          {small && <span style={{ fontSize: 12, color: theme.textMuted, lineHeight: 1.2 }}><CabeCtx.Provider value={cabe}>{small}</CabeCtx.Provider></span>}
        </div>
        {datos.length > 1 && (
          <div style={{ flex: '1 1 48px', minWidth: 48, maxWidth: 110 }}>
            <GraficaLineas mini alto={28} datos={datos} series={[{ key: 'v', tipo: 'principal', color }]} formato={formato} />
          </div>
        )}
      </div>
      <div style={{ fontSize: 12, lineHeight: 1.4, color: theme.text }}>{frase}</div>
    </div>
  );
}
