// Acteck PCs · cotizaciones con DECME y mapa de componentes (2026-12-07). Vistas puras, web y celular (`movil`).
// Flujo: ofrecer → cotizar (DECME contesta CON IVA) → quitar IVA y agregar margen → regresar la propuesta SIN IVA.
// DECME no desglosa: lo que vale cada componente se deduce comparando cotizaciones que cambian en una característica.
// Costo, margen y utilidad sólo con `sensible`; sin él se ve la cotización y el precio al cliente.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { money, int, fechaCorta } from '../../../lib/format.js';
import { Hero, KpiCard, Panel, Pill, TablaCompacta, Monto } from '../../../components/kit';
import CampoNumero from '../propuestas/CampoNumero';
import { ETAPAS_COT, IVA, armarCotizaciones, fraseCotizaciones, resumenCar } from './cotizaciones.js';

const TONO = Object.fromEntries(ETAPAS_COT.map((e) => [e.id, e.tone]));
const LABEL = Object.fromEntries(ETAPAS_COT.map((e) => [e.id, e.label]));
const pctTxt = (n) => `${(Math.round(n * 10) / 10).toLocaleString('es-MX')} %`;
const config = (c) => resumenCar(c.car) || String(c.descripcion || '').replace(/\s+/g, ' ').slice(0, 70);
const TONO_CONF = { alta: 'green', media: 'orange', baja: 'gray' };

// Celdas que se editan ahí mismo: se guardan al salir del campo (o con Enter). El clic no abre el renglón.
function CeldaNum({ valor, onGuardar, decimales = 0, ancho = 70, nulo = false, acento = false, etiqueta }) {
  const [v, setV] = useState(valor ?? null);
  const ref = useRef(valor ?? null);
  useEffect(() => { setV(valor ?? null); ref.current = valor ?? null; }, [valor]);
  const salir = () => { if (Number(ref.current || 0) !== Number(valor || 0)) onGuardar(nulo ? ref.current || null : ref.current || 0); };
  return <span onClick={(e) => e.stopPropagation()} style={{ display: 'inline-block' }}><CampoNumero value={v} onChange={(x) => { ref.current = x; setV(x); }} onBlur={salir} onEnter={(e) => e?.target?.blur?.()} decimales={decimales} ancho={ancho} alto={28} acento={acento} ariaLabel={etiqueta} placeholder="—" /></span>;
}
function CeldaTexto({ valor, onGuardar, placeholder, ancho = 104 }) {
  const { theme } = useTheme();
  const [v, setV] = useState(valor || '');
  useEffect(() => { setV(valor || ''); }, [valor]);
  const salir = () => { const t = v.trim(); if (t !== (valor || '')) onGuardar(t || null); };
  return <input value={v} placeholder={placeholder} aria-label={placeholder} onClick={(e) => e.stopPropagation()} onChange={(e) => setV(e.target.value)} onBlur={salir} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    style={{ width: ancho, height: 28, boxSizing: 'border-box', padding: '0 8px', borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.surface, color: theme.text, fontFamily: TYPO.fontText, fontSize: 12.5, outline: 'none' }} />;
}

export function CotizacionesVista({ datos, hoy, sensible = false, movil = false, onAbrir, onGuardar, abierta = null, renderDetalle, arriba = null, duo = false }) {
  const { theme } = useTheme();
  const [etapa, setEtapa] = useState(null);
  const [ver, setVer] = useState('abiertas');
  const a = useMemo(() => armarCotizaciones(datos, hoy), [datos, hoy]);
  const r = a.resumen;
  const lista = a.cots.filter((c) => (etapa ? c.etapa === etapa : ver === 'todas' ? true : !['ganada', 'perdida'].includes(c.etapa)));
  const pad = movil ? '0 16px' : 0;
  const tarjetaM = { background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 14, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4, cursor: 'pointer', minHeight: 44, color: theme.text };
  const precioDe = (c) => (c.n.precio == null ? (sensible && c.estimado ? <span style={{ color: theme.textMuted }}>≈ {money(c.estimado.costo)}{duo ? '' : ' costo'}</span> : '—') : !c.n.margen ? (sensible ? <span style={{ color: theme.textMuted }}>falta margen</span> : '—') : money(c.n.precio));

  const columnasAnchas = [
    { key: 'folio', label: 'Folio', align: 'left', mono: true, render: (c) => c.folio || '—' },
    { key: 'cliente', label: 'Cliente', align: 'left', render: (c) => (onGuardar ? <CeldaTexto valor={c.cliente} placeholder="Cliente" onGuardar={(v) => onGuardar(c, { cliente: v })} /> : c.cliente || <span style={{ color: theme.textMuted }}>sin cliente</span>) },
    { key: 'config', label: 'Configuración', align: 'left', maxWidth: 260, render: config },
    { key: 'equipos', label: 'Piezas', render: (c) => (onGuardar ? <CeldaNum valor={c.equipos} nulo etiqueta="Piezas" ancho={64} onGuardar={(v) => onGuardar(c, { equipos: v })} /> : c.equipos ? int(c.equipos) : '—') },
    ...(sensible ? [
      { key: 'decme', label: 'DECME c/IVA', title: 'Precio por equipo que dio DECME, con IVA. La licencia aparte se captura al abrir el renglón.', render: (c) => (onGuardar ? <CeldaNum valor={c.precio_decme_iva} nulo decimales={2} ancho={88} etiqueta="Precio de DECME con IVA" onGuardar={(v) => onGuardar(c, { precio_decme_iva: v })} /> : c.precio_decme_iva == null ? '—' : money(c.precio_decme_iva)) },
      { key: 'costo', label: 'Costo s/IVA', desde: 900, title: 'Precio de DECME sin IVA, con la licencia', render: (c) => (c.n.costo == null ? '—' : money(c.n.costo)) },
      { key: 'margen', label: 'Margen %', render: (c) => (c.n.costo == null ? '—' : onGuardar ? <CeldaNum valor={c.margen_pct} decimales={1} ancho={54} acento etiqueta="Margen %" onGuardar={(v) => onGuardar(c, { margen_pct: v })} /> : c.n.margen ? pctTxt(c.n.margen) : <Pill tone="orange" size="xs">0 %</Pill>) },
    ] : []),
    { key: 'precio', label: 'Precio s/IVA', render: precioDe },
    { key: 'vig', label: 'Vigencia', align: 'left', render: (c) => <Pill tone={c.vig.tono}>{c.vig.texto}</Pill> },
    { key: 'etapa', label: 'Etapa', align: 'left', desde: 900, render: (c) => <Pill tone={TONO[c.etapa]}>{LABEL[c.etapa]}</Pill> },
  ];

  // Duo abierto: renglón propio que cabe sin deslizar de lado. Folio, configuración y vigencia van apilados; costo y etapa quedan en el detalle.
  const chicoD = { display: 'block', fontSize: 10.5, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 122 };
  const columnasDuo = [
    { key: 'folio', label: 'Cotización', align: 'left', render: (c) => <span style={{ display: 'block', lineHeight: 1.25, padding: '3px 0' }}><b style={{ fontVariantNumeric: 'tabular-nums' }}>{c.folio || '—'}</b> <span style={{ color: TONO[c.etapa] === 'gray' ? theme.textMuted : theme.accent, fontSize: 10.5 }}>{c.vig.texto}</span><span style={chicoD}>{config(c)}</span></span> },
    { key: 'cliente', label: 'Cliente', align: 'left', render: (c) => (onGuardar ? <CeldaTexto valor={c.cliente} placeholder="Cliente" ancho={72} onGuardar={(v) => onGuardar(c, { cliente: v })} /> : c.cliente || '—') },
    { key: 'equipos', label: 'Piezas', render: (c) => (onGuardar ? <CeldaNum valor={c.equipos} nulo etiqueta="Piezas" ancho={56} onGuardar={(v) => onGuardar(c, { equipos: v })} /> : c.equipos ? int(c.equipos) : '—') },
    ...(sensible ? [
      { key: 'decme', label: 'DECME c/IVA', render: (c) => (onGuardar ? <CeldaNum valor={c.precio_decme_iva} nulo decimales={2} ancho={72} etiqueta="Precio de DECME con IVA" onGuardar={(v) => onGuardar(c, { precio_decme_iva: v })} /> : c.precio_decme_iva == null ? '—' : money(c.precio_decme_iva)) },
      { key: 'margen', label: 'Margen %', render: (c) => (c.n.costo == null ? '—' : onGuardar ? <CeldaNum valor={c.margen_pct} decimales={1} ancho={48} acento etiqueta="Margen %" onGuardar={(v) => onGuardar(c, { margen_pct: v })} /> : pctTxt(c.n.margen)) },
    ] : []),
    { key: 'precio', label: 'Precio s/IVA', render: precioDe },
  ];
  const columnas = duo ? columnasDuo : columnasAnchas;

  return (
    <div data-stagger style={{ display: 'flex', flexDirection: 'column', gap: 12, fontFamily: TYPO.fontText }}>
      <div style={{ padding: pad }}>
        <Hero eyebrow="Cotizaciones con DECME" titulo={fraseCotizaciones(r)}
          sub={r.masVieja ? `La más vieja sin precio es del ${fechaCorta(r.masVieja)}. DECME cotiza con IVA; aquí se le quita, se agrega el margen y se regresa sin IVA.` : 'DECME cotiza con IVA; aquí se le quita, se agrega el margen y se regresa sin IVA.'} />
      </div>
      <div data-entrada-kpis style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${movil ? 150 : 200}px, 1fr))`, gap: 10, padding: pad }}>
        <KpiCard eyebrow="Esperando a DECME" big={int(r.sinPrecio)} sub={r.masVieja ? `la más vieja del ${fechaCorta(r.masVieja)}` : 'todas con precio'} />
        <KpiCard eyebrow="Por regresar al cliente" big={int(r.etapas.cotizada || 0)} badge={r.vencidas ? { tone: 'red', l: `${r.vencidas} vencida${r.vencidas === 1 ? '' : 's'}` } : null} sub={`${int(r.etapas.enviada || 0)} ya enviada${(r.etapas.enviada || 0) === 1 ? '' : 's'}`} />
        <KpiCard eyebrow="Piezas cotizadas" big={int(r.equipos)} sub={`en ${r.conPrecio} cotizaci${r.conPrecio === 1 ? 'ón' : 'ones'} con precio`} />
        {sensible
          ? <KpiCard eyebrow="Costo en juego" monto={r.costo} sub={r.utilidad > 0 ? <>utilidad con el margen puesto <Monto v={r.utilidad} chico /></> : 'sin IVA · aún sin margen'} />
          : <KpiCard eyebrow="Ganadas" big={int(r.etapas.ganada || 0)} sub="con orden de compra" />}
      </div>

      <div style={{ padding: pad }}>
        <Panel titulo="Cotizaciones" meta={onGuardar && !movil ? 'escribe en la tabla: se guarda al salir del campo · toca el renglón para el detalle' : 'ofrecer → cotizar → margen → regresar la propuesta'}
          acciones={<Pill tone={ver === 'todas' ? 'blue' : 'gray'} onClick={() => { setVer(ver === 'todas' ? 'abiertas' : 'todas'); setEtapa(null); }}>{ver === 'todas' ? 'Viendo todas' : 'Sólo abiertas'}</Pill>}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${movil ? 3 : 5}, minmax(0, 1fr))`, gap: 6, marginBottom: 10 }}>
            {ETAPAS_COT.map((e) => {
              const on = etapa === e.id;
              return (
                <button key={e.id} type="button" onClick={() => setEtapa(on ? null : e.id)} title={e.sub}
                  style={{ textAlign: 'left', border: 0, borderRadius: 12, padding: '8px 10px', minHeight: 44, cursor: 'pointer', background: on ? `${theme.accent}22` : (theme.surfaceHover || 'rgba(120,120,128,0.10)'), color: on ? theme.accent : theme.text }}>
                  <span style={{ display: 'block', fontSize: 10, color: on ? theme.accent : theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.label}</span>
                  <span style={{ fontFamily: TYPO.fontRounded, fontSize: 18, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{r.etapas[e.id] || 0}</span>
                </button>
              );
            })}
          </div>
          {arriba}
          {movil ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {!lista.length && <div style={{ color: theme.textMuted, fontSize: 12.5, padding: 8 }}>Sin cotizaciones en esta vista.</div>}
              {lista.map((c) => (<React.Fragment key={c.id}>
                <div role="button" onClick={() => onAbrir?.(c)} style={{ ...tarjetaM, borderColor: abierta === c.id ? theme.accent : theme.border }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}><b style={{ fontSize: 13.5 }}>{c.folio ? `${c.folio} · ` : ''}{c.cliente || 'sin cliente'}</b><Pill tone={c.vig.tono}>{c.vig.texto}</Pill></div>
                  <div style={{ fontSize: 12, color: theme.textMuted }}>{config(c)}</div>
                  <div style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', display: 'flex', justifyContent: 'space-between', gap: 8 }}><span>{c.equipos ? `${int(c.equipos)} piezas` : 'sin piezas'} · {LABEL[c.etapa]}{sensible && c.n.margen ? ` · margen ${pctTxt(c.n.margen)}` : ''}</span><span>{precioDe(c)}</span></div>
                </div>
                {abierta === c.id && renderDetalle ? <div style={{ border: `1px solid ${theme.accent}`, borderRadius: 14 }}>{renderDetalle(c)}</div> : null}
              </React.Fragment>))}
            </div>
          ) : <TablaCompacta columnas={columnas} filas={lista} onRowClick={onAbrir} dividir={false} expandidoKey={renderDetalle ? abierta : undefined} renderExpandido={renderDetalle} vacio="Sin cotizaciones en esta vista. Captura una con «Nueva cotización»." />}
        </Panel>
      </div>
      <div style={{ padding: pad, fontSize: 10.5, color: theme.textMuted }}>Precio al cliente = precio de DECME sin IVA × (1 + margen). El segundo importe de DECME es la licencia. Vigencia de 30 días salvo que la cotización diga otra.</div>
    </div>
  );
}

/** Cuánto nos deja DECME cada componente (deducido) y cómo se han movido los precios. Sólo con información sensible. */
export function ComponentesVista({ datos, hoy, movil = false }) {
  const { theme } = useTheme();
  const a = useMemo(() => armarCotizaciones(datos, hoy), [datos, hoy]);
  const limpias = a.deducidos.filter((d) => d.confianza !== 'baja');
  const aprox = a.deducidos.filter((d) => d.confianza === 'baja');
  const configs = a.obs.slice().sort((x, y) => x.costo - y.costo);
  const pad = movil ? '0 16px' : 0;
  const fila = { display: 'flex', justifyContent: 'space-between', gap: 12, padding: '8px 0', fontSize: 12.5, color: theme.text, fontVariantNumeric: 'tabular-nums', alignItems: 'center', borderBottom: `1px solid ${theme.border}` };
  const chico = { display: 'block', fontSize: 10.5, color: theme.textMuted };
  const Dif = ({ d }) => (
    <div style={fila}>
      <span style={{ minWidth: 0 }}><b>{d.tipo}</b> · {d.de} → {d.a}<span style={chico}>{d.pares.slice(0, 3).join(' · ')}{d.n > 3 ? ` · y ${d.n - 3} más` : ''}</span></span>
      <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}><b>+{money(d.delta)}</b><Pill tone={TONO_CONF[d.confianza]} size="xs">{d.confianza === 'alta' ? 'limpia' : d.confianza === 'media' ? 'estimada' : 'aproximada'}</Pill></span>
    </div>
  );
  const vacio = (t) => <div style={{ color: theme.textMuted, fontSize: 12.5, padding: '6px 0' }}>{t}</div>;
  return (
    <div data-stagger style={{ display: 'flex', flexDirection: 'column', gap: 12, fontFamily: TYPO.fontText }}>
      <div style={{ padding: pad }}>
        <Hero eyebrow="Componentes · deducido de las cotizaciones"
          titulo={limpias.length ? `${limpias.length} diferencia${limpias.length === 1 ? '' : 's'} de precio por componente ya se ${limpias.length === 1 ? 'conoce' : 'conocen'}; ${a.movs.length ? `${a.movs.length} movimiento${a.movs.length === 1 ? '' : 's'} de precio registrado${a.movs.length === 1 ? '' : 's'}` : 'aún sin alzas ni bajas registradas'}.` : 'Aún no hay dos cotizaciones comparables para deducir componentes.'}
          sub="DECME no desglosa. Cada diferencia sale de comparar dos cotizaciones que piden lo mismo salvo una característica. Todo sin IVA." />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: movil ? 'minmax(0, 1fr)' : 'repeat(auto-fit, minmax(420px, 1fr))', gap: 12, padding: pad, alignItems: 'start' }}>
        <Panel titulo="Cuánto vale cada cambio de componente" meta="diferencia por equipo, sin IVA">
          {!limpias.length && vacio('Captura las características de cada cotización (procesador, memoria, disco, tarjeta, gráfica, Windows) y aquí aparece cuánto cuesta cambiar cada una.')}
          {limpias.map((d) => <Dif key={d.llave} d={d} />)}
          {!!aprox.length && <div style={{ ...chico, margin: '12px 0 2px', fontSize: 11 }}>Aproximadas: el par cambia en dos cosas a la vez</div>}
          {aprox.map((d) => <Dif key={d.llave} d={d} />)}
        </Panel>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
          <Panel titulo="Alzas y bajas" meta="misma configuración, otra fecha">
            {!a.movs.length && vacio('Sin movimientos todavía. Cuando DECME cambie el precio de una cotización, o cotice otra vez la misma configuración, aquí queda el antes y el después.')}
            {a.movs.map((m, i) => (
              <div key={i} style={fila}>
                <span style={{ minWidth: 0 }}>{m.que}<span style={chico}>{m.origen} · {fechaCorta(m.desde)} → {fechaCorta(m.hasta)}</span></span>
                <span style={{ flexShrink: 0, textAlign: 'right' }}><b style={{ color: m.delta > 0 ? theme.red : theme.green }}>{m.delta > 0 ? '▲' : '▼'} {money(Math.abs(m.delta))}{m.pct != null ? ` · ${pctTxt(Math.abs(m.pct) * 100)}` : ''}</b><span style={chico}>{money(m.antes)} → {money(m.ahora)}</span></span>
              </div>
            ))}
          </Panel>
          <Panel titulo="Costo por configuración" meta={`${configs.length} con precio · de menor a mayor`}>
            {!configs.length && vacio('Sin configuraciones con precio.')}
            {configs.map((o) => (
              <div key={o.id} style={fila}>
                <span style={{ minWidth: 0 }}>{resumenCar(o.car)}<span style={chico}>{o.etiqueta}{o.car.tarjeta ? ` · ${o.car.tarjeta}` : ''}{o.fecha ? ` · ${fechaCorta(o.fecha)}` : ''}</span></span>
                <span style={{ flexShrink: 0, textAlign: 'right' }}><b>{money(o.costo)}</b><span style={chico}>{money(o.costo * IVA)} c/IVA</span></span>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  );
}
