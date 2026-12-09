// Panel · contenedor de sección (radio 12, hairline) con título, meta y acciones; plegable opcional.
// `elevable`: al pasar el cursor toma la sombra ELEV.hover (para paneles clicables o destacados).
// `onToggle(abierto)`: avisa al padre al plegar/desplegar (para montar contenido pesado sólo al abrir).
import React, { useContext, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { EASE, DUR } from '../../lib/motion';
import { elevation } from '../../lib/elevation';
import { esTactil } from '../../lib/tactil';
import { CabeCtx, useCabe } from './Monto';

/** Estilo v5 (2026-12-09): dentro de `<SinLineasCtx.Provider value>` los paneles van sin borde, sin sombra y sin raya
 * bajo el título: relleno suave y radio 22. La pantalla rehecha envuelve su contenido; el resto del dashboard no cambia. */
export const SinLineasCtx = React.createContext(false);

export default function Panel({ titulo, meta, acciones, children, plegable = false, abiertoInicial = true, elevable = false, padding = 'var(--dens-panel-pad, 10px 12px)', style, id, onToggle }) {
  const { theme } = useTheme();
  const sinLineas = useContext(SinLineasCtx);
  const [abierto, setAbierto] = useState(abiertoInicial);
  const [hover, setHover] = useState(false);
  const open = plegable ? abierto : true;
  // `meta` puede traer <Monto v={n} />: completo y sin centavos si cabe en la cabecera, abreviado si no (kit/Monto.jsx).
  const refCab = useRef(null);
  const cabeMeta = useCabe(refCab);
  const alternar = () => { const n = !abierto; setAbierto(n); onToggle?.(n); };
  return (
    <div id={id} onMouseEnter={elevable ? () => setHover(true) : undefined} onMouseLeave={elevable ? () => setHover(false) : undefined}
      style={{ ...(sinLineas ? { background: 'rgba(120,120,128,0.12)', border: 0, borderRadius: 22 } : { background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 16 }), fontFamily: TYPO.fontText,
        boxShadow: sinLineas ? 'none' : elevation(theme, elevable && hover ? 'hover' : 'tarjeta'), transition: `box-shadow ${DUR.state}ms ${EASE}`, ...style }}>
      {(titulo || acciones) && (
        <div ref={refCab} onClick={plegable ? alternar : undefined}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, padding: '10px 12px', cursor: plegable ? 'pointer' : 'default', borderBottom: open && children && !sinLineas ? `1px solid ${theme.border}` : 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 auto' }}>
            {plegable && <ChevronDown size={13} style={{ color: theme.textMuted, transform: open ? 'rotate(0)' : 'rotate(-90deg)', transition: `transform ${DUR.state}ms ${EASE}` }} />}
            <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 12.5, fontWeight: 600, letterSpacing: '-0.01em', color: theme.text, whiteSpace: 'nowrap' }}>{titulo}</span>
            {meta && <span style={{ fontSize: 10.5, color: theme.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><CabeCtx.Provider value={cabeMeta}>{meta}</CabeCtx.Provider></span>}
          </div>
          {/* 2026-11-23: las acciones envuelven y bajan de renglón si no caben (antes se salían de la tarjeta en pantallas angostas). */}
          {acciones && <div onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', marginLeft: 'auto', minWidth: 0, maxWidth: '100%' }}>{acciones}</div>}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: open ? '1fr' : '0fr', transition: `grid-template-rows ${DUR.content}ms ${EASE}` }}>
        {/* Con dedo `clip` (no crea contenedor de desplazamiento): el encabezado de una tabla de adentro se pega a la página.
            Como `clip` no pone el mínimo en 0 (lo hacía `hidden`), la columna y el mínimo van explícitos: sin ellos el
            contenido ancho ensanchaba el panel en vez de caber en él. */}
        <div style={{ overflow: esTactil() ? 'clip' : 'hidden', minHeight: 0, minWidth: 0 }}><div style={{ padding }}>{children}</div></div>
      </div>
    </div>
  );
}
