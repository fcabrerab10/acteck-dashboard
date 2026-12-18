// PuertaCarga — mantiene la pantalla de carga hasta que la pantalla terminó de traer TODO (2026-12-01).
// Fernando: «hay veces que se traba a la hora de cargar; prefiero que si aún no ha cargado completo se siga mostrando
// la pestaña de carga». Antes cada pantalla se pintaba por pedazos (una consulta, re-render pesado, otra consulta…)
// y esos saltos se veían. Ahora la pantalla se monta DEBAJO de la silueta, invisible, hace ahí sus consultas y sus
// re-renders, y se descubre con un fundido cuando ya no queda ninguna primera carga en vuelo.
//   · «Primera carga» = consulta de React Query sin dato todavía (o invalidada). Los refrescos en segundo plano de
//     algo que ya está en caché NO cuentan: una pestaña ya visitada abre en ~0.15 s.
//   · Tampoco abre mientras la pantalla siga pintando su propia silueta por dentro (las que no pasan por la caché).
//   · `calma` ms seguidos sin cargas (cubre consultas encadenadas) y `tope` de seguridad para no quedarse colgada.
//   · La silueta vive FUERA del Suspense: no se reinicia entre «bajando el código» y «bajando los datos».
// Uso: <PuertaCarga key={clave} fallback={<Cargando pantalla={p} />}>{pantalla lazy}</PuertaCarga>
//
// 2026-12-07 (Fernando en el Duo: «las pestañas de carga no funcionan»). Medido: una pantalla YA visitada tardaba
// 0.5–0.75 s en verse (espera fija + calma + fundido) y en ese rato no había nada en pantalla; y cuando sí tocaba
// esperar, la silueta salía a medio armar y al abrir se quitaba de golpe mientras el contenido arrancaba de negro.
//   · Abre AL INSTANTE (sin fundido, sin silueta) si al montar no hay nada cargando: se revisa en el mismo commit
//     (el efecto de <Aviso/> corre después de los de la pantalla) y otra vez dos cuadros después.
//   · Si hay que esperar, la silueta se ve casi de inmediato (`espera` 70 ms) y al abrir se CRUZA con el contenido:
//     la silueta se desvanece encima mientras el contenido aparece debajo. Nunca hay un cuadro en negro.
import React, { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { queryClient } from '../../lib/queryClient';

const sinDato = (q) => q.state.data === undefined || q.state.isInvalidated;
const FUNDIDO_MS = 220;
const ahoraMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function Aviso({ onListo }) { useEffect(() => { onListo(); }, []); return null; } // eslint-disable-line react-hooks/exhaustive-deps

export default function PuertaCarga({ fallback, children, calma = 100, tope = 12000, topeSueltos = 4000, alto: altoProp = 'calc(100dvh - 170px)', espera = 70 }) {
  // Alto REAL que queda en pantalla (2026-12-18): en la web la silueta llega hasta el pie del área de contenido, sea
  // laptop, Duo en horizontal o en vertical (antes restaba 170 px fijos y se quedaba a tres cuartos de la pantalla).
  const raizRef = useRef(null);
  const [altoMedido, setAltoMedido] = useState(null);
  useLayoutEffect(() => {
    const el = raizRef.current, sc = el?.closest?.('[data-scroll-principal]');
    if (!el || !sc) return undefined;
    const medir = () => { const h = Math.round(sc.getBoundingClientRect().bottom - el.getBoundingClientRect().top - sc.scrollTop * 0 - 8); if (h > 200) setAltoMedido(h); };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);
  const alto = altoMedido != null ? `${altoMedido}px` : altoProp;
  // cerrada → (directa | fundido) → abierta.  directa = abrió sin que la silueta llegara a verse.
  const [estado, setEstado] = useState('cerrada');
  const ref = useRef(null), montada = useRef(false), t0 = useRef(ahoraMs()), hecho = useRef(false);
  // Cuándo entró la silueta al DOM: desde ahí cuenta su `espera` (el primer render puede tardar bastante más que eso
  // si la pantalla es pesada, y en ese rato la silueta todavía no existe).
  const enDom = useRef(null);
  useLayoutEffect(() => { enDom.current = ahoraMs(); }, []);

  // ¿La pantalla ya no está trabajando? Montó, no hay primeras cargas en vuelo (el cliente explícito: funciona también
  // sin proveedor, en las pruebas SSR), adentro no queda su propia silueta de página (aria-busy · .kit-silueta), ni una
  // segunda tanda marcada con data-cargando, ni —en los primeros `topeSueltos` ms— esqueletos sueltos (.kit-sk).
  const libre = useCallback(() => {
    if (!montada.current) return false;
    if (queryClient.isFetching({ predicate: sinDato }) > 0) return false;
    const el = ref.current;
    if (el?.querySelector('[aria-busy="true"], [data-cargando], .kit-silueta')) return false;
    if (ahoraMs() - t0.current < topeSueltos && el?.querySelector('.kit-sk')) return false;
    return true;
  }, [topeSueltos]);

  const abrir = useCallback(() => {
    if (hecho.current) return;
    hecho.current = true;
    // Si la silueta todavía no se alcanzó a ver, se abre en seco; si ya estaba en pantalla, se cruza con el contenido.
    setEstado(enDom.current == null || ahoraMs() - enDom.current <= espera + 50 ? 'directa' : 'fundido');
  }, [espera]);

  // La pantalla terminó de montar (y sus efectos ya corrieron): si no hay nada cargando, se abre en este mismo commit.
  const alMontar = useCallback(() => {
    montada.current = true;
    if (libre()) { abrir(); return; }
    // Pantallas que cargan sin la caché de React Query pintan su silueta un instante aunque el dato ya esté en memoria:
    // dos cuadros después ya se sabe si de verdad hay que esperar.
    if (typeof requestAnimationFrame === 'undefined') return;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!hecho.current && libre()) abrir(); }));
  }, [libre, abrir]);

  // Mientras siga cerrada: abre tras `calma` ms seguidos sin trabajo (cubre consultas encadenadas); `tope` de seguridad.
  useEffect(() => {
    if (estado !== 'cerrada') return undefined;
    let libreDesde = null;
    const id = setInterval(() => {
      if (hecho.current) return;
      const ahora = ahoraMs();
      if (!libre()) libreDesde = null; else if (libreDesde == null) libreDesde = ahora;
      if ((libreDesde != null && ahora - libreDesde >= calma) || ahora - t0.current > tope) abrir();
    }, 40);
    return () => clearInterval(id);
  }, [estado, calma, tope, libre, abrir]);

  // Termina el cruce: se desmonta la silueta.
  useEffect(() => {
    if (estado !== 'fundido') return undefined;
    const t = setTimeout(() => setEstado('abierta'), FUNDIDO_MS + 30);
    return () => clearTimeout(t);
  }, [estado]);

  const cerrada = estado === 'cerrada', fundido = estado === 'fundido';
  return (
    <div ref={raizRef} data-puerta={cerrada ? 'cerrada' : 'abierta'} style={{ position: 'relative', minHeight: cerrada ? alto : undefined }}>
      <div ref={ref} className={fundido ? 'puerta-entra' : undefined} aria-hidden={cerrada ? true : undefined}
        style={cerrada ? { visibility: 'hidden', pointerEvents: 'none', maxHeight: alto, overflow: 'hidden' } : undefined}>
        <Suspense fallback={null}>{children}<Aviso onListo={alMontar} /></Suspense>
      </div>
      {(cerrada || fundido) && (
        <div aria-hidden={fundido ? true : undefined} className={fundido ? 'puerta-sale' : undefined}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, height: alto, overflow: 'hidden', pointerEvents: 'none', '--arma-espera': `${espera}ms` }}>{fallback}</div>
      )}
    </div>
  );
}
