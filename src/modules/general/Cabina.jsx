// Cabina (5.0.0 · 2026-12-08) — sustituye a Inicio y a la pestaña Agenda. Fernando: «la app de agenda me encanta
// tal cual, hay que integrarla; la pestaña de inicio hay que hacerla desde 0».
//   Arriba: el negocio en seis cifras (cabina/FranjaCabina) — sólo quien ve la empresa con información sensible.
//   Abajo: la Agenda de siempre (agenda5/Agenda5), sin cambios — sólo con el permiso global `agenda`.
// Quien no tiene ninguna de las dos pero sí veía Inicio (sus clientes) conserva esa vista.
import React, { lazy, Suspense } from 'react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { usePerfil } from '../../lib/perfilContext';
import { puedeVerInicio, puedeVerPaginaGlobal, puedeVerSensible } from '../../lib/permisos';
import { Cargando } from '../../components/kit';
import FranjaCabina from './cabina/FranjaCabina';

const Agenda = lazy(() => import('../agenda5/Agenda5'));
const Inicio = lazy(() => import('./Inicio'));

export const veNegocioCabina = (perfil) => puedeVerInicio(perfil) && puedeVerSensible(perfil);

export default function Cabina({ onNavegar, inicial = null }) {
  const perfil = usePerfil();
  const { theme } = useTheme();
  const veNegocio = veNegocioCabina(perfil);
  const veAgenda = puedeVerPaginaGlobal(perfil, 'agenda');
  if (!veNegocio && !veAgenda) return <Suspense fallback={<Cargando pantalla="inicio" />}><Inicio onNavegar={onNavegar} /></Suspense>;
  const hoy = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div data-stagger style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', paddingRight: 'var(--hueco-avatar, 0px)' }}>
        <h1 style={{ margin: 0, fontFamily: TYPO.fontDisplay, fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em', color: theme.text }}>Cabina</h1>
        <span style={{ fontSize: 12.5, color: theme.textMuted }}>{hoy.charAt(0).toUpperCase() + hoy.slice(1)}</span>
      </div>
      {veNegocio && <FranjaCabina onNavegar={onNavegar} />}
      {veAgenda && <Suspense fallback={<Cargando pantalla="agenda" />}><Agenda onNavegar={onNavegar} inicial={inicial} /></Suspense>}
    </div>
  );
}
