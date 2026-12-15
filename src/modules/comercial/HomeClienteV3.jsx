// Resumen del cliente · v5 (2026-12-15, maqueta artifact 2E9fbrJmKmet6K8VVv6Vr6 revisada cliente por cliente).
// Un recuadro sin líneas: franja de cifras (cuota del mes protagonista · sell out · inventario en dinero · cuota del
// trimestre · rebate → Pagos · en Dicotech, vendedores → Pagos) → sell in vs sell out del año con la cuota · reparto
// en pay (marca; Dicotech también sucursal) → crédito y cobranza en tres cifras · minutas (sólo quien tiene Agenda).
// Fuera, por decisión de Fernando: «Qué atender hoy», la frase del hero, qué le falta, mejores SKUs, el bloque de
// inventario, marketing, proyección y sugerido. Lo ven los clientes: nunca margen ni costo.
// Config por cliente en home/config.js, carga en home/useHomeData.js, cálculos en home/calc.js y home/resumenV5.js.
import React, { useMemo, useState } from 'react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { usePerfil } from '../../lib/perfilContext';
import { puedeVerPestanaCliente } from '../../lib/permisos';
import SinAcceso from '../../components/SinAcceso';
// Modo visita: baja todo lo del cliente para poder verlo sin señal (src/lib/modoVisita.js).
import BotonPrepararVisita from '../../components/BotonPrepararVisita';
import { fecha, isoLocal, compacto } from '../../lib/format';
import { Panel, SkeletonPantalla, Segmented, GraficaLineas, AccionesCabecera, useEnCabecera } from '../../components/kit';
import { Recuadro, Cifras, RELLENO } from '../../components/kit/EstiloV5';
import { MontoAuto } from '../../components/kit/Monto';
import { colorMarca } from '../../lib/marcas';
import { useAncho } from '../../lib/useAncho';
import { configDe, MESES } from './home/config';
import { useHomeData } from './home/useHomeData';
import { calcular, serieMensual } from './home/calc';
import { cuotaTrimestre, rebateResumen, repartoMarca, repartoSucursal, rebanadas, cobranzaSimple, vendedoresMes } from './home/resumenV5';
import { reglaDe } from './pagosv3/reglas';
import { diasObjetivo } from './propuestas/referencia';
import MinutasResumen from './home/MinutasResumen';
import ApoyoResumen from './home/ApoyoResumen';

const $c = (n) => `$${compacto(n)}`;
const PALETA = ['#0A84FF', '#BF5AF2', '#FF9F0A', '#30D158', '#8E8E93'];
const TODOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** Pay con su leyenda. filas: [{ label, v, color }] */
function Pay({ titulo, filas }) {
  const { theme } = useTheme();
  const total = filas.reduce((s, f) => s + f.v, 0), r = 40, C = 2 * Math.PI * r;
  let off = 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0 }}>
      <svg viewBox="0 0 110 110" width="112" height="112" role="img" aria-label={`${titulo} por parte`}>
        {total > 0 ? filas.map((f, i) => { const p = (f.v / total) * C; const el = <circle key={i} cx="55" cy="55" r={r} fill="none" stroke={f.color} strokeWidth="15" strokeDasharray={`${p} ${C - p}`} strokeDashoffset={-off} transform="rotate(-90 55 55)" />; off += p; return el; })
          : <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(120,120,128,0.24)" strokeWidth="15" />}
      </svg>
      <span style={{ fontSize: 12, fontWeight: 600, color: theme.textMuted }}>{titulo}</span>
      <span style={{ fontSize: 11.5, color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}>{total > 0 ? $c(total) : 'sin datos'}</span>
    </div>
  );
}

// `onUploadComplete` se conserva por compatibilidad con PaginaContenido: las cargas viven en el importador.
export default function HomeClienteV3({ cliente, clienteKey, onUploadComplete, onNavegar }) {
  const perfil = usePerfil();
  const { theme } = useTheme();
  const enCabecera = useEnCabecera(); // con cabecera común, «Preparar visita» sube ahí
  const cfg = useMemo(() => configDe(clienteKey, cliente), [clienteKey, cliente]);
  const hoy = useMemo(() => new Date(), []);
  const anio = hoy.getFullYear(), mesActual = hoy.getMonth() + 1;
  const { loading, error, data } = useHomeData(clienteKey, cfg, anio);
  const [refAncho, ancho] = useAncho();       // con lugar, todas las cifras van en un renglón
  const [ver, setVer] = useState('marca');   // pay de Dicotech: marca | sucursal

  const r = useMemo(() => (data ? calcular(data, cfg, anio, mesActual) : null), [data, cfg, anio, mesActual]);
  const serie = useMemo(() => (r ? serieMensual(r, TODOS, mesActual) : null), [r, mesActual]);
  const v5 = useMemo(() => {
    if (!r || !data) return null;
    const regla = reglaDe(data.reglas, clienteKey, 'rebate');
    return {
      q: cuotaTrimestre(r, mesActual),
      rebate: rebateResumen({ fact: data.facturacion, cuotas: data.cuotas, regla, anio, mes: mesActual, catDe: (sku) => data.marcas?.[String(sku)]?.categoria }),
      marca: repartoMarca(data, anio),
      sucursal: cfg.split === 'sucursal' ? repartoSucursal(data, cfg, anio) : null,
      cob: cobranzaSimple(data, r, isoLocal(hoy)),
      vend: cfg.sellOut === 'dicotech' ? vendedoresMes(data.so.vendedorMes, anio, mesActual) : null,
    };
  }, [r, data, cfg, clienteKey, anio, mesActual, hoy]);

  if (!puedeVerPestanaCliente(perfil, clienteKey, 'home')) return <SinAcceso motivo={`No tienes acceso al Resumen de ${cfg.nombre}.`} />;
  if (loading || (!r && !error)) return <SkeletonPantalla pantalla="home" />;
  if (error) return <Panel titulo="No se pudo cargar el Resumen" meta={cfg.nombre}><div style={{ fontSize: 12, color: theme.red }}>{error}</div></Panel>;

  const ir = (pagina) => (onNavegar ? () => onNavegar(clienteKey, pagina) : undefined);
  const tono = (p) => (p == null ? undefined : p >= 100 ? theme.green : p >= 85 ? theme.accent : p >= 60 ? theme.orange : theme.red);
  const mesTxt = MESES[mesActual - 1].toLowerCase();
  const { q, rebate, cob, vend } = v5;
  const objetivo = diasObjetivo(clienteKey), dias = r.diasInv;
  const so = r.soCerrado, siDelMesSo = so ? r.siCur.get(so.mes) || 0 : 0;
  const soSi = so && siDelMesSo > 0 ? so.monto / siDelMesSo : null;
  const aLista = cfg.sellOut === 'pcel';

  const cifras = [
    { pro: true, eti: `Cuota · ${mesTxt}`, v: <MontoAuto v={r.siMes} />, progress: r.pctCuota ?? 0, color: tono(r.pctCuota), onClick: ir('sellIn'),
      nota: r.cuota.ideal ? <>{Math.round(r.pctCuota)}% de <MontoAuto v={r.cuota.ideal} chico /> · {r.siMes >= r.cuota.ideal ? 'cuota cumplida' : <>faltan <MontoAuto v={r.cuota.ideal - r.siMes} chico /></>}{r.cuota.min ? <> · mínima <MontoAuto v={r.cuota.min} chico /> ({Math.round(r.pctMin ?? 0)}%)</> : null}</> : 'sin cuota cargada' },
    { eti: `${so ? `Sell out · ${MESES[so.mes - 1].toLowerCase()}` : 'Sell out'}${aLista ? ' · a lista' : ''}`, v: so ? <MontoAuto v={so.monto} /> : '—', onClick: ir('estrategia'),
      sub: <>{soSi != null ? `SO/SI ${soSi.toFixed(2)} · ` : ''}{mesTxt} lleva <MontoAuto v={r.soMtd} chico /></> },
    { eti: 'Inventario', v: r.inv.valor > 0 ? <MontoAuto v={r.inv.valor} /> : '—', onClick: ir('estrategia'),
      sub: dias != null ? <span style={{ color: dias > objetivo ? theme.orange : undefined }}>{dias} días · objetivo {objetivo}</span> : (r.inv.semana ? `semana ${r.inv.semana}` : 'sin foto de inventario') },
    { eti: `Cuota · Q${q.q}`, v: q.pct != null ? `${Math.round(q.pct)}%` : '—', color: tono(q.pct), onClick: ir('sellIn'),
      sub: q.ideal ? <><MontoAuto v={q.si} chico /> de <MontoAuto v={q.ideal} chico /></> : 'sin cuota cargada' },
    rebate && { eti: `Rebate · ${rebate.modo === 'mensual' ? mesTxt : rebate.periodo}`, extra: <span style={{ fontSize: 11.5, fontWeight: 600, color: theme.accent, marginTop: 'auto' }}>Ver en Pagos ›</span>, v: <MontoAuto v={rebate.monto || 0} />, onClick: ir('pagos'),
      sub: rebate.modo === 'por_categoria'
        ? rebate.filas.map((f) => `${f.cat} ${Math.round(f.pct * 100)}%`).join(' · ')
        : <>{rebate.pct ? `nivel ${(rebate.pct * 100).toFixed(1).replace(/\.0$/, '')}%` : 'aún no genera'} · va al {Math.round((rebate.alcance || 0) * 100)}%{rebate.siguiente && rebate.siguiente.falta > 0 ? <> · faltan <MontoAuto v={rebate.siguiente.falta} chico /> para {(rebate.siguiente.pct * 100).toFixed(1).replace(/\.0$/, '')}%</> : null}</> },
    vend && { eti: `Vendedores · ${MESES[vend.mes - 1].toLowerCase()}`, extra: <span style={{ fontSize: 11.5, fontWeight: 600, color: theme.accent, marginTop: 'auto' }}>Ver en Pagos ›</span>, v: vend.activos, chico: `de ${vend.total}`, onClick: ir('pagos'),
      sub: vend.top ? <>arriba {vend.top.nombre.split(' ').slice(0, 2).join(' ')} · <MontoAuto v={vend.top.monto} chico /></> : 'con venta de producto nuestro' },
  ];

  const caja = { background: RELLENO, borderRadius: 22, padding: 14, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 };
  const titulo = { fontFamily: TYPO.fontDisplay, fontSize: 14, fontWeight: 600, letterSpacing: '-0.01em' };
  const porSucursal = ver === 'sucursal' && v5.sucursal;
  const partes = porSucursal
    ? rebanadas(v5.sucursal.filas.map((f) => ({ label: f.label, v: f.so })), 6).map((f, i) => ({ ...f, color: PALETA[i % PALETA.length] }))
    : null;
  const marcas = v5.marca.slice(0, 5);
  const totSi = marcas.reduce((s, f) => s + f.si, 0), totSo = marcas.reduce((s, f) => s + f.so, 0);
  const pct = (v, t) => (t > 0 ? `${Math.round((v / t) * 100)}%` : '—');

  return (
    <div data-stagger ref={refAncho} style={{ fontVariantNumeric: 'tabular-nums' }}>
      <AccionesCabecera><BotonPrepararVisita clienteKey={clienteKey} nombre={cfg.nombre} anio={anio} variante={enCabecera ? 'cabecera' : 'hero'} /></AccionesCabecera>
      <Recuadro>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Cifras cifras={cifras} cols={ancho >= 1040 ? cifras.filter(Boolean).length + 1 : undefined} />

          <div className="rej-2-1" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.55fr) minmax(0, 1fr)', gap: 10 }}>
            <div style={caja}>
              <span style={titulo}>Sell in vs sell out · {anio}</span>
              <GraficaLineas datos={serie.data.map((d) => ({ x: d.mes, m: d.m, si: d.si, so: d.so, cuota: d.cuota }))} formato={$c} alto={210}
                series={[{ key: 'si', label: 'Sell in', tipo: 'principal' }, { key: 'so', label: 'Sell out', tipo: 'linea', color: theme.green }, { key: 'cuota', label: 'Cuota', tipo: 'cuota' }]}
                mesActivo={serie.data.reduce((acc, d, i) => (d.si != null ? i : acc), -1)} />
            </div>

            <div style={caja}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={titulo}>{porSucursal ? 'Por sucursal' : 'Por marca'} · año a hoy</span>
                {v5.sucursal && <Segmented size="sm" value={ver} onChange={setVer} style={{ marginLeft: 'auto' }} options={[{ id: 'marca', label: 'Marca' }, { id: 'sucursal', label: 'Sucursal' }]} />}
              </div>
              {porSucursal ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'center' }}><Pay titulo="Sell out" filas={partes} /></div>
                  <span style={{ fontSize: 11.5, color: theme.textMuted }}>{v5.sucursal.pctLinea != null ? `Tiendas físicas ${Math.round(100 - v5.sucursal.pctLinea)}% · en línea ${Math.round(v5.sucursal.pctLinea)}% del sell out. ` : ''}El sell in no se factura por sucursal.</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                    {partes.map((f) => <div key={f.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: f.color, marginRight: 6 }} />{f.label}</span><b style={{ fontWeight: 600 }}>{pct(f.v, v5.sucursal.total)}</b></div>)}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                    <Pay titulo="Sell in" filas={marcas.map((f) => ({ label: f.label, v: f.si, color: colorMarca(f.label, PALETA[4]) }))} />
                    <Pay titulo="Sell out" filas={marcas.map((f) => ({ label: f.label, v: f.so, color: colorMarca(f.label, PALETA[4]) }))} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                    {marcas.map((f) => <div key={f.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: colorMarca(f.label, PALETA[4]), marginRight: 6 }} />{f.label}</span><span><b style={{ fontWeight: 600 }}>{pct(f.si, totSi)}</b> sell in · <b style={{ fontWeight: 600 }}>{pct(f.so, totSo)}</b> sell out</span></div>)}
                    {!marcas.length && <span style={{ color: theme.textMuted }}>Sin venta en el año.</span>}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="rej-2-1" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.55fr)', gap: 10, alignItems: 'start' }}>
            <div style={{ ...caja, cursor: onNavegar ? 'pointer' : undefined }} onClick={ir('cartera')} role={onNavegar ? 'button' : undefined}>
              <span style={titulo}>Crédito y cobranza</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                {[
                  { k: 'Saldo', v: <MontoAuto v={cob.saldo} /> },
                  { k: 'Vencido', v: cob.vencido > 0 ? <MontoAuto v={cob.vencido} /> : '$0', color: cob.vencido > 0 ? theme.red : theme.green },
                  { k: cob.proximo ? `Vence ${cob.proximo.etiqueta}` : 'Próximo vencimiento', v: cob.proximo ? <MontoAuto v={cob.proximo.monto} /> : '—' },
                ].map((c) => (
                  <div key={c.k} style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11.5, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.k}</div>
                    <div style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 19, fontWeight: 700, color: c.color, whiteSpace: 'nowrap' }}>{c.v}</div>
                  </div>
                ))}
              </div>
              <div aria-hidden="true" style={{ display: 'flex', height: 7, borderRadius: 9, overflow: 'hidden', background: 'rgba(120,120,128,0.24)' }}>
                <span style={{ width: `${cob.aging.alDia}%`, background: theme.green }} /><span style={{ width: `${cob.aging.d30}%`, background: theme.orange }} /><span style={{ width: `${cob.aging.mas}%`, background: theme.red }} />
              </div>
              <span style={{ fontSize: 11.5, color: theme.textMuted }}>
                {cob.saldo > 0 ? <>{cob.aging.alDia}% al corriente{cob.aging.d30 ? ` · ${cob.aging.d30}% de 1 a 30 días` : ''}{cob.aging.mas ? ` · ${cob.aging.mas}% más de 30` : ''}{cob.corte ? ` · corte del ${fecha(cob.corte)}` : ''}</> : 'Sin estado de cuenta cargado.'}
              </span>
            </div>
            <MinutasResumen clienteKey={clienteKey} nombre={cfg.nombre} />
          </div>

          {/* Apoyo comercial por tipo: sólo gente interna (el componente no pinta nada a un externo) */}
          <ApoyoResumen clienteKey={clienteKey} anio={anio} mes={mesActual} base={(data.facturacion || []).reduce((t, f) => t + (Number(f.anio) === anio && Number(f.mes) <= mesActual ? Number(f.monto) || 0 : 0), 0)} />

          <span style={{ fontSize: 11, color: theme.textMuted, padding: '0 4px' }}>
            Sell in a {r.mesSiUlt ? MESES[r.mesSiUlt - 1].toLowerCase() : '—'} · sell out al {r.ultimaFechaSo ? fecha(r.ultimaFechaSo) : r.mesSoUlt ? MESES[r.mesSoUlt - 1].toLowerCase() : '—'} · inventario {r.inv.semana ? `semana ${r.inv.semana}` : '—'} · cartera {r.cartera.semana ? `semana ${r.cartera.semana}` : '—'}
          </span>
        </div>
      </Recuadro>
    </div>
  );
}
