// Tabla principal del S&OP · TablaCompacta del kit (orden por columnas, totales, drill con renderExpandido —
// un SKU abierto a la vez). La celda "Sugerido" conserva la píldora azul (agregar) / verde (en export) con sus notas
// (⭐ crítico · ↓ tendencia · ⚡ concentración). Extraída de ForecastClientesTab.jsx (V3).
import React from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { EASE, DUR } from '../../../lib/motion';
import { TablaCompacta, Pill } from '../../../components/kit';
import { fmtInt, fmtDias, tonoCobertura, MONO } from '../inventario/constantes';
import DrillSku from './DrillSku';

const MES_CORTO = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
export const fmtEtaCorta = (iso) => {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m) return null;
  return `${d} ${MES_CORTO[m - 1]} ${String(y).slice(2)}`;
};

function SugNota({ kind, tip }) {
  const map = {
    crit: { tone: 'yellow', ch: '⭐' },
    tend: { tone: 'red', ch: '↓' },
    conc: { tone: 'blue', ch: '⚡' },
  };
  const s = map[kind] || map.crit;
  return <Pill tone={s.tone} size="xs" title={tip} style={{ width: 16, height: 16, padding: 0, justifyContent: 'center', cursor: 'help', userSelect: 'none' }}>{s.ch}</Pill>;
}

// Píldora azul (agregar) / verde (editar) + sub-línea explicativa + notas a la izquierda (misma altura en todas las filas).
export function SugeridoCompraCell({ r, enExport, cantidadEnExport, onAgregarSolicitud, puedeEditar }) {
  const { theme } = useTheme();
  const sug = Number(r.sugerido || 0);
  const cnt = Number(r.contenedoresSugeridos || 0);
  const crecPct = Math.round(Number(r.crecimientoPct || 0) * 100);
  const seg = Number(r.mesesSeguridad || 0);
  const conc = r.concentracionAlta || null;
  const tendNeg = !!r.tendenciaNegativa;
  const critico = !!r.esCritico;
  const cap = !!r.crecimientoCap;
  if (sug <= 0 && !enExport) return null;

  const btnBg = enExport ? (theme.green || '#34C759') : (theme.accent || '#007AFF');
  const btnLabel = enExport
    ? `✓ ${fmtInt(cantidadEnExport)} pz`
    : cnt > 0 ? `＋ ${cnt} cnt · ${fmtInt(sug)} pz` : `＋ ${fmtInt(sug)} pz`;
  let sub = 'en Mi Export';
  if (!enExport) {
    const parts = [];
    if (crecPct > 0) parts.push(`+${crecPct}%${cap ? ' cap' : ''}`);
    parts.push(`3m${seg > 0 ? ` + ${seg}m seg` : ''}`);
    sub = parts.join(' · ');
    // Proyectos y propuestas: cuando lo que falta para ellos manda sobre el sugerido del motor, se dice.
    if (r.faltaProyecto && r.sugeridoMotor != null) sub = `proyecto · para ${r.faltaProyecto.mesLabel}`;
    else if (r.faltaProyecto) sub = `${sub} · proyecto ${fmtInt(r.faltaProyecto.falta)}`;
  }
  const tieneNotas = critico || tendNeg || conc;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
      {tieneNotas && (
        <div style={{ display: 'inline-flex', gap: 3, alignItems: 'center' }}>
          {critico && <SugNota kind="crit" tip="SKU crítico · no puede faltar" />}
          {tendNeg && <SugNota kind="tend" tip={`Consumo bajando · últ 3m ${fmtInt(Math.round(r.ritmo3m))} pz/m vs 3m ant ${fmtInt(Math.round(r.ritmo3mAnt))} pz/m`} />}
          {conc && <SugNota kind="conc" tip={`Concentración alta: ${conc.cliente} = ${conc.pct}% del consumo con tendencia +${conc.tendPct}% vs 3m ant`} />}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
        <button type="button"
          onClick={(e) => { e.stopPropagation(); onAgregarSolicitud?.(r); }}
          title={enExport ? `En Mi Export con ${fmtInt(cantidadEnExport)} pz — click para editar` : `Sugerido: ${fmtInt(sug)} pz (${cnt} cnt) — click para agregar`}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 11px', borderRadius: 999,
            background: btnBg, color: '#FFF', border: 0, fontFamily: TYPO.fontDisplay, fontSize: 11.5, fontWeight: 600,
            letterSpacing: '-0.01em', cursor: puedeEditar ? 'pointer' : 'default', whiteSpace: 'nowrap', lineHeight: 1.2,
            opacity: puedeEditar ? 1 : 0.7, transition: `transform ${DUR.tap}ms ${EASE}`,
          }}
          onMouseDown={(e) => { e.currentTarget.style.transform = 'scale(0.96)'; }}
          onMouseUp={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}>
          {btnLabel}
        </button>
        <div style={{ fontFamily: TYPO.fontText, fontSize: 9.5, color: theme.textMuted, fontWeight: 500, lineHeight: 1.1, paddingRight: 4 }}>{sub}</div>
      </div>
    </div>
  );
}

export default function TablaForecast({
  rows, expandedSku, setExpandedSku, sortCol, sortDir, onSort,
  onAgregarSolicitud, skusEnBorrador, lineasBorrador, puedeEditar, sensible, facturacion, facturacionMes, metaBySku, maxHeight = '72vh', vacio, onPo,
  meses = [], tc = null,
}) {
  const { theme } = useTheme();
  const dash = <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>;
  const lineaDe = (sku) => (skusEnBorrador.has(sku) ? lineasBorrador.find((l) => l.sku === sku) : null);

  const maxArr = Math.max(1, ...rows.map((r) => Math.max(0, ...meses.map((_, k) => r[`arr${k}`] || 0))));
  const columnas = [
    { key: 'sku', label: 'SKU', align: 'left', width: 96, sort: true, mono: true, render: (r) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
        <span style={{ color: expandedSku === r.sku ? theme.accent : (theme.textSubtle || theme.textMuted), fontSize: 9 }}>{expandedSku === r.sku ? '▾' : '▸'}</span>
        <span style={{ fontFamily: MONO, fontSize: 11, color: theme.accent, fontWeight: 600 }}>{r.sku}</span>
      </span>
    ) },
    { key: 'descripcion', label: 'Descripción', align: 'left', maxWidth: 300, render: (r) => <span title={`${r.descripcion || ''}${r.roadmapEstado ? ` · roadmap ${r.roadmapEstado}` : ''}`} style={{ fontFamily: TYPO.fontText, fontSize: 12, color: theme.text }}>{r.descripcion || '—'}</span> },
    { key: 'inv', label: 'Inventario', width: 74, sort: true, render: (r) => <span style={Number(r.inv) <= 0 && Number(r.demandaMesErp) > 0 ? { color: theme.red, fontWeight: 600 } : undefined}>{fmtInt(r.inv)}</span>, renderTotal: (v) => fmtInt(v) },
    { key: 'coberturaDiasErp', label: 'Días', align: 'center', width: 66, sort: true, title: 'Inventario entre la venta diaria de 3 meses cerrados', render: (r) => (
      r.coberturaDiasErp == null || !isFinite(r.coberturaDiasErp)
        ? <Pill tone={Number(r.inv) > 0 ? 'gray' : 'red'} size="xs">{Number(r.inv) > 0 ? 'sin venta' : 'agotado'}</Pill>
        : <Pill tone={tonoCobertura(r.coberturaDiasErp, Number(r.inv) > 0)} size="xs">{fmtDias(r.coberturaDiasErp)}</Pill>
    ) },
    { key: 'demandaMesErp', label: 'Venta/mes', width: 76, sort: true, desde: 760, title: 'Piezas por mes · promedio de 3 meses (todos los clientes)', render: (r) => fmtInt(r.demandaMesErp), renderTotal: (v) => fmtInt(v) },
    // Tránsito = lo que ya está en el Master Embarques. Si no hay y sí una PO colocada al proveedor (compras_oc), se
    // pinta «PO n»: no cambia el sugerido, sólo evita volver a pedir algo que ya está pedido.
    { key: 'traCant', label: 'Tránsito', width: 76, sort: true, render: (r) => (
      r.traCant > 0 ? <span style={{ color: theme.accent, fontWeight: 600 }}>{fmtInt(r.traCant)}</span>
        : r.poPendiente?.sinTransito
          ? <Pill tone="purple" size="xs" title={`PO colocada y pendiente, aún sin embarcar: ${r.poPendiente.pos.map((p) => `${p.po || 's/n'} · ${fmtInt(p.piezas)} pz`).join(' · ')}`}>PO {fmtInt(r.poPendiente.piezas)}</Pill>
          : dash
    ), renderTotal: (v) => fmtInt(v) },
    // Arribos por mes (ETA a CEDIS) de los siguientes seis meses; lo vencido cuenta en el mes en curso.
    ...meses.map((m, k) => ({
      key: `arr${k}`, label: m.label, width: 62, sort: true, desde: 900, title: `Piezas que llegan en ${m.largo || m.label}`,
      render: (r) => (r[`arr${k}`] > 0
        ? <span style={{ display: 'inline-block', minWidth: 46, borderRadius: 8, padding: '0 6px', fontWeight: 600, background: `rgba(10,132,255,${(0.14 + 0.46 * Math.min(1, r[`arr${k}`] / (maxArr || 1))).toFixed(2)})` }}>{fmtInt(r[`arr${k}`])}</span>
        : dash),
      renderTotal: (v) => (v > 0 ? fmtInt(v) : '—'),
    })),
    { key: 'sugerido', label: 'Sugerido', width: 140, sort: true, render: (r) => {
      const l = lineaDe(r.sku);
      return <SugeridoCompraCell r={r} enExport={!!l} cantidadEnExport={l?.cantidad || 0} onAgregarSolicitud={onAgregarSolicitud} puedeEditar={puedeEditar} />;
    }, renderTotal: (v) => (v > 0 ? `${fmtInt(v)} pz` : '') },
  ];

  const totales = {
    sku: 'Total', descripcion: `${rows.length} SKUs`,
    inv: rows.reduce((s, r) => s + (Number(r.inv) || 0), 0),
    traCant: rows.reduce((s, r) => s + (Number(r.traCant) || 0), 0),
    demandaMesErp: rows.reduce((s, r) => s + (Number(r.demandaMesErp) || 0), 0),
    sugerido: rows.reduce((s, r) => s + (Number(r.sugerido) > 0 ? Number(r.sugerido) : 0), 0),
    ...Object.fromEntries(meses.map((_, k) => [`arr${k}`, rows.reduce((s, r) => s + (r[`arr${k}`] || 0), 0)])),
  };

  return (
    <TablaCompacta
      columnas={columnas}
      filas={rows}
      rowKey={(r) => r.sku}
      dense
      maxHeight={maxHeight}
      orden={sortCol ? { col: sortCol, dir: sortDir } : null}
      onSort={onSort}
      totales={totales}
      vacio={vacio || 'Sin resultados con los filtros actuales'}
      onRowClick={(r) => setExpandedSku(expandedSku === r.sku ? null : r.sku)}
      expandidoKey={expandedSku}
      renderExpandido={(r) => {
        const l = lineaDe(r.sku);
        return (
          <DrillSku r={r} onPo={onPo} enExport={!!l} cantidadEnExport={l?.cantidad || 0} onAgregarSolicitud={onAgregarSolicitud}
            puedeEditar={puedeEditar} sensible={sensible} facturacion={facturacion} facturacionMes={facturacionMes} metaBySku={metaBySku} tc={tc} />
        );
      }}
    />
  );
}
