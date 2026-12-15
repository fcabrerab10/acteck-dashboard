// Pop-up «Tu día» montado en toda la app (web y celular) · reglas de la 5.0.21 (2026-12-09, fijadas por Fernando):
//   · una sola vez al día; cerrarlo con × ya no lo trae de vuelta (al abrirse se marca como visto, aquí y en la base,
//     así tampoco sale en otro aparato) · lunes a viernes · de tu hora de inicio a las 12:00 · sólo al entrar a Cabina ·
//     sólo si hay atrasados · si el último día con actividad no se cerró, se cierra solo, sin preguntar · para quien edita
//     su Agenda (Fernando y Karolina, cada quien con sus horas). Para abrirlo a mano: «Acomodar» en Hoy.
// También avisa con un toast cuando alguien te manda una actividad (la Agenda se vuelve a leer cada minuto).
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { usePerfil } from '../../lib/perfilContext';
import { usePreferencias } from '../../lib/preferencias';
import { puedeVerPaginaGlobal, puedeEditarPestanaGlobal } from '../../lib/permisos';
import { toast } from '../../components/kit';
import { useAgenda5 } from '../agenda5/datos';
import { horasDe } from '../agenda5/dia/datos';
import { estadoDelDia, debeSalirTuDia, recibidas, isoDe } from './calculo';
import { organizadoHoy, marcarOrganizado, cerrarDiaV6 } from './datos';
import { cambioElDia } from '../../lib/cambioDeDia';

// Momento en que cargó la app. Si la pestaña viene de otro día, `vigilarCambioDeDia` la va a recargar al volver a ella:
// el pop-up espera a esa recarga (2026-12-15: se abría, se marcaba como visto y la recarga se lo llevaba sin que se viera).
const CARGA = new Date();
const ESPERA_VISTO_MS = 3000;

const OrganizaDia = lazy(() => import('./OrganizaDia'));
const OrganizaDiaM = lazy(() => import('../../movil/pestanas/agenda6/OrganizaDiaM'));

const LS_VISTAS = (u) => `agenda_recibidas_vistas_${u}`;
const leerVistas = (u) => { try { const v = JSON.parse(localStorage.getItem(LS_VISTAS(u)) || 'null'); return Array.isArray(v) ? v : null; } catch { return null; } };
const guardarVistas = (u, ids) => { try { localStorage.setItem(LS_VISTAS(u), JSON.stringify(ids.slice(-300))); } catch { /* sin storage */ } };

export default function OrganizaGlobal({ movil = false, enCabina = false }) {
  const perfil = usePerfil();
  const prefs = usePreferencias();
  const uid = perfil?.user_id || null;
  const puede = !!perfil && puedeVerPaginaGlobal(perfil, 'agenda') && puedeEditarPestanaGlobal(perfil, 'agenda');
  const d = useAgenda5({ enabled: puede });
  const horas = useMemo(() => ({ ...horasDe(null), ...(prefs?.agenda?.horas || perfil?.preferencias?.agenda?.horas || {}) }), [prefs, perfil]);
  const [abierto, setAbierto] = useState(false);
  // «Hoy» se vuelve a leer cada minuto y al volver a la ventana: una pestaña abierta desde otro día marcaba como visto
  // el día viejo (el pop-up regresaba al cerrarlo) y «Hoy» mandaba los atrasados a una fecha pasada (2026-12-14).
  const [hoyIso, setHoyIso] = useState(() => isoDe(new Date()));
  useEffect(() => { const t = setInterval(() => setHoyIso(isoDe(new Date())), 60000); return () => clearInterval(t); }, []);
  const hoy = useMemo(() => new Date(`${hoyIso}T12:00:00`), [hoyIso]);
  const salio = useRef(new Set());
  const porMarcar = useRef(null);   // { dia, t }: se marca como visto a los 3 s de estar abierto o al cerrarlo, no antes
  const marcar = () => { const m = porMarcar.current; if (!m) return; clearTimeout(m.t); porMarcar.current = null; marcarOrganizado(uid, m.dia).catch(() => {}); };
  useEffect(() => () => { if (porMarcar.current) clearTimeout(porMarcar.current.t); }, []);
  const listo = puede && !!uid && !d.cargando && Array.isArray(d.items);
  const estado = useMemo(() => (listo ? estadoDelDia({ items: d.items, uid, hoy: new Date(), horas, registros: d.registros || [], organizadoHoy: organizadoHoy(uid), reuniones: d.reuniones || [], google: d.google || [] }) : null), [listo, uid, d.items, d.registros, d.reuniones, d.google, horas, hoyIso]);

  // El último día con actividad que quedó sin cerrar se cierra solo (lo abierto ya sale como atrasado).
  const cerrados = useRef(new Set());
  useEffect(() => {
    if (!estado?.ayerSinCerrar || !estado.ayerIso || cerrados.current.has(estado.ayerIso)) return;
    cerrados.current.add(estado.ayerIso);
    cerrarDiaV6(uid, estado.ayerIso, { resumen: 'Cerrado solo al día siguiente' }, []).catch(() => {});
  }, [estado, uid]);

  // ¿Sale? Se decide al entrar a Cabina y al volver a la ventana; al abrirse queda marcado como visto.
  const forzar = import.meta.env.DEV && typeof window !== 'undefined' && /[?&]organiza\b/.test(window.location?.search || '');
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    const h = () => { if (document.visibilityState === 'visible') { setHoyIso(isoDe(new Date())); setVuelta((n) => n + 1); } };
    document.addEventListener('visibilitychange', h); return () => document.removeEventListener('visibilitychange', h);
  }, []);
  useEffect(() => {
    if (!estado || abierto) return;
    if (import.meta.env.PROD && cambioElDia(CARGA)) return;   // viene la recarga por cambio de día
    const dia = isoDe(new Date());
    const visto = salio.current.has(dia) || organizadoHoy(uid) || !!estado.regHoy?.organizado_at;
    if (forzar || debeSalirTuDia({ ahora: new Date(), horas, atrasados: estado.quedo.length, visto, enCabina })) {
      salio.current.add(dia);
      setHoyIso(dia);
      setAbierto(true);
      if (!forzar) porMarcar.current = { dia, t: setTimeout(() => marcar(), ESPERA_VISTO_MS) };
    }
  }, [estado, enCabina, vuelta]); // eslint-disable-line react-hooks/exhaustive-deps

  // Aviso al momento: «Karolina te mandó: …». La primera vez en un aparato sólo avisa lo de las últimas 24 h.
  useEffect(() => {
    if (!listo) return;
    const rec = recibidas(d.items, uid, { personasPorId: d.personasPorId });
    const vistas = leerVistas(uid);
    const hace24 = new Date(Date.now() - 864e5).toISOString();
    const nuevas = rec.filter((it) => (vistas ? !vistas.includes(it.id) : String(it.created_at || '') > hace24));
    if (nuevas.length || !vistas) guardarVistas(uid, [...(vistas || []), ...rec.map((it) => it.id).filter((id) => !(vistas || []).includes(id))]);
    for (const it of nuevas.slice(0, 3)) toast.info(`${String(it.de?.nombre || 'Alguien').split(' ')[0]} te mandó: ${it.titulo}`);
  }, [listo, d.items, d.personasPorId, uid]);

  if (!abierto || !estado) return null;
  const cerrar = () => { marcar(); setAbierto(false); };
  // Con `d` y `propietario` el contenido se recalcula en vivo: lo que acomodas se va de la lista.
  const props = { abierto: true, onClose: cerrar, onListo: cerrar, hoy, hoyIso, estado, d, propietario: uid, horas, puedeEditar: true };
  return <Suspense fallback={null}>{movil ? <OrganizaDiaM {...props} /> : <OrganizaDia {...props} />}</Suspense>;
}
