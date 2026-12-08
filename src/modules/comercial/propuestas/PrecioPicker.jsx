// PrecioPicker — chip de precio con popover de listas (v_estrategia_precios_lista) + precio personalizado.
// r = fila del catálogo ({ precios: { lista → precio } }) · val = { listaSel, precio } · onChange(patch)
// `apilado` (armador en el iPhone Duo): el precio arriba y su lista debajo, así la columna pide la mitad de ancho;
// con precio personalizado el campo queda siempre a la mano.
// El menú de listas se pinta en `body` con posición fija (2026-12-07): dentro de la tabla lo recortaba la caja o la
// hacía deslizarse de lado, y cerca del borde de abajo se abre hacia arriba.
import CampoNumero from './CampoNumero';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { Pill, elevation, bordeFlotante, EASE, DUR } from '../../../components/kit';
import { listaColor, listaShort } from './constantes';

const fmtPx = (n) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const ANCHO_MENU = 236;

export default function PrecioPicker({ r, val, onChange, apilado = false }) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const [customEditing, setCustomEditing] = useState(false);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const listasKeys = Object.keys(r.precios || {});
  useEffect(() => {
    if (!open) return undefined;
    const fuera = (e) => { if (wrapRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return; setOpen(false); };
    const cerrar = () => setOpen(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('touchstart', fuera, { passive: true });
    window.addEventListener('scroll', cerrar, true);
    window.addEventListener('resize', cerrar);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('touchstart', fuera);
      window.removeEventListener('scroll', cerrar, true);
      window.removeEventListener('resize', cerrar);
    };
  }, [open]);
  // Dónde cabe el menú: debajo del chip si hay lugar; si no, hacia arriba. Nunca se sale por los lados.
  const alternar = () => {
    if (open) { setOpen(false); return; }
    const b = wrapRef.current?.getBoundingClientRect();
    if (b && typeof window !== 'undefined') {
      const alto = 44 + (listasKeys.length + 1) * 30;
      const left = Math.max(8, Math.min(b.left, window.innerWidth - ANCHO_MENU - 8));
      const abajo = window.innerHeight - b.bottom, arriba = b.top;
      setPos(abajo >= alto + 12 || abajo >= arriba ? { top: b.bottom + 4, left } : { bottom: window.innerHeight - b.top + 4, left });
    }
    setOpen(true);
  };
  const listaActiva = val.listaSel === '__custom' ? '__custom' : (val.listaSel && listasKeys.includes(val.listaSel) ? val.listaSel : listasKeys[0]);
  const esCustom = listaActiva === '__custom';
  const chipColor = esCustom ? (theme.orange || '#FF9500') : listaColor(listaActiva);
  const elegir = (k) => {
    if (k === '__custom') { onChange({ listaSel: '__custom' }); setCustomEditing(true); setOpen(false); return; }
    onChange({ listaSel: k, precio: r.precios[k] || 0 });
    setOpen(false); setCustomEditing(false);
  };
  const item = (k, label, precio, activo, color) => (
    <div key={k} onClick={() => elegir(k)}
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', borderRadius: 7, cursor: 'pointer', fontSize: 11.5, background: activo ? `${theme.accent || '#007AFF'}18` : 'transparent', color: theme.text, transition: `background ${DUR.state}ms ${EASE}` }}
      onMouseEnter={(e) => { if (!activo) e.currentTarget.style.background = theme.surfaceHover || 'rgba(0,0,0,0.03)'; }}
      onMouseLeave={(e) => { if (!activo) e.currentTarget.style.background = 'transparent'; }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: color, display: 'inline-block' }} />{label}</span>
      <span style={{ fontFamily: TYPO.fontDisplay, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{precio}{activo ? ' ✓' : ''}</span>
    </div>
  );
  const chip = <span style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.04em', padding: '1px 4px', borderRadius: 3, background: `${chipColor}22`, color: chipColor }}>{esCustom ? 'CUSTOM' : listaShort(listaActiva)}</span>;
  const flecha = <span style={{ fontSize: 9, color: theme.textMuted }}>▾</span>;
  const borde = `1px solid ${open ? (theme.accent || '#007AFF') : theme.border}`;
  const menu = open && pos && typeof document !== 'undefined' ? createPortal(
    <div ref={menuRef} onClick={(e) => e.stopPropagation()}
      style={{ position: 'fixed', ...pos, zIndex: 120, background: theme.surface, border: bordeFlotante(theme), borderRadius: 10, boxShadow: elevation(theme, 'flotante'), padding: 6, width: ANCHO_MENU, boxSizing: 'border-box', fontFamily: TYPO.fontText }}>
      <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: theme.textMuted, padding: '6px 10px 4px' }}>Lista para este SKU</div>
      {listasKeys.length === 0 && <div style={{ padding: '6px 10px', fontSize: 11, color: theme.textMuted }}>Sin listas de precio para este SKU</div>}
      {listasKeys.map((k) => item(k, k, fmtPx(r.precios[k]), listaActiva === k, listaColor(k)))}
      <div style={{ borderTop: `1px dashed ${theme.border}`, marginTop: 4, paddingTop: 4 }}>
        {item('__custom', 'Personalizado', 'editable', esCustom, theme.orange || '#FF9500')}
      </div>
    </div>, document.body) : null;

  if (apilado) {
    return (
      <div ref={wrapRef} style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 3 }} onClick={(e) => e.stopPropagation()}>
        {esCustom ? (
          <>
            <CampoNumero value={val.precio} decimales={2} autoFocus={customEditing} ancho={74} alto={26} onChange={(n) => onChange({ precio: n ?? 0 })} onBlur={() => setCustomEditing(false)} ariaLabel="Precio personalizado" />
            <button type="button" onClick={alternar} aria-label="Cambiar lista de precios" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, minHeight: 18, padding: '0 2px', border: 0, background: 'transparent', cursor: 'pointer' }}>{chip}{flecha}</button>
          </>
        ) : (
          <button type="button" onClick={alternar}
            style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, minHeight: 34, padding: '3px 7px', borderRadius: 7, background: theme.surfaceHover || 'rgba(0,0,0,0.03)', border: borde, cursor: 'pointer', fontFamily: TYPO.fontDisplay, color: theme.text, transition: `border-color ${DUR.state}ms ${EASE}` }}>
            <span style={{ fontWeight: 600, fontSize: 11.5, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{fmtPx(val.precio)}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{chip}{flecha}</span>
          </button>
        )}
        {menu}
      </div>
    );
  }
  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-block' }} onClick={(e) => e.stopPropagation()}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <button type="button" onClick={alternar}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 24, padding: '0 7px 0 8px', borderRadius: 7, background: theme.surfaceHover || 'rgba(0,0,0,0.03)', border: borde, cursor: 'pointer', fontFamily: TYPO.fontDisplay, color: theme.text, transition: `border-color ${DUR.state}ms ${EASE}` }}>
          <span style={{ fontWeight: 600, fontSize: 11.5, fontVariantNumeric: 'tabular-nums' }}>{fmtPx(val.precio)}</span>
          {chip}
          {flecha}
        </button>
        {esCustom && customEditing && (
          <CampoNumero value={val.precio} decimales={2} autoFocus ancho={78} onChange={(n) => onChange({ precio: n ?? 0 })} onBlur={() => setCustomEditing(false)} ariaLabel="Precio personalizado" />
        )}
        {esCustom && !customEditing && <Pill tone="orange" size="xs" onClick={() => setCustomEditing(true)} style={{ cursor: 'pointer' }}>editar</Pill>}
      </div>
      {menu}
    </div>
  );
}
