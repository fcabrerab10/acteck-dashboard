// ¿Pantalla táctil? (iPhone Duo abierto, iPad). Una sola definición para todo el dashboard (2026-11-11).
// Las piezas compartidas la usan para dar objetivos de 44 px y no depender de pasar el cursor.
export const esTactil = () => { try { return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch { return false; } };

// ── Un toque no deja nada «marcado» (2026-12-07) ────────────────────────────────────────────────────────────────
// Con el dedo, iOS inventa eventos de mouse después de cada toque (mouseover → mousemove → click) y NO manda el
// mouseout hasta que tocas otra cosa — y a veces nunca, si lo que tocaste se movió o se cerró. Todo lo que pinta
// «el cursor está encima» con onMouseEnter/onMouseLeave (filas del menú, renglones de tabla, botones, la estrella de
// favoritos…) se quedaba resaltado para siempre. Además, si al «pasar el cursor» aparece algo nuevo, iOS se come el
// primer toque. Aquí se frenan esos mouseover/mouseout inventados antes de que React los vea: con dedo no hay hover.
// El mouse de verdad (computadora, trackpad del iPad) sigue igual: en cuanto se mueve un puntero de tipo mouse, se suelta.
// Las gráficas de Recharts sí leen el toque (su lectura llega por mousemove, que no se frena); para que esa lectura no
// se quede pegada, al tocar FUERA de la gráfica se le avisa que el cursor salió.
let conDedo = false;
let instalada = false;
/** ¿La última interacción fue con el dedo? (para piezas que quieran saberlo sin escuchar eventos). */
export const ultimoFueDedo = () => conDedo;
export function instalarGuardiaToque() {
  if (instalada || typeof document === 'undefined' || !document.addEventListener) return;
  instalada = true;
  let ultimoSobre = null;   // último elemento que recibió un mouseover de verdad (para soltarlo al pasar a dedo)
  let grafica = null;       // gráfica de Recharts con lectura abierta por un toque
  let pasando = false;      // se está despachando un mouseout propio: no frenarlo
  const pasiva = { capture: true, passive: true };
  const salir = (el) => {
    if (!el || !el.isConnected) return;
    pasando = true;
    try { el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, cancelable: true, relatedTarget: null })); } catch { /* sin MouseEvent */ }
    pasando = false;
  };
  const aDedo = (e) => {
    if (grafica && !(e?.target instanceof Node && grafica.contains(e.target))) { const g = grafica; grafica = null; salir(g); }
    if (conDedo) return;
    // Venía con mouse y había algo resaltado: se le avisa que el cursor «salió» antes de dejar de pasar eventos.
    const el = ultimoSobre; ultimoSobre = null;
    salir(el);
    conDedo = true;
    document.documentElement.setAttribute('data-dedo', '');
  };
  const aMouse = (e) => {
    if (!conDedo || e.pointerType !== 'mouse') return;
    conDedo = false; grafica = null;
    document.documentElement.removeAttribute('data-dedo');
  };
  document.addEventListener('touchstart', aDedo, pasiva);
  document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') aDedo(e); else aMouse(e); }, pasiva);
  document.addEventListener('pointermove', aMouse, pasiva);
  document.addEventListener('mousemove', (e) => { if (conDedo) grafica = e.target?.closest?.('.recharts-wrapper') || grafica; }, pasiva);
  const frenar = (e) => {
    if (pasando) return;
    if (!conDedo) { if (e.type === 'mouseover') ultimoSobre = e.target; return; }
    e.stopPropagation();
  };
  document.addEventListener('mouseover', frenar, true);
  document.addEventListener('mouseout', frenar, true);
}
