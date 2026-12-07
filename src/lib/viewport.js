// Medida de la ventana que NO se mueve con el zoom ni con el teclado (2026-12-07).
// En iOS, `window.innerWidth/innerHeight` son el viewport VISUAL: al hacer zoom (el que mete Safari solo al tocar un
// campo con letra chica, o el de pellizco) se encogen. La app decidía con ellos si pintar la versión de celular o la
// web y qué «modo» de pantalla usar: con el zoom puesto el iPhone Duo abierto parecía un teléfono, cambiaba de versión
// a media búsqueda y volvía a cargar todo. El viewport de LAYOUT (`documentElement.clientWidth/Height`) no cambia con
// el zoom; se toma el mayor de los dos porque sin zoom coinciden y con zoom el visual siempre es el chico.
export function viewportLayout(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return { w: 0, h: 0 };
  const d = win.document && win.document.documentElement;
  const cw = Number(d && d.clientWidth) || 0, ch = Number(d && d.clientHeight) || 0;
  const iw = Number(win.innerWidth) || 0, ih = Number(win.innerHeight) || 0;
  return { w: Math.max(cw, iw), h: Math.max(ch, ih) };
}

/** Escala del zoom visual (1 = sin zoom). */
export function escalaVisual(win = typeof window !== 'undefined' ? window : null) {
  const s = Number(win && win.visualViewport && win.visualViewport.scale);
  return Number.isFinite(s) && s > 0 ? s : 1;
}

/** ¿Hay zoom puesto? Mientras lo haya no se toma ninguna decisión de diseño. */
export const conZoom = (win) => Math.abs(escalaVisual(win) - 1) > 0.02;
