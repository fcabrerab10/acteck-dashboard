// Hero narrativo · 1 por pantalla. Card inversa (negra en Claro/Marfil, elevada en Midnight).
// eyebrow · frase · sub · hasta 3 HeroStat a la derecha.
import React, { useRef } from 'react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import Monto, { CabeCtx, useCabe } from './Monto';

// `medida`: tooltip con el nombre y la fórmula oficial (src/lib/medidas.js → tooltip()).
// `monto` (número en pesos) en vez de `v`: completo y sin centavos si cabe en el hero, abreviado si no (kit/Monto.jsx).
export function HeroStat(props) {
  const { k, v, monto, sub, color, medida } = props;
  const { theme } = useTheme();
  const muted = theme.mode === 'dark' ? 'rgba(29,29,31,0.66)' : 'rgba(245,245,247,0.66)';
  return (
    <div title={medida || undefined} style={{ textAlign: 'right', minWidth: 0 }}>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em', color: muted, fontWeight: 600, whiteSpace: 'nowrap' }}>{k}</div>
      <div style={{ fontFamily: TYPO.fontRounded, fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', color: color || (theme.textOnInverse || '#F5F5F7'), lineHeight: 1.15, whiteSpace: 'nowrap' }}>{'monto' in props ? <Monto v={monto} /> : v}</div>
      {sub != null && <div style={{ fontFamily: TYPO.fontText, fontSize: 10, color: muted, whiteSpace: 'nowrap' }}>{sub}</div>}
    </div>
  );
}

export default function Hero({ eyebrow, titulo, sub, dot = true, stats = [], children, style }) {
  const { theme } = useTheme();
  const bg = theme.surfaceInverse || '#000';
  const text = theme.textOnInverse || '#F5F5F7';
  const muted = theme.mode === 'dark' ? 'rgba(29,29,31,0.66)' : 'rgba(245,245,247,0.66)';
  // Cifras completas si caben: el título puede bajar de renglón, pero las cifras no se van al renglón de abajo
  // ni se parten en dos filas por ir completas.
  const raiz = useRef(null), refTexto = useRef(null), refStats = useRef(null);
  const cabe = useCabe(raiz, { alto: false, medida: () => {
    const t = refTexto.current, s = refStats.current;
    return t && s ? [s.offsetTop >= t.offsetTop + t.offsetHeight - 1 ? 1 : 0, s.offsetHeight] : [];
  } });
  return (
    <div ref={raiz} style={{
      backgroundColor: bg, backgroundImage: `radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, ${bg} 86%, #8A90A8), ${bg} 62%)`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)', color: text, borderRadius: 18, padding: '14px 18px',
      // 2026-11-23 (iPhone Duo): flex que envuelve; si las cifras no caben junto al texto bajan a su propio renglón
      // en vez de aplastar el título a una palabra por línea.
      display: 'flex', flexWrap: 'wrap', gap: '12px 20px', alignItems: 'center',
      fontFamily: TYPO.fontText, ...style,
    }}>
      <CabeCtx.Provider value={cabe}>
      <div ref={refTexto} style={{ minWidth: 'min(100%, 300px)', flex: '1 1 300px' }}>
        <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: muted, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {dot && <span style={{ width: 7, height: 7, borderRadius: 999, background: theme.red || '#FF3B30', display: 'inline-block' }} />}
          {eyebrow}
        </span>
        <h2 style={{ fontFamily: TYPO.fontDisplay, fontSize: 20, fontWeight: 600, margin: '3px 0 2px', letterSpacing: '-0.025em', color: text, lineHeight: 1.15 }}>{titulo}</h2>
        {sub && <p style={{ color: muted, fontSize: 11.5, maxWidth: 460, lineHeight: 1.4, margin: 0 }}>{sub}</p>}
        {children}
      </div>
      {stats.length > 0 && (
        <div ref={refStats} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 20px', alignItems: 'center', justifyContent: 'flex-end', marginLeft: 'auto', maxWidth: '100%' }}>
          {stats.map((s, i) => <HeroStat key={i} {...s} />)}
        </div>
      )}
      </CabeCtx.Provider>
    </div>
  );
}
