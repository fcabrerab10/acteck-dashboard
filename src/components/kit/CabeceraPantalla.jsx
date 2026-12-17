// Cabecera común de pantalla (2026-11-11 · diseño D + color por sección). La pinta PaginaContenido arriba de cada
// pantalla web: sección en su color · título grande · a la derecha lo que la pantalla mande (frescura, exportar,
// botón principal). Una pantalla manda sus controles con <AccionesCabecera>…</AccionesCabecera> (portal al hueco
// de la derecha) y, si quiere una fila de filtros pegada arriba, con <ControlesCabecera>…</ControlesCabecera>.
import React, { createContext, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';

const Ctx = createContext(null);

export function ProveedorCabecera({ children }) {
  const [huecos, setHuecos] = useState({ acciones: null, controles: null });
  return <Ctx.Provider value={{ huecos, setHuecos }}>{children}</Ctx.Provider>;
}

function Portal({ donde, children }) {
  const ctx = useContext(Ctx);
  const el = ctx?.huecos?.[donde];
  if (!ctx) return <>{children}</>;          // sin cabecera (panel múltiple, celular): se pinta donde está
  return el ? createPortal(children, el) : null;
}
// ¿Hay cabecera común arriba? (false en paneles múltiples, celular, SSR suelto o embebida en Inicio: ahí los
// controles se pintan en su lugar de siempre). Sirve para quitar estilos «inversos» de lo que sube del Hero.
export function useEnCabecera() { return !!useContext(Ctx); }
export const AccionesCabecera = ({ children }) => <Portal donde="acciones">{children}</Portal>;
export const ControlesCabecera = ({ children }) => <Portal donde="controles">{children}</Portal>;

export default function CabeceraPantalla({ seccion }) {
  const { theme } = useTheme();
  const ctx = useContext(Ctx);
  const [acc, setAcc] = useState(null);
  const [con, setCon] = useState(null);
  useEffect(() => { ctx?.setHuecos({ acciones: acc, controles: con }); }, [acc, con]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!seccion) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10, fontFamily: TYPO.fontText }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          {seccion.grupo && <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 12, fontWeight: 600, color: seccion.color }}>{String(seccion.grupo)[0] + String(seccion.grupo).slice(1).toLowerCase()}</div>}
          <h1 style={{ margin: 0, fontFamily: TYPO.fontDisplay, fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.1, color: theme.text }}>{seccion.titulo}</h1>
        </div>
        <div ref={setAcc} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end', minWidth: 0, maxWidth: '100%', paddingRight: 'var(--hueco-avatar, 0px)' }} />
      </div>
      <div ref={setCon} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0, maxWidth: '100%', position: 'sticky', top: 0, zIndex: 3 }} />
    </div>
  );
}
