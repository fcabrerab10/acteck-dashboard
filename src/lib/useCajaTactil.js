// Cajas de tabla con alto fijo en pantallas de dedo (iPhone Duo abierto, iPad · 2026-12-07).
// Una tabla con su propio desplazamiento vertical atrapa el dedo: la página no avanza hasta acabar la tabla. Con
// `html[data-tactil]`, `index.css` le quita el alto fijo a `.tabla-sku` y `.caja-alta` (la página es la que se mueve) y este hook
// marca `data-cabe` cuando la tabla cabe a lo ancho: entonces la caja deja de ser contenedor de desplazamiento
// (`overflow: clip`) y su encabezado se pega arriba de la PÁGINA. Sin dedo no hace nada.
import { useEffect, useRef } from 'react';
import { esTactil } from './tactil';

/** Filas con las que arranca una tabla larga: con dedo menos (todas van en la página, sin caja con scroll). */
export const filasIniciales = () => (esTactil() ? 40 : 120);

export function useCajaTactil(refExterno) {
  const propio = useRef(null);
  const ref = refExterno || propio;
  const estado = useRef({ el: null, ro: null });
  // Sin lista de dependencias a propósito: la caja puede no existir en el primer pintado (pantallas que arrancan
  // con «sin datos»); sólo se vuelve a enganchar cuando el elemento cambia.
  useEffect(() => {
    const e = estado.current;
    const el = ref.current;
    if (el === e.el) return;
    if (e.ro) { e.ro.disconnect(); e.ro = null; }
    e.el = el;
    if (!el || !esTactil() || typeof ResizeObserver === 'undefined') return;
    const medir = () => {
      const tabla = el.querySelector('table');
      const cabe = !!tabla && tabla.offsetWidth <= el.clientWidth + 2;
      if (cabe) el.setAttribute('data-cabe', ''); else el.removeAttribute('data-cabe');
    };
    medir();
    e.ro = new ResizeObserver(medir);
    e.ro.observe(el);
    const tabla = el.querySelector('table'); if (tabla) e.ro.observe(tabla);
  });
  useEffect(() => () => { const e = estado.current; if (e.ro) e.ro.disconnect(); e.ro = null; e.el = null; }, []);
  return ref;
}
