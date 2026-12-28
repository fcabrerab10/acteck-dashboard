// Submayoreo en el celular (5.0.74 · 2026-12-18): envoltorio fino. Las pantallas son las MISMAS de la computadora
// (modules/comercial/submayoreo con `movil`): las tablas esconden columnas según el ancho y lo que sale va en el
// renglón abierto. Tres vistas en fichas: Distribuidores · Seguimiento · Control.
import React, { useState } from 'react';
import { useNav } from '../nav';
import { Cabecera, TituloGrande } from '../piezas';
import { Segmented } from '../../components/kit';
import Submayoreo from '../../modules/comercial/submayoreo/Submayoreo';

const VISTAS = [{ id: 'lista', label: 'Distribuidores' }, { id: 'potenciales', label: 'Potenciales' }, { id: 'seguimiento', label: 'Seguimiento' }, { id: 'control', label: 'Control' }];

export default function SubmayoreoM({ vista: inicial = 'lista' }) {
  const nav = useNav();
  const [vista, setVista] = useState(inicial);
  return (
    <>
      <Cabecera onVolver={nav.pop} />
      <TituloGrande titulo="Submayoreo" sub="Distribuidores indirectos" />
      <div style={{ padding: '0 12px 10px' }}><Segmented value={vista} onChange={setVista} options={VISTAS} /></div>
      <Submayoreo key={vista} vista={vista} movil />
    </>
  );
}
