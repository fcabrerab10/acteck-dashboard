// Cobranza general en el celular · cerrada por ahora (2026-12-09): sólo «Próximamente». La pantalla anterior
// (CobranzaGlobalM.jsx) sigue en la carpeta, sin ruta.
import React from 'react';
import { TituloGrande } from '../../piezas';
import Proximamente from '../../../components/Proximamente';

export default function CobranzaProximamenteM() {
  return (
    <>
      <TituloGrande titulo="Cobranza" />
      <div style={{ padding: '0 12px' }}><Proximamente /></div>
    </>
  );
}
