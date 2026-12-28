// FranjaCabina — el negocio en ocho cifras, DENTRO del recuadro de la Agenda (5.0.1 · 2026-12-08, maqueta «Cabina
// híbrida»). Estilo de la versión 5: SIN LÍNEAS (ni bordes ni divisores); separan el espacio y el tono de la superficie.
//   · Facturación = la tarjeta protagonista (inversa), con la cuota y, al pie, el otro período.
//   · Arriba lo que entra y lo que hay (Por facturar · En camino · Inventario · Sell out); abajo lo que resta y lo que
//     queda (Devoluciones · Bonificaciones · Margen en doble ancho, como escalera).
//   · Facturación, Sell out, Devoluciones y Bonificaciones SE VOLTEAN (mes ⇄ año a hoy); la marca es un botón redondo ⇄.
// El acomodo lo decide el ANCHO del contenedor (container queries en index.css, clases `cab-*`): computadora = protagonista
// a la izquierda + 4 columnas · Duo = protagonista acostada + 4 columnas · celular = 2 columnas. Una sola vista para
// web y celular. `FranjaCabinaVista` es pura (recibe `cabina` de calculo.js#armarCabina) para SSR y pruebas.
import React, { useState } from 'react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { pct, int, fechaCorta, moneyCompact } from '../../../lib/format';
import Monto, { CajaMonto } from '../../../components/kit/Monto';
import { useCabina } from './datos';
import { tonoCuota } from './calculo';
import { diaHabilDe } from '../../comercial/sellin/ritmoDiario';

const LLAVE = 'cabina_caras_v1';
const leerCaras = () => { try { return JSON.parse(localStorage.getItem(LLAVE) || '{}') || {}; } catch { return {}; } };
const RELLENO = 'rgba(120,120,128,0.12)';   // relleno terciario de iOS: sirve en claro y en oscuro
const NUM = { fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontWeight: 600, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums', lineHeight: 1.12, whiteSpace: 'nowrap', display: 'block' };
const vacio = '—';
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// Botón redondo «esta tarjeta se voltea» (la tarjeta completa es el botón; esto sólo lo avisa).
function Voltea({ a, color, fondo }) {
  return <span data-voltea={a} aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: 99, fontSize: 12, fontWeight: 700, color, background: fondo, flex: 'none' }}>⇄</span>;
}

function Tarjeta({ titulo, children, sub, onClick, voltea = null, aria }) {
  const { theme } = useTheme();
  const acento = theme.accent || '#007AFF';
  return (
    <CajaMonto as={onClick ? 'button' : 'div'} type={onClick ? 'button' : undefined} onClick={onClick} aria-label={aria} className="cab-tile"
      style={{ background: RELLENO, color: theme.text, cursor: onClick ? 'pointer' : 'default', fontFamily: TYPO.fontText }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: theme.textMuted, paddingRight: voltea ? 26 : 0 }}>{titulo}</span>
      <span className="cab-num" style={NUM}>{children}</span>
      {sub && <span style={{ fontSize: 12, color: theme.textMuted, fontVariantNumeric: 'tabular-nums', lineHeight: 1.3 }}>{sub}</span>}
      {voltea && <span style={{ position: 'absolute', top: 11, right: 11 }}><Voltea a={voltea} color={acento} fondo={`${acento}26`} /></span>}
    </CajaMonto>
  );
}

function Protagonista({ f, otra, voltea, onClick }) {
  const { theme } = useTheme();
  const base = theme.surfaceInverse || theme.text;
  const texto = theme.textOnInverse || theme.bg;
  const tenue = theme.textOnInverseMuted || `${texto}99`;
  const col = { verde: theme.green || '#34C759', azul: theme.accent || '#007AFF', naranja: theme.orange || '#FF9500', rojo: theme.red || '#FF3B30', gris: tenue }[tonoCuota(f.pct)];
  return (
    <CajaMonto as="button" type="button" onClick={onClick} className="cab-hero" aria-label={`Facturación de ${f.etiqueta}. Toca para ver ${voltea === 'anio' ? 'el año' : 'el mes'}`}
      style={{ background: `linear-gradient(150deg, color-mix(in srgb, ${base} 84%, #8a8a94), ${base} 62%)`, color: texto, fontFamily: TYPO.fontText }}>
      <span style={{ minWidth: 0 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: tenue, display: 'block' }}>Facturación · {f.etiqueta}</span>
        <span className="cab-hero-num" style={NUM}>{f.monto != null ? <Monto v={f.monto} /> : vacio}</span>
      </span>
      <span className="cab-hero-medio">
        {f.pct != null && <span style={{ display: 'block', height: 8, borderRadius: 99, background: `${texto}29`, overflow: 'hidden', margin: '12px 0 8px' }}><span style={{ display: 'block', height: '100%', width: `${Math.max(2, Math.min(100, f.pct * 100))}%`, borderRadius: 99, background: col }} /></span>}
        <span style={{ fontSize: 12, color: tenue, fontVariantNumeric: 'tabular-nums', display: 'block' }}>{f.pct != null ? <>{pct(f.pct * 100, 0)} de la cuota de <Monto v={f.cuota} chico /></> : 'sin cuota cargada'}</span>
      </span>
      <span className="cab-hero-pie">
        <span style={{ fontSize: 12, color: tenue, fontVariantNumeric: 'tabular-nums' }}>{otra.etiqueta} <b style={{ color: texto, fontWeight: 600 }}>{otra.monto != null ? moneyCompact(otra.monto) : vacio}</b>{otra.pct != null ? ` · ${pct(otra.pct * 100, 0)}` : ''}</span>
        <Voltea a={voltea} color={texto} fondo={`${texto}29`} />
      </span>
    </CajaMonto>
  );
}

function Paso({ titulo, valor }) {
  const { theme } = useTheme();
  return <span className="cab-paso" style={{ background: theme.surface }}><span style={{ fontSize: 11.5, color: theme.textMuted, display: 'block' }}>{titulo}</span><b style={{ ...NUM, fontSize: 18 }}>{valor}</b></span>;
}

export function FranjaCabinaVista({ cabina, caras = {}, onVoltear, onNavegar, ritmo = null, onDiaADia }) {
  const { theme } = useTheme();
  if (!cabina) return null;
  const c = cabina;
  const cara = (k) => (caras[k] ? 1 : 0);
  const de = (k) => (cara(k) ? c[k].anio : c[k].mes);
  const f = de('facturacion'), s = de('sellOut'), dv = de('devoluciones'), bn = de('bonificaciones');
  const ir = (pagina) => (onNavegar ? () => onNavegar(null, pagina) : undefined);
  const voltea = (k, nombre, etiqueta) => ({ onClick: () => onVoltear?.(k), voltea: cara(k) ? 'mes' : 'anio', aria: `${nombre} de ${etiqueta || ''}. Toca para ver ${cara(k) ? 'el mes' : 'el año'}` });
  const peso = (x) => (x.pct != null ? `${pct(x.pct * 100, 1)} de lo facturado bruto` : null);
  return (
    <div className="cab">
      <div className="cab-rej">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <div style={{ flex: 1, display: 'grid', minWidth: 0 }}><Protagonista f={f} otra={cara('facturacion') ? c.facturacion.mes : c.facturacion.anio} voltea={cara('facturacion') ? 'mes' : 'anio'} onClick={() => onVoltear?.('facturacion')} /></div>
          {/* Atajo a Sell in › Día a día (5.0.90): la tarjeta no cambia; el renglón va debajo porque la tarjeta completa ya es un botón. */}
          {ritmo && (
            <button type="button" onClick={onDiaADia} style={{ border: 0, borderRadius: 99, padding: '7px 14px', background: RELLENO, color: theme.textMuted, fontFamily: TYPO.fontText, fontSize: 12, fontVariantNumeric: 'tabular-nums', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, cursor: 'pointer', textAlign: 'left', minWidth: 0 }}>
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>día {ritmo.n} de {ritmo.de}{ritmo.promedio != null ? <> · {moneyCompact(ritmo.promedio)} por día</> : null}</span>
              <span style={{ color: theme.accent || '#007AFF', fontWeight: 600, whiteSpace: 'nowrap' }}>día a día →</span>
            </button>
          )}
        </div>
        <div className="cab-tiles">
          <Tarjeta titulo="Por facturar · en surtido"
            sub={c.porFacturar.monto != null ? `${int(c.porFacturar.ordenes)} órdenes de surtido abiertas` : 'falta conectar las órdenes de surtido (OS) del ERP'}>
            {c.porFacturar.monto != null ? <Monto v={c.porFacturar.monto} /> : vacio}
          </Tarjeta>
          <Tarjeta titulo="En camino" onClick={ir('inventarioGlobal')}
            sub={c.enCamino.total != null ? <>llega en {c.enCamino.etiquetaMes} <b style={{ color: theme.text, fontWeight: 600 }}><Monto v={c.enCamino.esteMes} chico /></b></> : 'sin embarques con precio'}>
            {c.enCamino.total != null ? <Monto v={c.enCamino.total} /> : vacio}
          </Tarjeta>
          <Tarjeta titulo="Inventario actual" onClick={ir('inventarioGlobal')}
            sub={c.inventario.dias != null ? `${int(c.inventario.dias)} días de inventario` : null}>
            {c.inventario.monto != null ? <Monto v={c.inventario.monto} /> : vacio}
          </Tarjeta>
          <Tarjeta titulo={`Sell out · ${s.etiqueta || 'sin dato'}`} {...voltea('sellOut', 'Sell out', s.etiqueta)}
            sub={cara('sellOut') ? 'todas las cuentas que reportan' : s.enCurso ? <>{s.enCurso.etiqueta} lleva <Monto v={s.enCurso.monto} chico /></> : 'último mes cerrado'}>
            {s.monto != null ? <Monto v={s.monto} /> : vacio}
          </Tarjeta>
          <Tarjeta titulo={`Devoluciones · ${dv.etiqueta}`} {...voltea('devoluciones', 'Devoluciones', dv.etiqueta)} sub={peso(dv)}>
            {dv.monto != null ? <Monto v={dv.monto} /> : vacio}
          </Tarjeta>
          <Tarjeta titulo={`Bonificaciones · ${bn.etiqueta}`} {...voltea('bonificaciones', 'Bonificaciones', bn.etiqueta)} sub={peso(bn)}>
            {bn.monto != null ? <Monto v={bn.monto} /> : vacio}
          </Tarjeta>
          <button type="button" onClick={ir('sellIn')} className="cab-tile cab-margen" style={{ background: RELLENO, color: theme.text, cursor: onNavegar ? 'pointer' : 'default', fontFamily: TYPO.fontText }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: theme.textMuted, display: 'block' }}>Margen · {c.margen.etiqueta}</span>
              <span className="cab-margen-num" style={NUM}>{c.margen.pct != null ? pct(c.margen.pct * 100, 1) : vacio}</span>
            </span>
            {c.margen.real != null && <Paso titulo="real, tras NC y bonif." valor={pct(c.margen.real * 100, 1)} />}
            {c.margen.previo?.pct != null && <Paso titulo={`${cap(c.margen.previo.etiqueta)} cerró en`} valor={pct(c.margen.previo.pct * 100, 1)} />}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function FranjaCabina({ onNavegar }) {
  const { theme } = useTheme();
  const { cabina, cargando, error } = useCabina();
  const [caras, setCaras] = useState(leerCaras);
  const voltear = (k) => setCaras((prev) => { const n = { ...prev, [k]: !prev[k] }; try { localStorage.setItem(LLAVE, JSON.stringify(n)); } catch { /* sin almacenamiento */ } return n; });
  if (error) return <div style={{ fontSize: 12, color: theme.red, padding: '4px 2px' }}>No se pudieron cargar las cifras del negocio.</div>;
  if (cargando || !cabina) {
    return (
      <div className="cab" role="status" aria-busy="true"><div className="cab-rej">
        <div className="kit-sk" style={{ minHeight: 120, borderRadius: 24, background: RELLENO }} />
        <div className="cab-tiles">{Array.from({ length: 7 }, (_, i) => <div key={i} className={`kit-sk${i === 6 ? ' cab-margen' : ''}`} style={{ height: 92, borderRadius: 22, background: RELLENO }} />)}</div>
      </div></div>
    );
  }
  const dh = diaHabilDe(new Date());
  const montoMes = cabina.facturacion?.mes?.monto;
  const ritmo = dh.n > 0 ? { ...dh, promedio: montoMes != null ? montoMes / dh.n : null } : null;
  const abrirDiaADia = () => window.dispatchEvent(new CustomEvent('acteck:navegar', { detail: { pagina: 'sellIn', extra: { diaADia: true } } }));
  return <FranjaCabinaVista cabina={cabina} caras={caras} onVoltear={voltear} onNavegar={onNavegar} ritmo={ritmo} onDiaADia={abrirDiaADia} />;
}
