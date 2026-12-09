// Pop-up «Tu día» en el celular (5.0.21): hoja desde abajo con el mismo cuerpo que la web.
import React from 'react';
import { HojaM } from '../../piezas';
import { OrganizaCuerpo, tituloTuDia } from '../../../modules/agenda6/OrganizaDia';

export default function OrganizaDiaM({ abierto, onClose, onListo, hoy, hoyIso, estado, d, propietario, horas, puedeEditar, onAbrirItem }) {
  if (!abierto || !estado) return null;
  return (
    <HojaM abierto={abierto} onClose={onClose} alto="78vh" zIndex={95} titulo={tituloTuDia(hoy)}>
      <OrganizaCuerpo movil hoyIso={hoyIso} estado={estado} d={d} propietario={propietario} horas={horas} puedeEditar={puedeEditar} onListo={onListo || onClose} onAbrirItem={onAbrirItem} />
    </HojaM>
  );
}
