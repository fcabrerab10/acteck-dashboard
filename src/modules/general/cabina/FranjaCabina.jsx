// FranjaCabina — el negocio en seis cifras, arriba de la Agenda (5.0.0 · 2026-12-08). Una sola vista para web y
// celular (`movil`): Facturación · Por facturar · En camino · Inventario actual · Sell out · Margen.
// Facturación y Sell out SE VOLTEAN con un toque entre el mes y el año a hoy; la marca que lo avisa va al pie de la
// tarjeta (dos puntos + pastilla «⇄ Año»), nunca encima del título. Las demás abren su pestaña.
// `FranjaCabinaVista` es pura (recibe `cabina` de calculo.js#armarCabina) para SSR y pruebas.
import React, { useState } from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { pct, int, fechaCorta } from '../../../lib/format';
import { elevation } from '../../../lib/elevation';
import Monto, { CajaMonto } from '../../../components/kit/Monto';
import { useCabina } from './datos';
import { tonoCuota } from './calculo';

const LLAVE = 'cabina_caras_v1';
const leerCaras = () => { try { return JSON.parse(localStorage.getItem(LLAVE) || '{}') || {}; } catch { return {}; } };

function Tarjeta({ titulo, children, sub, principal = false, onClick, pie = null, ancho = false, movil = false, aria }) {
  const { theme } = useTheme();
  const fondo = principal ? (theme.surfaceInverse || theme.text) : theme.surface;
  const texto = principal ? (theme.textOnInverse || theme.bg) : theme.text;
  const tenue = principal ? (theme.textOnInverseMuted || `${texto}99`) : theme.textMuted;
  return (
    <CajaMonto as={onClick ? 'button' : 'div'} type={onClick ? 'button' : undefined} onClick={onClick} aria-label={aria}
      style={{ gridColumn: ancho ? '1 / -1' : undefined, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, textAlign: 'left', padding: movil ? '11px 12px 10px' : '12px 14px 11px', borderRadius: 16,
        border: principal ? 0 : `1px solid ${theme.border}`, background: fondo, color: texto, cursor: onClick ? 'pointer' : 'default', fontFamily: TYPO.fontText, boxShadow: elevation(theme, 'tarjeta') }}>
      <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: tenue }}>{titulo}</span>
      <span style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: movil ? 20 : 22, fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', lineHeight: 1.12, whiteSpace: 'nowrap' }}>{children}</span>
      {sub && <span style={{ fontSize: 11.5, color: tenue, fontVariantNumeric: 'tabular-nums', lineHeight: 1.3 }}>{sub}</span>}
      {pie}
    </CajaMonto>
  );
}

// Marca de «esta tarjeta se voltea»: dos puntos (cuál cara está a la vista) + pastilla con la otra cara.
function PieVoltea({ cara, otra, principal }) {
  const { theme } = useTheme();
  const base = principal ? (theme.textOnInverse || theme.bg) : theme.text;
  const acento = theme.accent || '#007AFF';
  const punto = (on) => ({ width: 5, height: 5, borderRadius: 99, background: base, opacity: on ? 0.9 : 0.25 });
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}>
      <i style={punto(cara === 0)} /><i style={punto(cara === 1)} />
      <span style={{ marginLeft: 'auto', fontFamily: TYPO.fontDisplay, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.06em', padding: '2px 7px', borderRadius: 99, background: `${acento}29`, color: acento, textTransform: 'uppercase' }}>⇄ {otra}</span>
    </span>
  );
}

function BarraCuota({ p, principal }) {
  const { theme } = useTheme();
  const col = { verde: theme.green || '#34C759', azul: theme.accent || '#007AFF', naranja: theme.orange || '#FF9500', rojo: theme.red || '#FF3B30', gris: theme.textMuted }[tonoCuota(p)];
  return <span style={{ display: 'block', height: 5, borderRadius: 99, background: principal ? `${theme.textOnInverse || theme.bg}26` : theme.border, overflow: 'hidden', margin: '3px 0 1px' }}><span style={{ display: 'block', height: '100%', width: `${Math.max(2, Math.min(100, (p || 0) * 100))}%`, background: col, borderRadius: 99, transition: 'width 220ms ease' }} /></span>;
}

const vacio = '—';
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function FranjaCabinaVista({ cabina, caras = {}, onVoltear, onNavegar, movil = false }) {
  if (!cabina) return null;
  const c = cabina;
  const caraF = caras.facturacion ? 1 : 0, caraS = caras.sellOut ? 1 : 0;
  const f = caraF ? c.facturacion.anio : c.facturacion.mes;
  const s = caraS ? c.sellOut.anio : c.sellOut.mes;
  const ir = (pagina) => (onNavegar ? () => onNavegar(null, pagina) : undefined);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: movil ? 'repeat(2, minmax(0, 1fr))' : 'repeat(6, minmax(0, 1fr))', gap: movil ? 8 : 10 }}>
      <Tarjeta principal ancho={movil} movil={movil} titulo={`Facturación · ${f.etiqueta}`} onClick={() => onVoltear?.('facturacion')} aria={`Facturación de ${f.etiqueta}. Toca para ver ${caraF ? 'el mes' : 'el año'}`}
        sub={f.pct != null ? <>{pct(f.pct * 100, 0)} de la cuota de <Monto v={f.cuota} chico /> · venta neta</> : 'sin cuota cargada'}
        pie={<PieVoltea cara={caraF} otra={caraF ? 'mes' : 'año'} principal />}>
        {f.monto != null ? <Monto v={f.monto} /> : vacio}
        {f.pct != null && <BarraCuota p={f.pct} principal />}
      </Tarjeta>
      <Tarjeta movil={movil} titulo="Por facturar · en surtido" onClick={ir('inventarioGlobal')}
        sub={c.porFacturar.monto != null ? `a costo · ${int(c.porFacturar.productos)} productos apartados` : 'sin dato'}>
        {c.porFacturar.monto != null ? <Monto v={c.porFacturar.monto} /> : vacio}
      </Tarjeta>
      <Tarjeta movil={movil} titulo="En camino" onClick={ir('inventarioGlobal')}
        sub={c.enCamino.total != null ? <>llega en {c.enCamino.etiquetaMes} <b style={{ color: 'inherit', fontWeight: 600 }}><Monto v={c.enCamino.esteMes} chico /></b>{c.enCamino.proximo ? ` · siguiente ${fechaCorta(c.enCamino.proximo)}` : ''}</> : 'sin embarques con precio'}>
        {c.enCamino.total != null ? <Monto v={c.enCamino.total} /> : vacio}
      </Tarjeta>
      <Tarjeta movil={movil} titulo="Inventario actual" onClick={ir('inventarioGlobal')}
        sub={c.inventario.dias != null ? `${int(c.inventario.dias)} días de inventario` : null}>
        {c.inventario.monto != null ? <Monto v={c.inventario.monto} /> : vacio}
      </Tarjeta>
      <Tarjeta movil={movil} titulo={`Sell out · ${s.etiqueta || 'sin dato'}`} onClick={() => onVoltear?.('sellOut')} aria={`Sell out de ${s.etiqueta || ''}. Toca para ver ${caraS ? 'el mes' : 'el año'}`}
        sub={caraS ? 'todas las cuentas que reportan' : s.enCurso ? <>{s.enCurso.etiqueta} lleva <Monto v={s.enCurso.monto} chico /></> : 'último mes cerrado'}
        pie={<PieVoltea cara={caraS} otra={caraS ? 'mes' : 'año'} />}>
        {s.monto != null ? <Monto v={s.monto} /> : vacio}
      </Tarjeta>
      <Tarjeta ancho={movil} movil={movil} titulo={`Margen · ${c.margen.etiqueta}`} onClick={ir('sellIn')}
        sub={<>{c.margen.real != null ? `real ${pct(c.margen.real * 100, 1)} tras NC y bonif.` : ''}{c.margen.previo?.pct != null ? `${c.margen.real != null ? ' · ' : ''}${cap(c.margen.previo.etiqueta)} cerró en ${pct(c.margen.previo.pct * 100, 1)}` : ''}</>}>
        {c.margen.pct != null ? pct(c.margen.pct * 100, 1) : vacio}
      </Tarjeta>
    </div>
  );
}

export default function FranjaCabina({ onNavegar, movil = false }) {
  const { theme } = useTheme();
  const { cabina, cargando, error } = useCabina();
  const [caras, setCaras] = useState(leerCaras);
  const voltear = (k) => setCaras((prev) => { const n = { ...prev, [k]: !prev[k] }; try { localStorage.setItem(LLAVE, JSON.stringify(n)); } catch { /* sin almacenamiento */ } return n; });
  if (error) return <div style={{ fontSize: 12, color: theme.red, padding: '4px 2px' }}>No se pudieron cargar las cifras del negocio.</div>;
  if (cargando || !cabina) {
    return (
      <div role="status" aria-busy="true" style={{ display: 'grid', gridTemplateColumns: movil ? 'repeat(2, minmax(0, 1fr))' : 'repeat(6, minmax(0, 1fr))', gap: movil ? 8 : 10 }}>
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="kit-sk" style={{ height: movil ? 78 : 92, borderRadius: 16, background: theme.surface, border: `1px solid ${theme.border}` }} />)}
      </div>
    );
  }
  return <FranjaCabinaVista cabina={cabina} caras={caras} onVoltear={voltear} onNavegar={onNavegar} movil={movil} />;
}
