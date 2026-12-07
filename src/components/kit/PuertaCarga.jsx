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
import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useIsFetching } from '@tanstack/react-query';
import { queryClient } from '../../lib/queryClient';

const sinDato = (q) => q.state.data === undefined || q.state.isInvalidated;

function Aviso({ onListo }) { useEffect(() => { onListo(); }, []); return null; } // eslint-disable-line react-hooks/exhaustive-deps

export default function PuertaCarga({ fallback, children, calma = 140, tope = 12000, topeSueltos = 4000, alto = 'calc(100dvh - 170px)', espera = 180 }) {
  const [lista, setLista] = useState(false);
  const enVuelo = useIsFetching({ predicate: sinDato }, queryClient);   // el cliente explícito: funciona también sin proveedor (pruebas SSR)
  const ref = useRef(null), montada = useRef(false), vuelo = useRef(0);
  vuelo.current = enVuelo;
  // Se abre cuando, durante `calma` ms seguidos: la pantalla ya montó, no hay primeras cargas en vuelo y adentro ya no
  // queda su propia silueta de página (pantallas que cargan sin pasar por la caché) ni, en los primeros `topeSueltos` ms,
  // esqueletos sueltos (.kit-sk: paneles y pantallas del celular). `tope` evita quedarse colgada.
  useEffect(() => {
    if (lista) return undefined;
    const t0 = performance.now(); let libreDesde = null;
    const id = setInterval(() => {
      const el = ref.current, ahora = performance.now();
      const ocupada = !montada.current || vuelo.current > 0
        // la pantalla sigue trabajando: su propia silueta (aria-busy) o una segunda tanda de datos que marca con
        // data-cargando (Inventario pintaba primero $0 y «calculando cobertura…» y medio segundo después las cifras)
        // (.kit-silueta = silueta de página completa que la pantalla pinta por su cuenta, como Inicio: sin tope de 4 s)
        || !!el?.querySelector('[aria-busy="true"], [data-cargando], .kit-silueta')
        || (ahora - t0 < topeSueltos && !!el?.querySelector('.kit-sk'));
      if (ocupada) libreDesde = null; else if (libreDesde == null) libreDesde = ahora;
      if ((libreDesde != null && ahora - libreDesde >= calma) || ahora - t0 > tope) setLista(true);
    }, 50);
    return () => clearInterval(id);
  }, [lista, calma, tope, topeSueltos]);
  return (
    <div data-puerta={lista ? 'abierta' : 'cerrada'} style={{ position: 'relative', minHeight: lista ? undefined : alto }}>
      <div ref={ref} className={lista ? 'puerta-entra' : undefined} aria-hidden={lista ? undefined : true}
        style={lista ? undefined : { visibility: 'hidden', pointerEvents: 'none', maxHeight: alto, overflow: 'hidden' }}>
        <Suspense fallback={null}>{children}<Aviso onListo={() => { montada.current = true; }} /></Suspense>
      </div>
      {!lista && <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', '--arma-espera': `${espera}ms` }}>{fallback}</div>}
    </div>
  );
}
