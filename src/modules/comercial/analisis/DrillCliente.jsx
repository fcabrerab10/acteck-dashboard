// Drill-down por cliente (fila expandida de la tabla de Análisis por Cliente).
// Bloque "Sell out" arriba (sólo si el cliente tiene fuente de sell out) ·
// 4 KPIs (la tendencia 12 m vive ahora en SiSoAnio, 3.96.0) · top 10 SKUs del
// periodo con HeatCell SKU × últimos 6 meses · composición por categoría (roadmap_sku) ·
// alertas activas si el cliente es propio. Detalle SKU: mv_analisis_cliente_sku_mes por código ERP.
import React, { useMemo } from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { useRoadmap } from '../../../lib/queries';
import { SEV_LABEL } from '../../../lib/alertas';
import { ArrowUpRight } from 'lucide-react';
import { Cargando, KpiCard, HeatCell, Pill, Panel, GraficaLineas, Boton } from '../../../components/kit';
import { useDetalleCliente } from './useAnalisisData';
import ResumenSellOut from '../sellout/ResumenSellOut';
import { CUENTA_POR_ERP } from '../sellout/datos';
import { MESES, N, idxMes, enPeriodo, serie12, pctDe, mcDe, margenDe } from './calc';
import { money, moneyFull, int, pct, signo } from './formato';
import { useApoyoCliente } from '../sellin/datos';
import { useMensual } from '../sellout/datos';
import { semanasInventario } from '../sellout/calculo';
import Monto, { CajaMonto } from '../../../components/kit/Monto';
import { agruparApoyo, totalesApoyo, factBruta, pctSobre } from '../sellin/apoyo';

const SEV_TONE = { critica: 'red', alta: 'orange', media: 'yellow', info: 'gray' };

// vista 'preview' (fila expandida de la tabla, 2026-10-01): sell out resumido, KPIs, tendencia, categorías y top 5
// SKUs + botón «Ver página completa»; vista 'completa' (pestaña Resumen de PaginaCliente): todo, con top 10, apoyo y alertas.
export default function DrillCliente({ cliente, anio, mesMax, modo, verSensible, alertas = [], vista = 'preview', onAbrir }) {
  const completa = vista === 'completa';
  const { theme } = useTheme();
  const accent = theme.accent || '#007AFF', green = theme.green || '#34C759';
  const { data: detalle, isLoading } = useDetalleCliente(cliente.cliente, anio, completa);
  const { data: mensualSO = [] } = useMensual(anio);
  const { data: roadmap } = useRoadmap();

  const serie = useMemo(() => serie12(cliente.mensual, anio, mesMax), [cliente, anio, mesMax]);
  const kpis = useMemo(() => {
    const con = serie.filter((s) => s.fact_neta > 0);
    const mejor = con.reduce((b, s) => (!b || s.fact_neta > b.fact_neta ? s : b), null);
    const prom = con.length ? con.reduce((a, s) => a + s.fact_neta, 0) / con.length : null;
    return { mejor, prom, mesesConCompra: con.length };
  }, [serie]);

  const rd = useMemo(() => { const m = new Map(); (roadmap || []).forEach((r) => m.set(r.sku, r)); return m; }, [roadmap]);

  const { topSkus, categorias, meses6, totalPeriodo } = useMemo(() => {
    const rows = detalle || [];
    const fin = idxMes(anio, mesMax), ini = fin - 5;
    const meses6 = Array.from({ length: 6 }, (_, i) => ini + i);
    const by = new Map(), cat = new Map();
    let total = 0;
    for (const r of rows) {
      const k = idxMes(r.anio, r.mes);
      const sku = r.articulo || '—';
      let s = by.get(sku);
      if (!s) { s = { sku, marca: r.marca, piezas: 0, monto: 0, contribucion: 0, meses: new Map() }; by.set(sku, s); }
      if (k >= ini && k <= fin) s.meses.set(k, (s.meses.get(k) || 0) + N(r.fact_neta));
      if (!enPeriodo(r, anio, mesMax, modo)) continue;
      s.piezas += N(r.piezas_venta_neta); s.monto += N(r.fact_neta); s.contribucion += N(r.contribucion);
      total += N(r.fact_neta);
      const cRaw = String(rd.get(sku)?.categoria || r.categoria || 'Sin categoría').trim();
      const cKey = cRaw.toLowerCase(); // roadmap y ERP difieren en mayúsculas ("Espacio de trabajo" / "Espacio de Trabajo")
      const prev = cat.get(cKey) || { nombre: cRaw, monto: 0 };
      prev.monto += N(r.fact_neta); cat.set(cKey, prev);
    }
    const topSkus = Array.from(by.values()).filter((s) => s.monto > 0 || s.piezas > 0).sort((a, b) => b.monto - a.monto).slice(0, 10)
      .map((s) => ({ ...s, max: Math.max(0, ...meses6.map((k) => s.meses.get(k) || 0)) }));
    const categorias = Array.from(cat.values()).map(({ nombre, monto }) => ({ nombre, monto, pct: pctDe(monto, total) || 0 })).sort((a, b) => b.monto - a.monto);
    return { topSkus, categorias, meses6, totalPeriodo: total };
  }, [detalle, rd, anio, mesMax, modo]);

  const alertasCliente = useMemo(() => (cliente.propio ? alertas.filter((a) => a.cliente_key === cliente.key) : []), [alertas, cliente]);

  // Sell out: sólo los clientes con fuente (los 12 mayoristas del puente + los 3 propios).
  const cuentaSellOut = CUENTA_POR_ERP[cliente.cliente] || null;

  // Último mes con sell out de ESTA cuenta (≤ mes elegido): el bloque «Sell out» y la vista previa lo usan en vez
  // del mes de la tabla, porque el día 1 el mes en curso sale en $0.
  const soMes = cuentaSellOut ? mensualSO.filter((r) => r.cuenta === cuentaSellOut && N(r.anio) === anio && N(r.mes) <= mesMax && N(r.importe) > 0).map((r) => N(r.mes)) : [];
  const mesSellOut = soMes.length ? Math.max(...soMes) : mesMax;

  if (completa && isLoading) return <div style={{ padding: 12 }}><Cargando pantalla="analisisDrill" minHeight={240} /></div>;

  // Vista previa (opción A, 2026-10-01): una sola tira con las 6 cifras que importan + trazo de 12 meses + botón.
  if (!completa) {
    const periodo = modo === 'mes' ? `${MESES[mesMax - 1]} ${anio}` : `ene–${MESES[mesMax - 1].toLowerCase()} ${anio}`;
    const yoyCur = cliente.yoy;
    // Venta neta (ya sin notas de crédito ni bonificaciones) y margen real sobre ella · 2026-12-07.
    const yoyYtd = cliente.ytdPrev?.venta_neta > 0 ? ((cliente.ytd.venta_neta - cliente.ytdPrev.venta_neta) / cliente.ytdPrev.venta_neta) * 100 : null;
    // Sell out: último mes con venta (≤ mes elegido) de v_sellout_cuenta_mes; inventario y semanas si la fuente lo trae.
    const so = cuentaSellOut ? mensualSO.filter((r) => r.cuenta === cuentaSellOut && N(r.anio) === anio && N(r.mes) <= mesMax && N(r.importe) > 0).sort((a, b) => N(b.mes) - N(a.mes))[0] : null;
    const soSi = so && N(so.sell_in) > 0 ? (N(so.importe) / N(so.sell_in)) * 100 : null;
    const pz3m = so ? mensualSO.filter((r) => r.cuenta === cuentaSellOut && idxMes(N(r.anio), N(r.mes)) >= idxMes(N(so.anio), N(so.mes)) - 3 && idxMes(N(r.anio), N(r.mes)) < idxMes(N(so.anio), N(so.mes))).reduce((s, r) => s + N(r.cantidad), 0) : 0;
    const semInv = so && so.inv_piezas != null ? semanasInventario(N(so.inv_piezas), pz3m) : null;
    const Cifra = ({ k, v, s, color }) => (
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 8.5, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k}</div>
        <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums', color: theme.text, lineHeight: 1.2 }}>{v}</div>
        {s != null && <div style={{ fontSize: 9.5, color: color || theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s}</div>}
      </div>
    );
    const tono = (v) => (v == null ? undefined : v >= 0 ? green : theme.red);
    return (
      <div style={{ padding: '10px 14px', background: theme.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.015)', display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', fontFamily: TYPO.fontText }}>
        {/* Las cifras se reparten solas; el trazo y el botón van aparte con su ancho (en el Duo el botón quedaba recortado dentro de una celda de 104 px). */}
        <CajaMonto style={{ flex: '1 1 440px', minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(104px, 1fr))', gap: 12, alignItems: 'center' }}>
        <Cifra k={`Venta neta ${periodo}`} v={<Monto v={cliente.cur.venta_neta} />} s={yoyCur != null ? `${signo(yoyCur, 0)} vs ${anio - 1}` : `sin ${anio - 1}`} color={tono(yoyCur)} />
        <Cifra k={`YTD ${anio}`} v={<Monto v={cliente.ytd.venta_neta} />} s={yoyYtd != null ? `${signo(yoyYtd, 0)} vs ${anio - 1}` : `sin ${anio - 1}`} color={tono(yoyYtd)} />
        <Cifra k={`Cuota ${modo === 'mes' ? MESES[mesMax - 1] : 'YTD'}`} v={cliente.cuota == null ? '—' : pct(cliente.pctCuota, 0)} s={cliente.cuota != null ? `de ${moneyFull(cliente.cuota)}` : 'sin cuota cargada'} />
        <Cifra k={so ? `Sell out ${MESES[N(so.mes) - 1]}` : 'Sell out'} v={so ? <Monto v={N(so.importe)} /> : '—'} s={so ? (soSi != null ? `SO/SI ${pct(soSi, 0)}` : 'sin sell in ese mes') : cuentaSellOut ? 'sin venta este año' : 'no reporta'} />
        <Cifra k="Inventario" v={so && so.inv_piezas != null ? `${int(N(so.inv_piezas))} pz` : '—'} s={so && so.inv_piezas != null ? (semInv != null ? `${semInv.toFixed(1)} semanas` : 'sin ritmo') : 'no reporta'} />
        {verSensible
          ? <Cifra k="Margen real · YTD" v={pct(margenDe(cliente.ytd))} s={`antes de NC y bonif. ${pct(mcDe(cliente.ytd))}`} />
          : <Cifra k="Última compra" v={cliente.ultimaCompra ? `${MESES[cliente.ultimaCompra.mes - 1]} ${String(cliente.ultimaCompra.anio).slice(2)}` : '—'} s={`${cliente.mesesCompra12} de 12 meses con compra`} />}
        </CajaMonto>
        <div title="Venta neta · últimos 12 meses" style={{ flex: '0 0 110px' }}><GraficaLineas mini alto={38} datos={serie.map((d) => ({ x: d.label, v: d.venta_neta }))} series={[{ key: 'v', label: 'Venta neta', tipo: 'principal' }]} formato={money} /></div>
        {onAbrir && <span style={{ flex: '0 0 auto', marginLeft: 'auto' }}><Boton primario icon={ArrowUpRight} onClick={(e) => { e.stopPropagation(); onAbrir(cliente); }}>Ver página completa</Boton></span>}
      </div>
    );
  }

  const periodoLbl = modo === 'mes' ? `${MESES[mesMax - 1]} ${anio}` : `ene–${MESES[mesMax - 1].toLowerCase()} ${anio}`;
  const th = { padding: '4px 6px', fontFamily: TYPO.fontDisplay, fontSize: 9, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: theme.textMuted, borderBottom: `1px solid ${theme.divider || theme.border}`, textAlign: 'right', whiteSpace: 'nowrap' };
  const td = { padding: '3px 6px', textAlign: 'right', borderBottom: `1px solid ${theme.border}`, fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', fontSize: 11, color: theme.text, whiteSpace: 'nowrap' };
  const tip = { fontSize: 11, borderRadius: 10, border: `1px solid ${theme.border}`, background: theme.surface, color: theme.text, boxShadow: '0 2px 12px rgba(0,0,0,0.08)' };


  const topMostrar = completa ? topSkus : topSkus.slice(0, 5);

  return (
    <div data-stagger style={{ padding: completa ? 0 : 12, background: completa ? 'transparent' : theme.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.015)', display: 'grid', gap: 10, fontFamily: TYPO.fontText }}>
      {!completa && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: theme.textMuted }}>Vista previa de <strong style={{ color: theme.text }}>{cliente.nombre}</strong> · {periodoLbl}</span>
          <span style={{ marginLeft: 'auto' }} />
          {onAbrir && <Boton primario icon={ArrowUpRight} onClick={(e) => { e.stopPropagation(); onAbrir(cliente); }}>Ver página completa</Boton>}
        </div>
      )}
      {cuentaSellOut && (
        <Panel titulo="Sell out" meta={`${MESES[mesSellOut - 1]} ${anio} · lo que este cliente desplaza y lo que tiene en su almacén · sin IVA`} padding="10px 12px">
          <ResumenSellOut cuenta={cuentaSellOut} anio={anio} mes={mesSellOut} compacto />
        </Panel>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
        {/* Venta neta ya no va en la tabla (cabía a costa del ancho): vive aquí y en el Excel. */}
        <KpiCard eyebrow={`Venta neta · ${periodoLbl}`} monto={cliente.cur.venta_neta}
          bigSmall={cliente.cur.fact_neta ? `${pct(pctDe(cliente.cur.venta_neta, cliente.cur.fact_neta), 0)} de la fact. neta` : ''}
          sub={cliente.pctCuota == null ? 'sin cuota cargada' : `cuota ${moneyFull(cliente.cuota)} · ${pct(cliente.pctCuota, 0)} de alcance`} />
        <KpiCard eyebrow="Mejor mes · últimos 12" monto={kpis.mejor ? kpis.mejor.fact_neta : null} bigSmall={kpis.mejor ? `${MESES[kpis.mejor.mes - 1]} ${kpis.mejor.anio}` : ''} sub="fact. neta" />
        <KpiCard eyebrow="Promedio mensual" monto={kpis.prom} bigSmall={`${kpis.mesesConCompra} de 12 meses con compra`} sub={cliente.ocasional ? 'compra ocasional' : 'cliente recurrente'} />
        <KpiCard eyebrow="Último mes con compra" big={cliente.ultimaCompra ? `${MESES[cliente.ultimaCompra.mes - 1]} ${cliente.ultimaCompra.anio}` : '—'} sub={cliente.ultimaCompra ? <><Monto v={cliente.mensual.get(idxMes(cliente.ultimaCompra.anio, cliente.ultimaCompra.mes))?.fact_neta} /> ese mes</> : 'sin compras'} />
      </div>

      {/* 3.96.0 (2026-10-26): la «Tendencia · últimos 12 meses» salió de la vista completa: la sustituye SiSoAnio
          (sell in vs sell out del año con la cuota) justo debajo, en PaginaCliente. */}
      <div style={{ display: 'grid', gridTemplateColumns: cliente.propio ? 'repeat(2, minmax(0,1fr))' : 'minmax(0,1fr)', gap: 10 }}>
        <div style={{ display: 'contents' }}>
          <Panel titulo="Composición por categoría" meta={`${periodoLbl} · roadmap_sku / ERP`}>
            {!categorias.length && <div style={{ fontSize: 11, color: theme.textMuted }}>Sin ventas en el periodo.</div>}
            <div style={{ display: 'grid', gap: 4 }}>
              {categorias.slice(0, 8).map((c) => (
                <div key={c.nombre} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 60px 44px', gap: 8, alignItems: 'center', fontSize: 11 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: theme.text }}>{c.nombre}</div>
                    <div style={{ height: 3, borderRadius: 999, background: theme.border, marginTop: 2 }}><div style={{ height: '100%', width: `${Math.max(2, c.pct)}%`, background: accent, borderRadius: 999 }} /></div>
                  </div>
                  <span style={{ fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', textAlign: 'right', fontWeight: 600 }}>{money(c.monto)}</span>
                  <span style={{ fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', textAlign: 'right', color: theme.textMuted }}>{pct(c.pct, 0)}</span>
                </div>
              ))}
            </div>
          </Panel>
          {completa && cliente.propio && (
            <Panel titulo="Alertas activas" meta={alertasCliente.length ? `${alertasCliente.length} sin resolver` : 'sin alertas'}>
              {!alertasCliente.length && <div style={{ fontSize: 11, color: theme.textMuted }}>Nada pendiente para este cliente.</div>}
              <div style={{ display: 'grid', gap: 5 }}>
                {alertasCliente.slice(0, 6).map((a) => (
                  <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <Pill tone={SEV_TONE[a.severidad] || 'gray'} size="xs" dot>{SEV_LABEL[a.severidad] || a.severidad}</Pill>
                    <span title={a.detalle || ''} style={{ fontSize: 11, color: theme.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.titulo}</span>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>

      {!completa && (
      <Panel titulo={'Top 5 SKUs'} meta={`${periodoLbl} · ${money(totalPeriodo)} · intensidad = mes vs pico del SKU (últimos 6 meses)${completa ? '' : ' · la página completa trae los 12 meses de todos los SKUs'}`} padding="0 0 2px">
        <div style={{ overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr>
                <th style={{ ...th, textAlign: 'left', width: 22 }}>#</th>
                <th style={{ ...th, textAlign: 'left' }}>SKU</th>
                <th style={{ ...th, textAlign: 'left' }}>Descripción</th>
                <th style={th}>Piezas</th>
                <th style={th}>Fact. neta</th>
                {verSensible && <th style={th}>MC %</th>}
                {meses6.map((k) => <th key={k} style={th}>{MESES[k % 12]} {String(Math.floor(k / 12)).slice(2)}</th>)}
              </tr>
            </thead>
            <tbody>
              {!topSkus.length && <tr><td colSpan={6 + meses6.length} style={{ ...td, textAlign: 'center', color: theme.textMuted, fontFamily: TYPO.fontText, padding: 14 }}>Sin SKUs en el periodo.</td></tr>}
              {topMostrar.map((s, i) => (
                <tr key={s.sku}>
                  <td style={{ ...td, textAlign: 'left', color: theme.textMuted }}>{i + 1}</td>
                  <td style={{ ...td, textAlign: 'left', fontWeight: 600 }}>{s.sku}</td>
                  <td style={{ ...td, textAlign: 'left', fontFamily: TYPO.fontText, color: theme.textMuted, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>{rd.get(s.sku)?.descripcion || s.marca || '—'}</td>
                  <td style={td}>{int(s.piezas)}</td>
                  <td style={{ ...td, fontWeight: 600 }}>{moneyFull(s.monto)}</td>
                  {verSensible && <td style={td}>{pct(pctDe(s.contribucion, s.monto))}</td>}
                  {meses6.map((k) => <td key={k} style={td}><HeatCell v={s.meses.get(k) || 0} max={s.max} fmt={money} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      )}
    </div>
  );
}

/**
 * "Apoyo comercial del año": las bonificaciones que se le dieron a ESTE cliente, por concepto
 * (rebate, marketing, protección de precios…), con su peso sobre la fact. bruta del cliente.
 * Antes sólo existía como un total agregado dentro de la Venta Neta.
 */
export function ApoyoDelAnio({ codigo, anio, mesMax }) {
  const { theme } = useTheme();
  const { data, isLoading } = useApoyoCliente(codigo, anio);
  const filas = useMemo(() => agruparApoyo(data?.filas || [], { anio, mes: mesMax, por: 'concepto', hijo: 'mes' }), [data, anio, mesMax]);
  const tot = useMemo(() => totalesApoyo(data?.filas || [], { anio, mes: mesMax }), [data, anio, mesMax]);
  const fb = useMemo(() => factBruta(data?.fb || [], { anio, mes: mesMax }), [data, anio, mesMax]);
  const pctTot = pctSobre(tot.ytd, fb.ytd);
  if (isLoading) return null;
  return (
    <Panel titulo="Apoyo comercial del año" meta={`ene–${MESES[mesMax - 1].toLowerCase()} ${anio}${pctTot != null ? ` · ${pct(pctTot, 2)} de su fact. bruta` : ''}`}>
      {!filas.length && <div style={{ fontSize: 11, color: theme.textMuted }}>Sin bonificaciones en {anio}.</div>}
      <div style={{ display: 'grid', gap: 4 }}>
        {filas.slice(0, 8).map((f) => {
          const p = pctSobre(f.ytd, fb.ytd);
          return (
            <div key={f.key} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 60px 44px', gap: 8, alignItems: 'center', fontSize: 11 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: theme.text }} title={`${f.sub} · ${f.label}`}>{f.label}</div>
                <div style={{ height: 3, borderRadius: 999, background: theme.border, marginTop: 2 }}>
                  <div style={{ height: '100%', width: `${tot.ytd ? Math.max(2, (f.ytd / tot.ytd) * 100) : 2}%`, background: theme.orange || '#FF9500', borderRadius: 999 }} />
                </div>
              </div>
              <span style={{ fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', textAlign: 'right', fontWeight: 600 }}>{money(f.ytd)}</span>
              <span style={{ fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', textAlign: 'right', color: theme.textMuted }}>{p == null ? '—' : pct(p, 1)}</span>
            </div>
          );
        })}
        {filas.length > 8 && <div style={{ fontSize: 10, color: theme.textMuted, fontStyle: 'italic' }}>+ {filas.length - 8} conceptos más</div>}
        {filas.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 60px 44px', gap: 8, alignItems: 'center', fontSize: 11, borderTop: `1px solid ${theme.border}`, paddingTop: 4, marginTop: 2 }}>
            <span style={{ color: theme.textMuted }}>Total · {filas.length} conceptos</span>
            <span style={{ fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', textAlign: 'right', fontWeight: 600 }}>{money(tot.ytd)}</span>
            <span style={{ fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums', textAlign: 'right', color: theme.textMuted }}>{pctTot == null ? '—' : pct(pctTot, 1)}</span>
          </div>
        )}
      </div>
    </Panel>
  );
}
