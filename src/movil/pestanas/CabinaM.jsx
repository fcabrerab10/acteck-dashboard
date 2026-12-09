// CabinaM — pestaña raíz «Cabina» del celular para quien NO tiene Agenda (5.0.0 · 2026-12-08): el negocio en seis
// cifras (la misma FranjaCabina de la web). Con Agenda, la pestaña raíz es AgendaM con la franja arriba (`cabina`).
// Quien no ve la empresa con información sensible conserva el Inicio de antes (sus clientes).
import React, { lazy, Suspense } from 'react';
import { useNav } from '../nav';
import { TituloGrande } from '../piezas';
import { puedeVerInicio, puedeVerSensible } from '../../lib/permisos';
import FranjaCabina from '../../modules/general/cabina/FranjaCabina';

const Inicio = lazy(() => import('./Inicio'));

export default function CabinaM() {
  const nav = useNav();
  const perfil = nav.perfil;
  if (!(puedeVerInicio(perfil) && puedeVerSensible(perfil))) return <Suspense fallback={null}><Inicio /></Suspense>;
  const hoy = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <>
      <TituloGrande titulo="Cabina" sub={hoy.charAt(0).toUpperCase() + hoy.slice(1)} />
      <div style={{ padding: '0 16px 16px' }}><FranjaCabina movil onNavegar={(ck, pagina) => nav.navegar({ pagina, clienteKey: ck || null })} /></div>
    </>
  );
}
