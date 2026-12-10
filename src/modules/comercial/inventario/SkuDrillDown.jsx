// Drill por SKU · 4 KpiCard + desglose transpuesto (métricas × almacén, sólo los almacenes
// con piezas: 7 + "Otros" + "No com.", máximo 10 columnas) + POs en tránsito
// + precios vigentes por lista + "Quién lo compra" (sell in 6 meses, carga sólo al abrir)
// + botón "Compartir disponibilidad". Se monta dentro de TablaCompacta (renderExpandido).
// `sensible=false` oculta valor a costo, costo promedio y $ de tránsito.
import React, { useMemo } from 'react';
import { Share2 } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Pill, TablaCompacta, Boton, Cargando } from '../../../components/kit';
import { MontoAuto } from '../../../components/kit/Monto';
import { precio as fmtPrecio } from '../../../lib/whatsapp';
import { usePreciosLista, useQuienLoCompra } from './compartir';
import {
  ALM_COMERCIALES, CEDIS_DE_ALMACEN, NOMBRES_ALMACEN, shortAlmacen,
  fmtCompact, fmtInt, fmtDias, fmtFechaCorta, diasHasta, tonoCobertura, etiquetaCobertura,
} from './constantes';

const TONO_ESTATUS = {
  'TRANSITO MARITIMO': 'blue', 'PROXIMO A ZARPAR': 'purple', 'EN RESGUARDO': 'green',
  'EN ESPERA DE CONSOLIDAR': 'orange', 'EN PRODUCCION': 'gray', 'Pendiente modular': 'gray',
};

export default function SkuDrillDown({ row, sensible = true, onCompartir }) {
  const { theme } = useTheme();
  const { porSku, listas, cargando: cargandoPrecios } = usePreciosLista([row.sku]);
  const { datos: compra, cargando: cargandoCompra } = useQuienLoCompra(row.sku);
  const precios = porSku.get(row.sku) || {};
  const green = theme.green, orange = theme.orange;
  const totalRes = row.totalRes, totalDisp = row.totalDisp;
  const pctRes = row.totalPz > 0 ? (totalRes / row.totalPz) * 100 : 0;
  const tieneStock = row.totalPz > 0;

  // Columnas: SÓLO los almacenes donde este SKU tiene piezas, los 7 mayores; el resto se
  // funde en "Otros" y los no comerciales en "No com.". Regla de ancho: nunca más de 10
  // columnas (métrica + 9), para que el drill quepa en el ancho de la tabla.
  const agg = (lista) => lista.reduce((s, a) => { const d = row.byAlm[a]; if (!d) return s; return { pz: s.pz + d.pz, disp: s.disp + d.disp, res: s.res + d.res, valor: s.valor + d.valor }; }, { pz: 0, disp: 0, res: 0, valor: 0 });
  const conStock = useMemo(() => Object.keys(row.byAlm).map(Number).filter((a) => (row.byAlm[a]?.pz || 0) > 0), [row]);
  const comerciales = useMemo(() => conStock.filter((a) => ALM_COMERCIALES.has(a)).sort((a, b) => (row.byAlm[b]?.pz || 0) - (row.byAlm[a]?.pz || 0)), [conStock, row]);
  const noComerciales = useMemo(() => conStock.filter((a) => !ALM_COMERCIALES.has(a)), [conStock]);
  const principales = comerciales.slice(0, 7);
  const otros = comerciales.slice(7);
  const nAlm = conStock.length;

  const cols = [
    ...principales.map((a) => ({ id: `a${a}`, label: shortAlmacen(a), sub: CEDIS_DE_ALMACEN[a] || '—', title: NOMBRES_ALMACEN[a], d: row.byAlm[a] })),
    ...(otros.length ? [{ id: 'otros', label: 'OTROS', sub: `${otros.length} alm.`, title: otros.map((a) => NOMBRES_ALMACEN[a] || `Almacén ${a}`).join(' · '), d: agg(otros) }] : []),
    ...(noComerciales.length ? [{ id: 'nocom', label: 'NO COM.', sub: `${noComerciales.length} alm.`, title: noComerciales.map((a) => `${a} · ${NOMBRES_ALMACEN[a] || ''}`).join(' · '), d: agg(noComerciales) }] : []),
  ];

  const dash = <span style={{ color: theme.textSubtle || theme.textMuted }}>—</span>;
  const val = (n, color, bold = true) => <span style={{ color: color || theme.text, fontWeight: bold ? 600 : 500 }}>{n}</span>;
  const metricas = [
    { k: 'total', metrica: 'Inventario', sub: 'piezas', cell: (d) => (d?.pz > 0 ? val(fmtInt(d.pz)) : dash) },
    // El apartado sólo aparece si existe: un SKU sin nada comprometido no gana una fila vacía.
    ...(totalRes > 0 ? [{ k: 'res', metrica: 'Apartado', sub: 'comprometido, no vendible', cell: (d) => (!d || d.pz === 0 ? dash : d.res > 0 ? val(fmtInt(d.res), orange, false) : <span style={{ color: theme.textMuted }}>—</span>) }] : []),
    { k: 'disp', metrica: 'Disponible', sub: 'listo para venta', cell: (d) => (d?.pz > 0 ? val(fmtInt(d.disp), green, false) : dash) },
    ...(sensible ? [{ k: 'valor', metrica: 'Valor', sub: 'a costo', cell: (d) => (d?.pz > 0 ? val(fmtCompact(d.valor)) : dash) }] : []),
    {
      k: 'comp', metrica: 'Composición', sub: 'apartado / disp', cell: (d) => {
        if (!d || d.pz === 0) return dash;
        const pctR = (d.res / d.pz) * 100, pctD = (d.disp / d.pz) * 100;
        return (
          <div style={{ display: 'flex', height: 5, borderRadius: 999, overflow: 'hidden', background: theme.divider || theme.border, marginLeft: 'auto', minWidth: 54, maxWidth: 90 }}>
            <span style={{ width: `${pctR}%`, background: orange }} />
            <span style={{ width: `${pctD}%`, background: green }} />
          </div>
        );
      },
    },
    { k: 'pct', metrica: '% del SKU', sub: 'participación', cell: (d) => (!d || d.pz === 0 || row.totalPz === 0 ? dash : <span style={{ color: theme.textMuted }}>{((d.pz / row.totalPz) * 100).toFixed(1)}%</span>) },
  ];
  const columnas = [
    { key: 'metrica', label: 'Almacén', align: 'left', width: 96, render: (r) => <span title={r.sub} style={{ fontFamily: TYPO.fontDisplay, fontWeight: 500, color: theme.text }}>{r.metrica}</span> },
    ...cols.map((c) => ({
      key: c.id,
      label: <span title={c.title}><span style={{ color: theme.text }}>{c.label}</span><span style={{ display: 'block', fontSize: 8.5, fontWeight: 500, letterSpacing: 0, textTransform: 'none', color: theme.textMuted }}>{c.sub}</span></span>,
      render: (r) => r.cells[c.id],
    })),
  ];
  const filas = metricas.map((m) => ({ id: m.k, metrica: m.metrica, sub: m.sub, cells: Object.fromEntries(cols.map((c) => [c.id, m.cell(c.d)])) }));

  // Tránsito
  const pos = row.transito?.pos || [];
  const cob = row.coberturaDias;
  const colsPo = [
    { key: 'po', label: 'PO', align: 'left', mono: true, bold: true },
    { key: 'estatus', label: 'Estatus', align: 'left', render: (p) => <Pill tone={TONO_ESTATUS[p.estatus] || 'gray'} size="xs">{p.estatus || '—'}</Pill> },
    { key: 'cantidad', label: 'Pendiente', render: (p) => fmtInt(p.cantidad), sum: true, renderTotal: (v) => fmtInt(v) },
    { key: 'etd', label: 'ETD', desde: 460, render: (p) => fmtFechaCorta(p.etd) },
    {
      key: 'eta', label: 'ETA CEDIS', render: (p) => {
        const d = diasHasta(p.eta);
        const tarde = d != null && cob != null && isFinite(cob) && tieneStock && cob < d;
        const tone = d == null ? 'gray' : d < 0 ? 'orange' : tarde || !tieneStock ? 'red' : 'green';
        return (<span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>{fmtFechaCorta(p.eta)}<Pill tone={tone} size="xs">{d == null ? 'sin fecha' : d < 0 ? `${Math.abs(d)} d atrás` : `en ${d} d`}</Pill></span>);
      },
    },
    { key: 'cedis', label: 'CEDIS', align: 'left', desde: 520, render: (p) => p.cedis || '—' },
    { key: 'contenedor', label: 'Contenedor', align: 'left', mono: true, desde: 620, render: (p) => p.contenedor || '—' },
  ];

  const tono = tonoCobertura(cob, tieneStock);
  const colorTono = { red: theme.red, orange: theme.orange, green: theme.green, gray: theme.textMuted }[tono];

  // Quién lo compra · columnas
  const colsCompra = [
    { key: 'cliente', label: 'Cliente', align: 'left', maxWidth: 220, render: (c) => <span title={c.cliente} style={{ fontFamily: TYPO.fontDisplay, fontWeight: c.otros ? 400 : 500, color: c.otros ? theme.textMuted : theme.text }}>{c.cliente}</span> },
    { key: 'canal', label: 'Canal', align: 'left', render: (c) => (c.canal ? <Pill tone="gray" size="xs">{c.canal}</Pill> : dash) },
    { key: 'piezas', label: 'Piezas', width: 70, render: (c) => fmtInt(c.piezas), renderTotal: (v) => fmtInt(v) },
    { key: 'monto', label: 'Facturado', width: 84, render: (c) => fmtCompact(c.monto), renderTotal: (v) => fmtCompact(v) },
    { key: 'share', label: '% pz', width: 60, render: (c) => (compra?.totalPz > 0 ? <span style={{ color: theme.textMuted }}>{((c.piezas / compra.totalPz) * 100).toFixed(0)}%</span> : dash) },
    { key: 'meses', label: 'Meses', width: 56, render: (c) => (c.otros ? dash : `${c.meses}/6`) },
  ];

  // Estilo v5 (5.0.32): sin líneas, cuadros de relleno suave y todo en dos renglones (cifras · almacenes | tránsito y
  // precios · quién lo compra). Misma información que antes.
  const RELLENO = 'rgba(120,120,128,0.12)';
  const caja = { background: RELLENO, borderRadius: 16, padding: '9px 12px', minWidth: 0 };
  const eti = { fontSize: 11.5, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const cifra = { fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 19, fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };
  const nota = { fontSize: 11, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const titulo = (t, m) => (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6, minWidth: 0 }}>
      <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 12.5, fontWeight: 600, color: theme.text, whiteSpace: 'nowrap' }}>{t}</span>
      <span style={{ fontSize: 11, color: theme.textMuted, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m}</span>
    </div>
  );
  const cifras = [
    { k: 'Inventario', v: `${fmtInt(row.totalPz)} pz`, s: <>{sensible ? <><MontoAuto v={row.valor} chico /> · </> : null}{nAlm} almacén{nAlm === 1 ? '' : 'es'}</> },
    { k: 'Disponible', v: `${fmtInt(totalDisp)} pz`, c: green, s: `${(100 - pctRes).toFixed(0)}% del inventario` },
    { k: 'Apartado', v: `${fmtInt(totalRes)} pz`, c: totalRes > 0 ? orange : undefined, s: totalRes > 0 ? `${pctRes.toFixed(0)}% · en órdenes en curso` : 'nada apartado' },
    { k: 'Tránsito', v: row.transitoPz > 0 ? `${fmtInt(row.transitoPz)} pz` : '—', c: row.transitoPz > 0 ? theme.accent : undefined, s: row.transitoEta ? `llega ${fmtFechaCorta(row.transitoEta)} · ${pos.length} PO${pos.length > 1 ? 's' : ''}` : 'sin embarques' },
    { k: 'Días', v: cob == null || !isFinite(cob) ? (tieneStock ? '∞' : '0 d') : `${fmtInt(cob)} d`, c: colorTono, s: `${etiquetaCobertura(cob, tieneStock)} · ${row.demandaMes > 0 ? `${fmtInt(row.demandaMes)} pz/mes` : 'sin venta 3 m'}` },
    { k: 'Lead time', v: row.leadTime ? fmtDias(row.leadTime.dias) : '—', s: 'emisión a CEDIS' },
  ];

  return (
    <div className="inv5-drill" style={{ padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 10, fontFamily: TYPO.fontText }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minWidth: 0 }}>
        <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 600, color: theme.text }}>{row.sku}</span>
          <span title={row.descripcion || ''} style={{ fontSize: 11.5, color: theme.textMuted, marginLeft: 8 }}>{row.descripcion || '—'}{row.marca ? ` · ${row.marca}` : ''}{row.familia ? ` · ${row.familia}` : ''}</span>
        </div>
        {onCompartir && <Boton icon={Share2} onClick={() => onCompartir(row.sku)} primario style={{ flexShrink: 0 }}>Compartir</Boton>}
      </div>

      <div className="inv5-drill-cifras" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8 }}>
        {cifras.map((x) => (
          <div key={x.k} style={caja}>
            <div style={eti}>{x.k}</div>
            <div style={{ ...cifra, color: x.c || theme.text }}>{x.v}</div>
            <div style={nota}>{x.s}</div>
          </div>
        ))}
      </div>

      <div className="inv5-drill-dos" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.7fr) minmax(0, 1fr)', gap: 8, alignItems: 'start' }}>
        <div style={caja}>
          {titulo('Por almacén', `${nAlm} con piezas`)}
          <TablaCompacta columnas={columnas} filas={filas} rowKey={(r) => r.id} dense />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <div style={caja}>
            {titulo('Tránsito', pos.length ? <>{fmtInt(row.transitoPz)} pz{sensible ? <> · <MontoAuto v={row.transitoValor} chico /></> : null}{row.transito?.supplier ? ` · ${row.transito.supplier}` : ''}</> : 'sin embarques pendientes')}
            {pos.length > 0 && <TablaCompacta columnas={colsPo} filas={pos} rowKey={(p, i) => `${p.po}-${i}`} dense />}
          </div>
          <div style={caja}>
            {titulo('Precios de lista', 'sin IVA')}
            {cargandoPrecios ? <span style={nota}>cargando…</span> : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '2px 14px' }}>
                {listas.length === 0 && <span style={nota}>Sin precio de lista para este SKU.</span>}
                {listas.map((l) => { const pr = precios[l]; return pr ? (
                  <div key={l} title={`${l} · ${pr.mes}/${pr.anio}${pr.moneda ? ` · ${pr.moneda}` : ''}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, minWidth: 0 }}>
                    <span style={{ color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l}</span>
                    <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{fmtPrecio(pr.precio)}</span>
                  </div>
                ) : null; })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={caja}>
        {titulo('Quién lo compra', cargandoCompra ? 'cargando…' : compra && compra.nClientes > 0
          ? `Sell in 6 meses · ${fmtInt(compra.nClientes)} cliente${compra.nClientes === 1 ? '' : 's'} · ${fmtInt(compra.totalPz)} pz${compra.porCanal.length ? ` · ${compra.porCanal.slice(0, 3).map((c) => `${c.canal} ${compra.totalPz > 0 ? Math.round((c.piezas / compra.totalPz) * 100) : 0}%`).join(' · ')}` : ''}`
          : 'sin sell in en los últimos 6 meses')}
        {cargandoCompra && <Cargando pantalla="inventarioDrill" minHeight={60} />}
        {!cargandoCompra && compra && compra.filas.length > 0 && <TablaCompacta columnas={colsCompra} filas={compra.filas} rowKey={(c) => c.cliente} dense totales={{ piezas: compra.totalPz, monto: compra.totalMonto }} />}
      </div>
    </div>
  );
}
