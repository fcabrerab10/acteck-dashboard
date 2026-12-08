// Resaltado del ítem activo en los menús · "A · Vidrio" (aprobado 2026-09-11).
//
// UNA sola pastilla de vidrio esmerilado detrás del elemento activo, que se DESLIZA a su nueva posición
// en DUR.state (220 ms) con EASE. Sin color de acento: el texto y el icono se quedan en theme.text con
// peso 600, para no competir con las pills de estado ni con los heros negros.
//
//   const res = useResaltadoDeslizante(activoKey, { radio: 999, plano: false });
//   <div ref={res.refContenedor} style={{ position: 'relative', … }}>
//     {res.pastilla}
//     {items.map((i) => <button key={i.id} ref={res.refItem(i.id)} style={{ position: 'relative', … }} />)}
//   </div>
//
// Cómo se coloca (2026-12-07): la posición sale de offsetLeft/offsetTop del ítem activo hasta el contenedor
// (no de getBoundingClientRect: los offsets no se enteran de transforms ni de animaciones de entrada) y se
// ESCRIBE directo en el elemento, sin pasar por el estado de React. Sólo se desliza cuando cambia el ítem
// activo; si lo que cambia es el acomodo (la barra se encoge, un grupo se abre arriba, el menú se colapsa,
// gira la pantalla) la pastilla va pegada a su ítem cuadro a cuadro, sin transición propia: antes perseguía
// al ítem con 220 ms de retraso y quedaba chueca a media animación. Con prefers-reduced-motion no se desliza.
//
// Cuando no se puede deslizar (listas virtualizadas, hojas con varios contenedores, filas sueltas) se usa
// el mismo estilo estático: estiloVidrio(theme, { plano }).
//   · plano: superficies blancas planas (sidebar iPad, cajón claro, listas de la hoja) donde el vidrio
//     translúcido casi no contrasta → fondo rgba(0,0,0,.05) con las mismas luces internas.
//   · oscuro: chrome siempre oscuro (barra apple.com) aunque el tema sea Claro.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { EASE, DUR, reduceMotion } from '../../lib/motion';

// Copia local de esMidnight (comun.jsx importa este archivo: se evita la dependencia circular).
const esMidnight = (theme) => theme?.key === 'midnight' || theme?.mode === 'dark';

const SOMBRA_CLARO = 'inset 0 0 0 .5px rgba(255,255,255,.7), inset 0 1px 0 rgba(255,255,255,.9), 0 1px 2px rgba(0,0,0,.06), 0 4px 12px rgba(0,0,0,.08)';
const SOMBRA_OSCURO = 'inset 0 0 0 .5px rgba(255,255,255,.18), inset 0 1px 0 rgba(255,255,255,.22), 0 1px 2px rgba(0,0,0,.4), 0 6px 16px rgba(0,0,0,.45)';
const BLUR = 'blur(14px) saturate(160%)';

/** Estilo de la pastilla de vidrio (mockup A). `plano` para superficies blancas planas; `oscuro` fuerza la variante oscura. */
export function estiloVidrio(theme, { plano = false, oscuro = false, radio } = {}) {
  const dark = oscuro || esMidnight(theme);
  return {
    background: dark ? 'rgba(255,255,255,.12)' : plano ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.55)',
    backdropFilter: BLUR,
    WebkitBackdropFilter: BLUR,
    boxShadow: dark ? SOMBRA_OSCURO : SOMBRA_CLARO,
    ...(radio != null ? { borderRadius: radio } : null),
  };
}

// La curva de iOS (EASE) en JS: el deslizamiento se interpola a mano para poder corregir el destino en cada cuadro.
function curvaBezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const fx = (t) => ((ax * t + bx) * t + cx) * t;
  const fy = (t) => ((ay * t + by) * t + cy) * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let a = 0, b = 1, t = x;
    for (let i = 0; i < 18; i++) { t = (a + b) / 2; if (fx(t) < x) a = t; else b = t; }
    return fy(t);
  };
}
const curva = curvaBezier(0.32, 0.72, 0, 1);
const QUE_MUEVE = /width|height|padding|margin|grid|flex|gap|transform|inset|left|right|top|bottom|font|all/;
const SEGUIR_MS = 480;   // lo que dura la transición de acomodo más larga del chrome (DUR.page 340) + margen

/** Caja del ítem dentro del contenedor (coordenadas de contenido, sin transforms). null si no se puede pintar. */
export function medirCaja(cont, el, inset = 0) {
  if (!cont || !el || !el.isConnected) return null;
  const w = el.offsetWidth, h = el.offsetHeight;
  if (!w || !h) return null;
  let x = 0, y = 0, n = el, ok = false;
  for (let i = 0; n && i < 16; i++) {
    x += n.offsetLeft; y += n.offsetTop;
    const p = n.offsetParent;
    if (p === cont) { ok = true; break; }
    if (!p || !cont.contains(p)) break;
    x += (p.clientLeft || 0) - (p.scrollLeft || 0); y += (p.clientTop || 0) - (p.scrollTop || 0);
    n = p;
  }
  if (!ok) {
    // El contenedor no es el ancestro posicionado del ítem: se mide por rectángulos (como antes).
    const c = cont.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    x = Math.round(r.left - c.left - (cont.clientLeft || 0) + cont.scrollLeft);
    y = Math.round(r.top - c.top - (cont.clientTop || 0) + cont.scrollTop);
  }
  return { x: x + inset, y: y + inset, w: w - inset * 2, h: h - inset * 2 };
}

/**
 * Pastilla única que se desliza al ítem activo.
 * @param activoKey clave del ítem activo (la misma que se pasó a refItem); null = sin pastilla.
 * @param opts { theme, radio, plano, oscuro, inset, deps }
 * @returns { refContenedor, refItem, pastilla, remedir }
 */
export function useResaltadoDeslizante(activoKey, opts = {}) {
  const { theme, radio = 999, plano = false, oscuro = false, inset = 0, deps } = opts;
  const refContenedor = useRef(null);
  const refPastilla = useRef(null);
  const elementos = useRef(new Map());   // key → elemento
  const callbacks = useRef(new Map());   // key → ref callback memoizado
  // pintada = la caja que está dibujada ahora · desde/t0 = deslizamiento en curso · hasta = hasta cuándo seguir el acomodo
  const est = useRef({ key: undefined, pintada: null, desde: null, t0: 0, hasta: 0, raf: 0 });
  const keyRef = useRef(activoKey);
  keyRef.current = activoKey;

  const medir = useCallback(() => {
    const k = keyRef.current;
    return medirCaja(refContenedor.current, k != null ? elementos.current.get(k) : null, inset);
  }, [inset]);

  const escribir = useCallback((c) => {
    const p = refPastilla.current;
    est.current.pintada = c;
    if (!p) return;
    if (!c) { p.style.opacity = '0'; return; }
    p.style.transform = `translate3d(${c.x}px, ${c.y}px, 0)`;
    p.style.width = `${c.w}px`;
    p.style.height = `${c.h}px`;
    p.style.opacity = '1';
  }, []);

  // Un cuadro: mide el destino y pinta (interpolando si hay deslizamiento en curso). Sigue mientras haga falta.
  const paso = useCallback((ahora) => {
    const s = est.current;
    s.raf = 0;
    const destino = medir();
    let c = destino;
    if (destino && s.desde && ahora < s.t0 + DUR.state) {
      const k = curva((ahora - s.t0) / DUR.state), d = s.desde;
      c = { x: d.x + (destino.x - d.x) * k, y: d.y + (destino.y - d.y) * k, w: d.w + (destino.w - d.w) * k, h: d.h + (destino.h - d.h) * k };
    } else s.desde = null;
    escribir(c);
    if ((s.desde || ahora < s.hasta) && typeof requestAnimationFrame !== 'undefined') s.raf = requestAnimationFrame(paso);
  }, [medir, escribir]);

  // Pega la pastilla a su ítem YA y la sigue un rato (transiciones de acomodo que mueven al ítem sin avisar).
  const seguir = useCallback((ms = SEGUIR_MS) => {
    const s = est.current;
    const ahora = typeof performance !== 'undefined' ? performance.now() : Date.now();
    s.hasta = Math.max(s.hasta, ahora + ms);
    if (!s.desde) escribir(medir());
    if (!s.raf && typeof requestAnimationFrame !== 'undefined') s.raf = requestAnimationFrame(paso);
  }, [medir, escribir, paso]);

  const refItem = useCallback((key) => {
    let cb = callbacks.current.get(key);
    if (!cb) {
      cb = (el) => { if (el) elementos.current.set(key, el); else elementos.current.delete(key); };
      callbacks.current.set(key, cb);
    }
    return cb;
  }, []);

  // Cambio de ítem activo → se desliza desde donde está pintada. Cambio de acomodo (deps) → salta y sigue.
  useLayoutEffect(() => {
    const s = est.current;
    const cambio = s.key !== activoKey;
    s.key = activoKey;
    const destino = medir();
    if (cambio && s.pintada && destino && !reduceMotion()) {
      s.desde = s.pintada;
      s.t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    } else if (cambio) s.desde = null;
    seguir();
  }, [activoKey, deps, medir, seguir]);

  // Tamaño del contenedor y del ítem activo · transiciones dentro del contenedor · ventana · fuentes.
  useEffect(() => {
    const cont = refContenedor.current;
    if (!cont) return undefined;
    const el = activoKey != null ? elementos.current.get(activoKey) : null;
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => seguir(160));
      ro.observe(cont);
      if (el) ro.observe(el);
    }
    const onTrans = (e) => { if (!e.propertyName || QUE_MUEVE.test(e.propertyName)) seguir(); };
    const onAnim = () => seguir(700);
    const onVentana = () => seguir(160);
    cont.addEventListener('transitionrun', onTrans);
    cont.addEventListener('animationstart', onAnim);
    window.addEventListener('resize', onVentana);
    window.addEventListener('orientationchange', onVentana);
    document.fonts?.ready?.then(() => seguir(160)).catch(() => {});
    return () => {
      ro?.disconnect();
      cont.removeEventListener('transitionrun', onTrans);
      cont.removeEventListener('animationstart', onAnim);
      window.removeEventListener('resize', onVentana);
      window.removeEventListener('orientationchange', onVentana);
    };
  }, [seguir, activoKey]);

  useEffect(() => () => { const s = est.current; if (s.raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(s.raf); s.raf = 0; }, []);

  // Si React vuelve a montar el <span>, recupera la caja pintada.
  const refSpan = useCallback((el) => {
    refPastilla.current = el;
    if (el && est.current.pintada) escribir(est.current.pintada);
  }, [escribir]);

  // Posición, tamaño y opacidad NO van en el style de React: los escribe `escribir` y React no los pisa.
  const pastilla = useMemo(() => (
    <span aria-hidden data-resaltado ref={refSpan} style={{
      position: 'absolute', left: 0, top: 0, width: 0, height: 0, opacity: 0, zIndex: 0, pointerEvents: 'none', borderRadius: radio,
      ...estiloVidrio(theme, { plano, oscuro }),
      transition: `opacity ${DUR.state}ms ${EASE}`,
      willChange: 'transform, width, height',
    }} />
  ), [theme, radio, plano, oscuro, refSpan]);

  return { refContenedor, refItem, pastilla, remedir: seguir };
}

export default useResaltadoDeslizante;
