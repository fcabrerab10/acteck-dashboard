// Navegación de la app móvil · contexto (pestaña, pila push/pop, hoja, refresco) + <Pantalla/>.
//
// <Pantalla/> es el contenedor con scroll de cada pantalla: transición push/pop (340 ms EASE),
// gesto de volver deslizando desde el borde izquierdo (touch) y deslizar para actualizar
// (touch, con el scroll arriba del todo). El padding superior deja sitio a la barra superior (☰ · lupa · campana)
// y el inferior a la barra de grupos (sólo en modo "barra"; en modo "cajón" no hay barra inferior).
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useTheme } from '../lib/themeContext';
import { EASE, DUR, reduceMotion } from '../lib/motion';

export const NavContext = createContext(null);
export const useNav = () => useContext(NavContext);

// Sección de la pantalla (color por sección, como CabeceraPantalla de la web · 2026-11-18): { titulo, grupo, color } de
// arbol.js#seccionDe. La pone <Pantalla seccion> y la lee TituloGrande para pintar el nombre de la sección en su color.
export const SeccionContext = createContext(null);
export const useSeccion = () => useContext(SeccionContext);

export const ALTO_BARRA = 56;
export const ALTO_BARRA_SUP = 44;
export const PADDING_INFERIOR = `calc(${ALTO_BARRA + 34}px + env(safe-area-inset-bottom))`;
export const PADDING_INFERIOR_SIN_BARRA = `calc(28px + env(safe-area-inset-bottom))`;
export const PADDING_SUPERIOR = `calc(env(safe-area-inset-top) + ${ALTO_BARRA_SUP + 4}px)`;

// Dirección del scroll (3.69.0): como Instagram, al bajar la barra superior se esconde y la inferior se encoge; al
// subir vuelven. Cada <Pantalla/> avisa con `acteck:movil-scroll` { dir: 'abajo' | 'arriba' } con histéresis
// (24 px hacia abajo, 10 px hacia arriba) y «arriba» siempre al llegar al inicio de la pantalla.
function vigilarScroll(el) {
  let ultimo = el.scrollTop, acum = 0, dir = 'arriba';
  const avisar = (d) => { if (d === dir) return; dir = d; window.dispatchEvent(new CustomEvent('acteck:movil-scroll', { detail: { dir: d } })); };
  const onScroll = () => {
    const y = el.scrollTop;
    const max = el.scrollHeight - el.clientHeight;
    if (y <= 8 || max < 120) { acum = 0; ultimo = y; avisar('arriba'); return; }
    if (y >= max - 2) { ultimo = y; return; } // rebote al final: no cambia nada
    const d = y - ultimo; ultimo = y;
    acum = (d > 0) === (acum > 0) ? acum + d : d;
    if (acum > 24) avisar('abajo');
    else if (acum < -10) avisar('arriba');
  };
  el.addEventListener('scroll', onScroll, { passive: true });
  return () => el.removeEventListener('scroll', onScroll);
}

const UMBRAL_REFRESCO = 72;
const ANCHO_BORDE = 24; // franja del borde izquierdo que escucha «volver» / «abrir el cajón»

export function Pantalla({ fase = 'activa', cubierta = false, puedeVolver = false, onPop, onRefrescar, onBorde = null, sinBarraInferior = false, children, style, id, seccion = null }) {
  const { theme } = useTheme();
  const ref = useRef(null);
  const scroll = useRef(null);
  const borde = useRef(null);
  const onBordeRef = useRef(onBorde); onBordeRef.current = onBorde;
  const conBorde = puedeVolver || !!onBorde;
  const [dx, setDx] = useState(0);             // arrastre de volver
  const [arrastrando, setArrastrando] = useState(false);
  const [pull, setPull] = useState(0);         // arrastre de refresco
  const [refrescando, setRefrescando] = useState(false);
  const sinAnim = reduceMotion();
  // Los refs se actualizan en el propio handler (no al render): entre touchmove y touchend puede no haber render.
  const dxRef = useRef(0);
  const pullRef = useRef(0);
  const ponDx = (v) => { dxRef.current = v; setDx(v); };
  const ponPull = (v) => { pullRef.current = v; setPull(v); };

  useEffect(() => { const el = scroll.current; return el ? vigilarScroll(el) : undefined; }, []);

  // ── Gesto del borde izquierdo: volver (pantalla empujada) o abrir el cajón (raíz, vía `onBorde`) ──
  // 2026-12-07: el `touchmove` que puede frenar el gesto (no pasivo) vivía en TODA la pantalla, así que cada
  // desplazamiento esperaba a que el código contestara antes de moverse; con la app ocupada pintando datos el dedo
  // «se trababa». Ahora sólo lo escucha una franja de 24 px pegada al borde (dentro del scroll, para que deslizar en
  // vertical sobre ella siga moviendo la pantalla); el resto de la pantalla se desplaza sin esperar a nadie.
  useEffect(() => {
    const el = borde.current; if (!el || !conBorde) return undefined;
    let st = null; let dxLocal = 0;
    const onStart = (e) => {
      const t = e.touches[0];
      st = { x: t.clientX, y: t.clientY, t0: Date.now(), ok: null }; dxLocal = 0;
    };
    const onMove = (e) => {
      if (!st) return;
      const t = e.touches[0]; const ddx = t.clientX - st.x, ddy = t.clientY - st.y;
      if (st.ok == null) { if (Math.abs(ddx) < 8 && Math.abs(ddy) < 8) return; st.ok = ddx > 0 && Math.abs(ddx) > Math.abs(ddy) * 1.2; if (st.ok && puedeVolver) setArrastrando(true); }
      if (!st.ok) return;
      if (e.cancelable) e.preventDefault();
      dxLocal = Math.max(0, ddx);
      if (puedeVolver) ponDx(dxLocal); else onBordeRef.current?.('mueve', dxLocal);
    };
    const onEnd = () => {
      if (!st) return;
      const ok = st.ok; const rapido = Date.now() - st.t0 < 300 && dxLocal > 40;
      st = null;
      if (!puedeVolver) { if (ok != null) onBordeRef.current?.('fin', ok ? dxLocal : 0, !!ok && rapido); return; }
      const w = ref.current?.clientWidth || 390;
      setArrastrando(false);
      if (ok && (dxRef.current > w / 3 || rapido)) { ponDx(w); setTimeout(() => onPop?.(), sinAnim ? 0 : DUR.exit); }
      else ponDx(0);
    };
    // Un toque sobre la franja es para lo que está debajo (un renglón, el «‹ Atrás»): se le pasa el clic.
    const onClick = (e) => {
      e.stopPropagation();
      el.style.pointerEvents = 'none';
      const bajo = document.elementFromPoint(e.clientX, e.clientY);
      el.style.pointerEvents = 'auto';
      if (!bajo || bajo === el) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(bajo.tagName)) bajo.focus();
      bajo.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY }));
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    el.addEventListener('click', onClick);
    return () => { el.removeEventListener('touchstart', onStart); el.removeEventListener('touchmove', onMove); el.removeEventListener('touchend', onEnd); el.removeEventListener('touchcancel', onEnd); el.removeEventListener('click', onClick); };
  }, [conBorde, puedeVolver, onPop, sinAnim]);

  // ── Deslizar para actualizar ──
  useEffect(() => {
    const el = scroll.current; if (!el || !onRefrescar) return undefined;
    let st = null;
    const onStart = (e) => { if (el.scrollTop > 0 || e.touches[0].clientX <= 28) { st = null; return; } st = { y: e.touches[0].clientY, ok: null }; };
    const onMove = (e) => {
      if (!st) return;
      const ddy = e.touches[0].clientY - st.y;
      if (st.ok == null) { if (Math.abs(ddy) < 8) return; st.ok = ddy > 0 && el.scrollTop <= 0; }
      if (!st.ok) return;
      if (e.cancelable) e.preventDefault();
      ponPull(Math.min(120, ddy * 0.55));
    };
    const onEnd = async () => {
      if (!st) return; const ok = st.ok; st = null;
      if (ok && pullRef.current >= UMBRAL_REFRESCO) {
        setRefrescando(true); ponPull(UMBRAL_REFRESCO * 0.7);
        try { await onRefrescar(); } finally { setRefrescando(false); ponPull(0); }
      } else ponPull(0);
    };
    // El `touchmove` no pasivo (el que puede frenar el rebote para jalar) sólo existe con el scroll arriba del todo:
    // en cuanto la pantalla baja se quita, y el desplazamiento deja de esperar al código (2026-12-07).
    let armado = false;
    const armar = () => {
      const arriba = el.scrollTop <= 0;
      if (arriba === armado) return;
      armado = arriba;
      if (arriba) el.addEventListener('touchmove', onMove, { passive: false }); else el.removeEventListener('touchmove', onMove);
    };
    armar();
    el.addEventListener('scroll', armar, { passive: true });
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => { el.removeEventListener('scroll', armar); el.removeEventListener('touchstart', onStart); el.removeEventListener('touchmove', onMove); el.removeEventListener('touchend', onEnd); el.removeEventListener('touchcancel', onEnd); };
  }, [onRefrescar]);

  // ── Transform según fase ──
  let transform = 'translateX(0)';
  if (arrastrando) transform = `translateX(${dx}px)`;
  else if (fase === 'entrando' || fase === 'saliendo' || dx > 0) transform = 'translateX(100%)';
  else if (cubierta) transform = 'translateX(-30%)';
  const transicion = arrastrando || sinAnim ? 'none' : `transform ${DUR.page}ms ${EASE}`;

  return (
    <div ref={ref} data-pantalla={id} style={{
      position: 'absolute', inset: 0, background: theme.bg, transform, transition: transicion,
      boxShadow: puedeVolver && (arrastrando || fase !== 'activa') ? '-8px 0 24px rgba(0,0,0,0.18)' : 'none',
      willChange: 'transform',
      pointerEvents: cubierta ? 'none' : 'auto', ...style,
    }}>
      {/* Velo sobre la pantalla cubierta (sustituye a filter: brightness, que costaba un repintado por frame). */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: '#000', opacity: cubierta && !arrastrando ? 0.08 : 0, transition: sinAnim ? 'none' : `opacity ${DUR.page}ms ${EASE}`, pointerEvents: 'none', zIndex: 3 }} />
      {onRefrescar && (
        <div aria-hidden style={{ position: 'absolute', top: `calc(${PADDING_SUPERIOR} + 2px)`, left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 2, opacity: pull > 8 ? Math.min(1, pull / UMBRAL_REFRESCO) : 0, transform: `translateY(${Math.max(0, pull - 28)}px)`, transition: pull === 0 ? `opacity ${DUR.state}ms ${EASE}, transform ${DUR.content}ms ${EASE}` : 'none' }}>
          <span style={{ width: 30, height: 30, borderRadius: 999, background: theme.surface, border: `1px solid ${theme.border}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: pull >= UMBRAL_REFRESCO || refrescando ? theme.accent : theme.textMuted }}>
            <RefreshCw size={15} strokeWidth={2.2} style={{ transform: refrescando ? undefined : `rotate(${pull * 3}deg)`, animation: refrescando ? 'movilGiro 0.9s linear infinite' : 'none' }} />
          </span>
        </div>
      )}
      <div ref={scroll} style={{
        position: 'absolute', inset: 0, overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehaviorY: 'contain',
        paddingTop: PADDING_SUPERIOR, paddingBottom: sinBarraInferior ? PADDING_INFERIOR_SIN_BARRA : PADDING_INFERIOR, boxSizing: 'border-box',
        transform: pull > 0 ? `translateY(${pull}px)` : 'none', transition: pull === 0 ? `transform ${DUR.content}ms ${EASE}` : 'none',
      }}>
        {conBorde && (
          <div aria-hidden style={{ position: 'sticky', top: 0, height: 0, zIndex: 4, pointerEvents: 'none' }}>
            <div ref={borde} data-borde style={{ position: 'absolute', left: 0, top: `calc(-1 * ${PADDING_SUPERIOR})`, width: ANCHO_BORDE, height: '100dvh', pointerEvents: 'auto', touchAction: 'pan-y' }} />
          </div>
        )}
        <SeccionContext.Provider value={seccion}>{children}</SeccionContext.Provider>
      </div>
    </div>
  );
}
