// Pop-up «Tu día» (5.0.21 · 2026-12-09). Fernando: «el que está actualmente no funciona mucho, mejor lo omito»; eligió
// el vistazo (maqueta artifact U4GYNufjBDCXf1Fh9vc3px): tres cifras —Hoy · Atrasados · Reuniones— y debajo SÓLO lo
// atrasado, cada uno con Hoy · Mañana · Otro día · Ya no; «Todos a hoy» y «Empezar». Sin ordenar con flechas ni capturar
// (eso vive en la Agenda). Cuándo sale: `calculo.js#debeSalirTuDia`. Cada acción deja su «Deshacer» (accionItem).
// `OrganizaCuerpo` es el contenido puro (Modal en la web, HojaM en el celular).
import React, { useMemo } from 'react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { toast } from '../../components/kit';
import { Modal } from '../../components/perfil/comun';
import { fechaLarga } from '../agenda5/base/textos';
import { nombreClienteAgenda } from '../agenda5/base/etiquetas';
import { sumarDiasIso, estadoDelDia } from './calculo';
import { accionItem, marcarOrganizado, organizadoHoy } from './datos';
import { fechaCorta } from './piezas';

const RELLENO = 'rgba(120,120,128,0.12)';
const RELLENO2 = 'rgba(120,120,128,0.2)';

/** Botón «Otro día»: abre el calendario nativo sin mostrar un campo de fecha vacío. */
function OtroDia({ etiqueta = 'Otro día', min, onElegir, estilo }) {
  const ref = React.useRef(null);
  const abrir = () => { const el = ref.current; if (!el) return; try { el.showPicker ? el.showPicker() : el.focus(); } catch { el.focus(); } };
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flex: estilo?.flex }}>
      <button type="button" onClick={abrir} style={{ ...estilo, flex: 1 }}>{etiqueta}</button>
      <input ref={ref} type="date" tabIndex={-1} aria-label={etiqueta} min={min} value="" onChange={(e) => e.target.value && onElegir(e.target.value)}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, pointerEvents: 'none', border: 0, padding: 0 }} />
    </span>
  );
}

export function OrganizaCuerpo({ hoyIso, estado: estadoFijo, d = null, propietario = null, horas, puedeEditar, onListo, onAbrirItem, movil = false }) {
  const { theme } = useTheme();
  // Abierto a mano desde la Agenda llega una foto del estado: con `d` se recalcula en vivo para que lo acomodado se vaya de la lista.
  const estado = useMemo(() => (d?.items && propietario ? estadoDelDia({ items: d.items, uid: propietario, hoy: new Date(), horas, registros: d.registros || [], organizadoHoy: organizadoHoy(propietario), reuniones: d.reuniones || [], google: d.google || [] }) : estadoFijo), [d?.items, d?.registros, d?.reuniones, d?.google, propietario, horas, estadoFijo]);
  const atrasados = estado.quedo || [];
  const nHoy = (estado.h?.deHoy || []).length;
  const nReu = (estado.h?.reunionesHoy || []).length + (estado.h?.googleHoy || []).length;
  const accion = (it, a, destino = null) => accionItem(it, a, { hoyIso, destino }).catch((e) => toast.error(e.message));
  const todosHoy = () => atrasados.forEach((it) => accionItem(it, 'hoy', { hoyIso, avisar: false }).catch((e) => toast.error(e.message)));
  const manana = sumarDiasIso(hoyIso, 1);
  const bot = (tono) => ({ border: 0, borderRadius: 999, padding: movil ? '0 6px' : '0 12px', minHeight: movil ? 40 : 30, flex: movil ? 1 : 'none', background: tono === 'azul' ? theme.accent : RELLENO2, color: tono === 'azul' ? '#fff' : tono === 'rojo' ? theme.red : theme.text, fontFamily: TYPO.fontText, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' });
  const cifra = (eti, n, { prot = false, color = null } = {}) => (
    <div style={{ background: prot ? theme.text : RELLENO, color: prot ? theme.bg : theme.text, borderRadius: 16, padding: '10px 12px', minWidth: 0 }}>
      <div style={{ fontSize: 12, opacity: prot ? 0.7 : 1, color: prot ? 'inherit' : theme.textMuted }}>{eti}</div>
      <div style={{ fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontSize: 26, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', color: color || 'inherit' }}>{n}</div>
    </div>
  );
  return (
    <div style={{ padding: movil ? '0 16px 16px' : 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {cifra('Hoy', nHoy, { prot: true })}
        {cifra('Atrasados', atrasados.length, { color: atrasados.length ? theme.orange : theme.green })}
        {cifra('Reuniones', nReu)}
      </div>
      {atrasados.length > 0 ? (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: TYPO.fontDisplay, fontSize: 13, fontWeight: 700, color: theme.text }}>Atrasados</span>
            {puedeEditar && atrasados.length > 1 && <button type="button" onClick={todosHoy} style={{ border: 0, background: 'none', color: theme.accent, fontFamily: TYPO.fontText, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', padding: 4, minHeight: movil ? 36 : 0 }}>Todos a hoy</button>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {atrasados.map((it) => (
              <div key={it.id} style={{ display: 'flex', flexDirection: movil ? 'column' : 'row', alignItems: movil ? 'stretch' : 'center', gap: 8, background: RELLENO, borderRadius: 14, padding: '8px 10px', minWidth: 0 }}>
                <button type="button" onClick={() => onAbrirItem?.(it)} style={{ flex: 1, minWidth: 0, textAlign: 'left', border: 0, background: 'none', padding: 0, cursor: onAbrirItem ? 'pointer' : 'default', color: theme.text, fontFamily: TYPO.fontText }}>
                  <span style={{ display: 'block', fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.titulo}</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: theme.textMuted }}>{[it.cliente_key && it.cliente_key !== 'interno' ? nombreClienteAgenda(it.cliente_key) : null, fechaCorta(it.cuando || it.fecha_limite)].filter(Boolean).join(' · ')}</span>
                </button>
                {puedeEditar && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" onClick={() => accion(it, 'hoy')} style={bot('azul')}>Hoy</button>
                    <button type="button" onClick={() => accion(it, 'fecha', manana)} style={bot()}>Mañana</button>
                    <OtroDia min={hoyIso} onElegir={(f) => accion(it, f === hoyIso ? 'hoy' : 'fecha', f)} estilo={bot()} />
                    <button type="button" onClick={() => accion(it, 'yano')} style={bot('rojo')}>Ya no</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      ) : <div style={{ fontSize: 12.5, color: theme.textMuted, padding: '2px 4px' }}>Nada atrasado.</div>}
      <button type="button" onClick={() => { if (propietario && puedeEditar) marcarOrganizado(propietario, hoyIso).catch(() => {}); onListo?.(); }} style={{ border: 0, borderRadius: 999, minHeight: movil ? 46 : 40, background: theme.accent, color: '#fff', fontFamily: TYPO.fontDisplay, fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 2 }}>Empezar</button>
    </div>
  );
}

export const tituloTuDia = (hoy) => `Tu día · ${fechaLarga(hoy)}`;

/** Web: Modal centrado y angosto. */
export default function OrganizaDia({ abierto, onClose, onListo, hoy, hoyIso, estado, d, propietario, horas, puedeEditar, onAbrirItem }) {
  const { theme } = useTheme();
  if (!abierto || !estado) return null;
  return (
    <Modal abierto={abierto} onClose={onClose} theme={theme} ancho={640} zIndex={95} titulo={tituloTuDia(hoy)}>
      <OrganizaCuerpo hoyIso={hoyIso} estado={estado} d={d} propietario={propietario} horas={horas} puedeEditar={puedeEditar} onListo={onListo || onClose} onAbrirItem={onAbrirItem} />
    </Modal>
  );
}
