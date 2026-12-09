// Agenda V5 (2026-10-04) · «una app completa dentro de una pestaña», rehecha desde cero sobre lo mejor de Sunsama,
// Things, Akiflow, Linear, Granola, Fellow y Basecamp (docs/AGENDA_V5.md). Propuesta A elegida por Fernando: módulos a la
// izquierda, selector de persona arriba (cada quien ve su agenda; Karolina puede ver la de Fernando en sólo lectura y
// Fernando ve todas; David Millán no entra), Hoy con lista + reloj del día + mes completo en pequeño.
// Módulos: Hoy · Bandeja · Pendientes · Reuniones (minutas de la V4 dentro del nuevo armazón) · Ideas · Registro del día ·
// Semana · Equipo. Captura rápida con N o ⌘⇧N en lenguaje natural (agenda5/interpretar.js).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sun, Inbox, CheckSquare, Users, Lightbulb, BookOpen, CalendarRange, UserCheck, ChevronDown, Send, Building2, MoreHorizontal, CheckCheck } from 'lucide-react';
import LoHecho from '../agenda6/LoHecho';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { elevation } from '../../lib/elevation';
import { EASE, DUR } from '../../lib/motion';
import { usePerfil } from '../../lib/perfilContext';
import { puedeVerPaginaGlobal, puedeEditarPestanaGlobal } from '../../lib/permisos';
import { Cargando, Panel, Pill, Boton, toast } from '../../components/kit';
import SinAcceso from '../../components/SinAcceso';
import { supabase } from '../../lib/supabase';
import { useAgenda5, actualizarItem, completarItem, guardarRegistroDia, guardarCheckin, crearObjetivoSemana, marcarObjetivoSemana, borrarObjetivoSemana } from './datos';
import { semanaDe, ideasDe, parchePromoverIdea, equipoDe, checkinDe, DIAS_CORTOS } from './vistas';
import { hoyDe, bandejaDe, pendientesDe, isoDia, sumarDias, fmtMin, esDe, abierto } from './calculo';
import { Avatar, FilaTarea, Titulo, Seccion, Palomita } from './comun';
import Hoy from './Hoy';
import Dia from './Dia';
// V6 «que te lleva» (2026-10-08): Hoy único que cambia con la hora, captura libre, Lo que mandé, Por cliente, Organiza tu día.
import { usePreferencias } from '../../lib/preferencias';
import { horasDe } from './dia/datos';
import Hoy6 from '../agenda6/Hoy6';
import Mande from '../agenda6/Mande';
import PorCliente from '../agenda6/PorCliente';
import Captura6 from '../agenda6/Captura6';
import OrganizaDia from '../agenda6/OrganizaDia';
import { AgendaDividida, cabeDividida, useAncho } from '../agenda6/Dividida';
import { usePrefsDispositivo } from '../../lib/dispositivo';
import Bandeja from './Bandeja';
import Pendientes from './Pendientes';
import ReunionesV5 from './Reuniones';
import HojaItem from './base/HojaItem';
import Minuta from './base/Minuta';
import FormReunion from './base/FormReunion';
import { comentariosPorItem } from './base/calculo';

// Menú corto (V6): Hoy · Pendientes · Lo que mandé · Por cliente · Reuniones · Semana. Lo demás vive plegado en «Más».
const MODULOS = [
  { id: 'hoy6', label: 'Hoy', icon: Sun, tecla: '1' }, { id: 'pendientes', label: 'Pendientes', icon: CheckSquare, tecla: '2' }, { id: 'mande', label: 'Lo que mandé', icon: Send, tecla: '3' },
  { id: 'clientes', label: 'Por cliente', icon: Building2, tecla: '4' }, { id: 'reuniones', label: 'Reuniones', icon: Users, tecla: '5' }, { id: 'semana', label: 'Semana', icon: CalendarRange, tecla: '6' },
  { id: 'hoy', label: 'Horario', icon: Sun, mas: true }, { id: 'dia', label: 'Armar · Guía · Cierre', icon: BookOpen, mas: true }, { id: 'bandeja', label: 'Bandeja', icon: Inbox, mas: true },
  { id: 'ideas', label: 'Ideas', icon: Lightbulb, mas: true }, { id: 'hecho', label: 'Lo que hice', icon: CheckCheck, mas: true }, { id: 'registro', label: 'Registro del día', icon: BookOpen, mas: true }, { id: 'equipo', label: 'Equipo', icon: UserCheck, mas: true },
];
const VISTA_INICIAL = { dia: 'hoy6', hoy: 'hoy6', horario: 'hoy' };

// `encima`: lo que Cabina pone arriba de la vista Hoy, dentro del mismo recuadro (las cifras del negocio).
export default function Agenda5({ onNavegar, inicial = null, encima = null }) {
  const perfil = usePerfil();
  const { theme } = useTheme();
  const [uid, setUid] = useState(null);
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUid(data?.user?.id || null)); }, []);
  const [modulo, setModulo] = useState(VISTA_INICIAL[inicial?.vista] || inicial?.vista || 'hoy6');
  const [verMas, setVerMas] = useState(false);
  const [capturaInicial, setCapturaInicial] = useState('');
  const [organiza, setOrganiza] = useState(null); // { estado } → pop-up «Organiza tu día» desde la Agenda
  const prefs = usePreferencias();
  const [propietario, setPropietario] = useState(null);
  const [captura, setCaptura] = useState(!!inicial?.captura); // el correo de la Agenda trae #/ir/agenda?captura=1
  const [hojaItem, setHojaItem] = useState(null);
  const [hojaModal, setHojaModal] = useState(false); // abierto desde «Organiza tu día»: siempre en hoja, encima del pop-up
  const [minutaId, setMinutaId] = useState(inicial?.reunionId || null);
  const [formReunion, setFormReunion] = useState(null);
  const [menuPersona, setMenuPersona] = useState(false);
  const d = useAgenda5({ enabled: puedeVerPaginaGlobal(perfil, 'agenda') });
  const hoy = useMemo(() => new Date(), []);

  useEffect(() => { if (uid && !propietario) setPropietario(uid); }, [uid, propietario]);
  // Vista dividida (2026-11-20): con la preferencia `dividida` y ancho suficiente, el detalle del pendiente va en línea a la
  // derecha de la lista (Hoy · Pendientes · Lo que mandé · Por cliente). Sin ella, la HojaLateral de siempre.
  const prefsDisp = usePrefsDispositivo();
  const [refCont, anchoCont] = useAncho();
  const divide = cabeDividida({ dividida: prefsDisp.dividida, ancho: anchoCont - 208, modulo });
  const enLinea = divide && !!hojaItem && !hojaModal;
  // Al cambiar de módulo con el detalle en línea abierto, se cierra (no debe saltar a hoja en un módulo sin vista dividida).
  const eraEnLinea = useRef(false);
  useEffect(() => { if (eraEnLinea.current) setHojaItem(null); }, [modulo, propietario]);
  useEffect(() => { eraEnLinea.current = enLinea; });
  const yo = useMemo(() => d.personas.find((p) => p.user_id === uid) || null, [d.personas, uid]);
  // A quién puedo ver: yo + (si soy super admin) todos; si no, además los super admin (sólo lectura).
  const visibles = useMemo(() => d.personas.filter((p) => p.user_id === uid || perfil?.es_super_admin || p.es_super_admin), [d.personas, uid, perfil]);
  const persona = useMemo(() => d.personas.find((p) => p.user_id === propietario) || yo, [d.personas, propietario, yo]);
  const esMia = propietario === uid;
  const puedeEditar = (esMia || !!perfil?.es_super_admin) && puedeEditarPestanaGlobal(perfil, 'agenda');
  const horas = useMemo(() => ({ ...horasDe(null), ...((esMia ? prefs?.agenda?.horas || perfil?.preferencias?.agenda?.horas : persona?.preferencias?.agenda?.horas) || {}) }), [esMia, prefs, perfil, persona]);

  // Atajos: N captura · 1-6 módulos · Esc cierra (fuera de inputs y diálogos)
  useEffect(() => {
    const h = (e) => {
      if (e.target.closest('input, textarea, [contenteditable], select, [role="dialog"]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.key === 'n' || e.key === 'N') && puedeEditar) { e.preventDefault(); setCapturaInicial(''); setCaptura(true); }
      const m = MODULOS.find((x) => x.tecla === e.key); if (m) { e.preventDefault(); setModulo(m.id); }
      if (e.key === 'Escape') { setCaptura(false); setHojaItem(null); }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [puedeEditar]);

  if (!puedeVerPaginaGlobal(perfil, 'agenda')) return <SinAcceso motivo="No tienes acceso a la Agenda. Pídele a Fernando que te la habilite desde Administración." />;
  if (d.cargando || !uid || !propietario) return <Cargando pantalla="agenda" minHeight={520} />;
  if (d.error) return <Panel titulo="No se pudo cargar la Agenda"><div style={{ fontSize: 12, color: theme.red }}>{String(d.error.message || d.error)}</div></Panel>;

  const conteos = { bandeja: bandejaDe(d.items, propietario, hoy).length, hoy: hoyDe(d.items, propietario, hoy, { reuniones: d.reuniones, google: d.google }).deHoy.length, pendientes: Object.values(pendientesDe(d.items, propietario, hoy)).reduce((s, l) => s + l.length, 0) };
  conteos.hoy6 = conteos.hoy + (hoyDe(d.items, propietario, hoy).deAyer.length);
  const comunes = { d, uid, propietario, personasPorId: d.personasPorId, puedeEditar, onAbrirItem: (it) => { setHojaModal(false); setHojaItem(it); }, onCapturar: (texto) => { setCapturaInicial(typeof texto === 'string' ? texto : ''); setCaptura(true); }, onAbrirReunion: (r) => { setModulo('reuniones'); setMinutaId(r.id); } };
  const comentariosPor = comentariosPorItem(d.comentarios || []);
  const minuta = minutaId ? d.reuniones.find((r) => r.id === minutaId) : null;

  const hojaItemEl = (linea) => <HojaItem key={linea ? hojaItem.id : 'hoja'} enLinea={linea} item={d.porId.get(hojaItem.id) || hojaItem} personas={d.personas} personasPorId={d.personasPorId} porId={d.porId} reuniones={d.reuniones} hoy={hoy} subtareas={d.subtareas} comentariosPor={comentariosPor} items={d.items} puedeEditar={puedeEditar} onClose={() => setHojaItem(null)} onAbrirMinuta={(rid) => { setHojaItem(null); setModulo('reuniones'); setMinutaId(rid); }} />;
  const nav = { borderRadius: 9, padding: '7px 10px', display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, cursor: 'pointer', color: theme.text, transition: `background ${DUR.state}ms ${EASE}`, border: 0, background: 'transparent', width: '100%', textAlign: 'left', fontFamily: TYPO.fontText };
  let grupoAnt = null;
  return (
    <div ref={refCont} style={{ display: 'grid', gridTemplateColumns: '208px minmax(0, 1fr)', gap: 0, minHeight: 'min(640px, calc(100dvh - 140px))', background: theme.surface, borderRadius: 28, padding: 14, boxShadow: elevation(theme, 'tarjeta'), fontFamily: TYPO.fontText, color: theme.text }}>
      {encima && modulo === 'hoy6' && <div style={{ gridColumn: '1 / -1', marginBottom: 18 }}>{encima}</div>}
      <aside style={{ padding: '2px 8px 2px 0', display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ position: 'relative', marginBottom: 8 }}>
          <button type="button" onClick={() => setMenuPersona((v) => !v)} style={{ ...nav, background: 'rgba(120,120,128,0.12)', padding: '8px 10px', borderRadius: 12 }}>
            <Avatar persona={persona} size={28} /><span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 13, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{persona?.nombre?.split(' ')[0] || 'Yo'}</b><small style={{ fontSize: 10.5, color: theme.textMuted }}>{esMia ? 'mi agenda' : puedeEditar ? 'puedes editar' : 'sólo lectura'}</small></span>{visibles.length > 1 && <ChevronDown size={14} style={{ marginLeft: 'auto', color: theme.textMuted }} />}
          </button>
          {menuPersona && visibles.length > 1 && (
            <div style={{ position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 4, background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 10, padding: 4, zIndex: 5, boxShadow: '0 10px 30px rgba(0,0,0,0.18)' }}>
              {visibles.map((p) => <button key={p.user_id} type="button" onClick={() => { setPropietario(p.user_id); setMenuPersona(false); }} style={{ ...nav, background: p.user_id === propietario ? `${theme.accent}14` : 'transparent' }}><Avatar persona={p} size={22} />{p.nombre?.split(' ')[0]}{p.user_id === uid ? <span style={{ fontSize: 10.5, color: theme.textMuted }}> (yo)</span> : null}</button>)}
            </div>
          )}
        </div>
        {MODULOS.filter((m) => !m.mas || verMas || modulo === m.id).map((m) => { const Icon = m.icon; const on = modulo === m.id; const n = conteos[m.id]; const cab = m.mas && grupoAnt !== 'mas' ? 'Más' : null; if (m.mas) grupoAnt = 'mas'; return (
          <React.Fragment key={m.id}>
            {cab && <div style={{ fontSize: 10, letterSpacing: '0.07em', textTransform: 'uppercase', color: theme.textSubtle || theme.textMuted, padding: '10px 10px 3px', fontWeight: 600 }}>{cab}</div>}
            <button type="button" onClick={() => setModulo(m.id)} title={m.tecla ? `Tecla ${m.tecla}` : undefined} style={{ ...nav, background: on ? theme.accent : 'transparent', color: on ? '#fff' : theme.text, fontWeight: on ? 600 : 500 }}
              onMouseEnter={(e) => { if (!on) e.currentTarget.style.background = 'rgba(120,120,128,0.12)'; }} onMouseLeave={(e) => { if (!on) e.currentTarget.style.background = 'transparent'; }}>
              <Icon size={15} />{m.label}{n > 0 && <span style={{ marginLeft: 'auto', fontSize: 10.5, borderRadius: 999, padding: '1px 7px', background: on ? 'rgba(255,255,255,0.25)' : 'rgba(120,120,128,0.18)' }}>{n}</span>}
            </button>
          </React.Fragment>); })}
        <button type="button" onClick={() => setVerMas((v) => !v)} style={{ ...nav, color: theme.textMuted, fontSize: 12 }}><MoreHorizontal size={15} />{verMas ? 'Menos' : 'Más'}</button>
        <div style={{ marginTop: 'auto', fontSize: 10.5, color: theme.textMuted, padding: '8px 10px', lineHeight: 1.5 }}>{puedeEditar ? <><b>N</b> captura · <b>1–6</b> módulos · <b>H</b> hecha · <b>M</b> mañana</> : 'Sólo lectura'}</div>
      </aside>
      <main style={{ padding: '4px 6px 6px 14px', minWidth: 0, animation: `agIn ${DUR.content}ms ${EASE} both` }} key={modulo + propietario}>
        <style>{`@keyframes agIn { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }`}</style>
        <AgendaDividida itemId={enLinea ? hojaItem.id : null} detalle={enLinea ? hojaItemEl(true) : null}>
        {modulo === 'hoy6' && <Hoy6 {...comunes} horas={horas} persona={persona} onIrA={setModulo} onOrganizar={(estado) => setOrganiza({ estado })} />}
        {modulo === 'mande' && <Mande {...comunes} />}
        {modulo === 'clientes' && <PorCliente {...comunes} />}
        {modulo === 'dia' && <Dia {...comunes} />}
        {modulo === 'hoy' && <Hoy {...comunes} />}
        {modulo === 'bandeja' && <Bandeja {...comunes} />}
        {modulo === 'pendientes' && <Pendientes {...comunes} />}
        {modulo === 'reuniones' && !minuta && <ReunionesV5 d={d} uid={uid} puedeEditar={puedeEditar} personasPorId={d.personasPorId} onAbrirMinuta={(r) => setMinutaId(typeof r === 'string' ? r : r.id)} onNuevaReunion={(extra) => setFormReunion({ ...(extra || {}) })} onAbrirItem={setHojaItem} />}
        {modulo === 'reuniones' && minuta && <Minuta reunion={minuta} items={d.items} reuniones={d.reuniones} personas={d.personas} personasPorId={d.personasPorId} porId={d.porId} hoy={hoy} uid={uid} puedeEditar={puedeEditar} comentariosPor={comentariosPor}
          onClose={() => setMinutaId(null)} onEditar={(r) => setFormReunion({ reunion: r })} onNavegar={onNavegar} onVerReuniones={() => setMinutaId(null)} google={{ ...d.googleEstado, eventos: d.google }} />}
        {modulo === 'ideas' && <Ideas {...comunes} />}
        {modulo === 'hecho' && <LoHecho {...comunes} hoy={hoy} verEquipo={!!perfil?.es_super_admin} />}
        {modulo === 'registro' && <Registro {...comunes} persona={persona} />}
        {modulo === 'semana' && <Semana {...comunes} />}
        {modulo === 'equipo' && <Equipo {...comunes} personas={d.personas} yo={yo} perfil={perfil} onVerAgenda={(p) => { setPropietario(p.user_id); setModulo('hoy'); }} />}
        </AgendaDividida>
      </main>
      <Captura6 abierto={captura} onClose={() => setCaptura(false)} personas={d.personas} propietario={propietario} uid={uid} hoy={hoy} inicial={capturaInicial} />
      {organiza && <OrganizaDia abierto onClose={() => setOrganiza(null)} d={d} uid={uid} propietario={propietario} hoy={hoy} hoyIso={isoDia(hoy)} horas={horas} estado={organiza.estado} puedeEditar={puedeEditar} nombre={persona?.nombre?.split(' ')[0]} onAbrirItem={(it) => { setHojaModal(true); setHojaItem(it); }} />}
      {hojaItem && !enLinea && hojaItemEl(false)}
      {formReunion && <FormReunion inicial={formReunion} personas={d.personas} google={{ ...d.googleEstado, eventos: d.google }} onClose={() => setFormReunion(null)} onCreada={(r) => { setFormReunion(null); if (r?.id) { setModulo('reuniones'); setMinutaId(r.id); } }} />}
    </div>
  );
}

// ── Ideas: tipo idea/nota, se promueven a tarea (hoy / cuando sea) o a proyecto
function Ideas({ d, uid, propietario, personasPorId, puedeEditar, onAbrirItem, onCapturar }) {
  const { theme } = useTheme();
  const lista = ideasDe(d.items, propietario);
  const promover = (it, cuando) => actualizarItem(it.id, parchePromoverIdea(cuando)).then(() => toast.ok('Ahora es un pendiente')).catch((e) => toast.error(e.message));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Titulo meta={`${lista.length} ideas y notas · escribe «idea: …» en la captura`} acciones={puedeEditar && <Boton primario onClick={onCapturar}>Nueva idea (N)</Boton>}>Ideas</Titulo>
      {lista.length === 0 && <div style={{ padding: '26px 12px', textAlign: 'center', color: theme.textMuted, fontSize: 13 }}>Sin ideas guardadas.</div>}
      {lista.map((it) => <FilaTarea key={it.id} item={it} personasPorId={personasPorId} uid={uid} onToggle={(x, h) => completarItem(x, h)} onAbrir={onAbrirItem}
        extra={puedeEditar && <span style={{ display: 'flex', gap: 4 }}><Pill size="xs" tone="blue" style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); promover(it, isoDia(new Date())); }}>→ Hoy</Pill><Pill size="xs" tone="gray" style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); promover(it, null); }}>→ Pendiente</Pill></span>} />)}
    </div>
  );
}

// ── Registro del día: lo hecho con tiempo real + cierre (reflexión, energía, «mañana empiezo con»)
function Registro({ d, uid, propietario, personasPorId, puedeEditar, onAbrirItem, persona }) {
  const { theme } = useTheme();
  const hoy = useMemo(() => new Date(), []);
  const [dia, setDia] = useState(isoDia(hoy));
  const reg = d.registros.find((r) => r.usuario === propietario && r.fecha === dia) || {};
  const [form, setForm] = useState({ reflexion: reg.reflexion || '', energia: reg.energia || null, manana_empiezo: reg.manana_empiezo || '' });
  useEffect(() => { setForm({ reflexion: reg.reflexion || '', energia: reg.energia || null, manana_empiezo: reg.manana_empiezo || '' }); }, [dia, reg.reflexion, reg.energia, reg.manana_empiezo]);
  const h = hoyDe(d.items, propietario, new Date(`${dia}T12:00:00`), { reuniones: d.reuniones, google: d.google });
  const guardar = () => guardarRegistroDia(propietario, dia, { ...form, min_planeados: h.minTareas, min_reales: h.minReales, cerrado_at: new Date().toISOString() }).then(() => toast.ok('Día cerrado')).catch((e) => toast.error(e.message));
  const dias = Array.from({ length: 10 }, (_, i) => isoDia(sumarDias(hoy, -i)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Titulo meta={`${h.hechasHoy.length} hechas · ${fmtMin(h.minReales)} reales de ${fmtMin(h.minTareas)} planeadas · ${h.reunionesHoy.length + h.googleHoy.length} reuniones`} acciones={<select value={dia} onChange={(e) => setDia(e.target.value)} style={{ height: 30, borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.surface, color: theme.text, padding: '0 8px', fontFamily: TYPO.fontText }}>{dias.map((x) => <option key={x} value={x}>{x === isoDia(hoy) ? 'Hoy' : x}</option>)}</select>}>Registro del día</Titulo>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr)', gap: 12, alignItems: 'start' }}>
        <div><Seccion>Lo que pasó</Seccion>
          {[...h.hechasHoy, ...h.reunionesHoy.map((r) => ({ id: `r${r.id}`, titulo: `Reunión · ${r.titulo}`, estado: 'hecha', duracion_min: r.duracion_min })), ...h.googleHoy.map((e) => ({ id: `g${e.id}`, titulo: `Evento · ${e.titulo}`, estado: 'hecha' }))].map((it) => <FilaTarea key={it.id} item={it} personasPorId={personasPorId} uid={uid} onAbrir={it.id.startsWith('r') || it.id.startsWith('g') ? undefined : onAbrirItem} compacta />)}
          {h.deHoy.length > 0 && <><Seccion meta={`${h.deHoy.length}`}>Quedó abierto</Seccion>{h.deHoy.map((it) => <FilaTarea key={it.id} item={it} personasPorId={personasPorId} uid={uid} onToggle={(x, hh) => completarItem(x, hh)} onAbrir={onAbrirItem} compacta />)}</>}
        </div>
        <Panel titulo="Cierre del día" meta={reg.cerrado_at ? `cerrado ${String(reg.cerrado_at).slice(11, 16)}` : 'sin cerrar'}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 11.5, color: theme.textMuted }}>¿Cómo estuvo el día? Una línea.<textarea value={form.reflexion} onChange={(e) => setForm({ ...form, reflexion: e.target.value })} disabled={!puedeEditar} rows={2} style={{ width: '100%', marginTop: 4, borderRadius: 9, border: `1px solid ${theme.border}`, background: theme.surface, color: theme.text, padding: 8, fontFamily: TYPO.fontText, fontSize: 13 }} /></label>
            <div style={{ fontSize: 11.5, color: theme.textMuted }}>Energía<div style={{ display: 'flex', gap: 4, marginTop: 4 }}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" disabled={!puedeEditar} onClick={() => setForm({ ...form, energia: n })} style={{ width: 32, height: 32, borderRadius: 8, border: `1px solid ${form.energia === n ? theme.accent : theme.border}`, background: form.energia === n ? `${theme.accent}18` : theme.surface, color: theme.text, cursor: 'pointer', fontFamily: TYPO.fontDisplay, fontWeight: 600 }}>{n}</button>)}</div></div>
            <label style={{ fontSize: 11.5, color: theme.textMuted }}>Mañana empiezo con…<input value={form.manana_empiezo} onChange={(e) => setForm({ ...form, manana_empiezo: e.target.value })} disabled={!puedeEditar} style={{ width: '100%', marginTop: 4, height: 32, borderRadius: 9, border: `1px solid ${theme.border}`, background: theme.surface, color: theme.text, padding: '0 8px', fontFamily: TYPO.fontText, fontSize: 13 }} /></label>
            {puedeEditar && <Boton primario onClick={guardar}>Cerrar el día (S)</Boton>}
          </div>
        </Panel>
      </div>
    </div>
  );
}

// ── Semana: lo hecho y lo abierto por día + tiempo por área
function Semana({ d, uid, propietario, personasPorId, onAbrirItem, puedeEditar }) {
  const { theme } = useTheme();
  const hoy = useMemo(() => new Date(), []);
  const [nuevoObj, setNuevoObj] = useState('');
  // Cálculo en ./vistas.js (lo comparte el celular).
  const sem = semanaDe(d, propietario, { hoy, uid });
  const { lunes, semanaIso, totHechas, totMin, objetivos, cumplidos, sinContacto, acuerdosVencidos } = sem;
  const porDia = sem.dias, porArea = sem.porArea, DL = DIAS_CORTOS;
  const agregar = async () => { if (!nuevoObj.trim()) return; try { await crearObjetivoSemana(propietario, semanaIso, nuevoObj.trim()); setNuevoObj(''); } catch (e) { toast.error(e.message); } };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Titulo meta={`${totHechas} hechas · ${fmtMin(totMin)} registradas · ${cumplidos} de ${objetivos.length} objetivos · semana del ${lunes.getDate()}`}>Semana</Titulo>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10, alignItems: 'start' }}>
        <Panel titulo="Objetivos de la semana" meta={objetivos.length ? `${cumplidos} cumplidos` : 'tres cosas que sí o sí'}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {objetivos.map((o) => <div key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', borderRadius: 9, background: theme.surface2 || 'rgba(120,120,128,0.06)' }}><Palomita hecha={!!o.cumplido} onClick={() => puedeEditar && marcarObjetivoSemana(o.id, !o.cumplido).catch((e) => toast.error(e.message))} /><span style={{ flex: 1, fontSize: 13, textDecoration: o.cumplido ? 'line-through' : 'none', color: o.cumplido ? theme.textMuted : theme.text }}>{o.texto}</span>{puedeEditar && <button type="button" onClick={() => borrarObjetivoSemana(o.id).catch((e) => toast.error(e.message))} style={{ border: 0, background: 'transparent', color: theme.textMuted, cursor: 'pointer' }}>✕</button>}</div>)}
            {puedeEditar && <div style={{ display: 'flex', gap: 6 }}><input value={nuevoObj} onChange={(e) => setNuevoObj(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') agregar(); }} placeholder="Nuevo objetivo…" style={{ flex: 1, height: 30, borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.surface, color: theme.text, padding: '0 8px', fontFamily: TYPO.fontText, fontSize: 12.5 }} /><Boton onClick={agregar}>Agregar</Boton></div>}
          </div>
        </Panel>
        <Panel titulo="Qué revisar" meta="acuerdos vencidos y cuentas sin contacto">
          {acuerdosVencidos.length === 0 && sinContacto.length === 0 && <div style={{ fontSize: 12.5, color: theme.textMuted }}>Nada atrasado. 🎉</div>}
          {acuerdosVencidos.slice(0, 8).map((it) => <div key={it.id} onClick={() => onAbrirItem?.(it)} style={{ fontSize: 12.5, padding: '4px 0', cursor: 'pointer', color: theme.text }}><Pill size="xs" tone="red">acuerdo</Pill> {it.titulo} <span style={{ color: theme.textMuted }}>· venció {it.fecha_limite.slice(5)}</span></div>)}
          {sinContacto.slice(0, 8).map((c) => <div key={c.id} style={{ fontSize: 12.5, padding: '4px 0', color: theme.text }}><Pill size="xs" tone="orange">cuenta</Pill> {c.nombre}{c.empresa ? ` (${c.empresa})` : ''} <span style={{ color: theme.textMuted }}>· toca contactar desde {c.proximo_seguimiento}</span></div>)}
        </Panel>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: 6 }}>
        {porDia.map((x, i) => <div key={x.iso} style={{ border: `1px solid ${x.iso === isoDia(hoy) ? theme.accent : theme.border}`, borderRadius: 10, padding: 8, background: theme.surface, minHeight: 120 }}>
          <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 11, fontWeight: 700, color: theme.text }}>{DL[i]} {x.iso.slice(8)}</div>
          <div style={{ fontSize: 10.5, color: theme.textMuted, marginBottom: 4 }}>{x.h.hechasHoy.length} hechas · {x.h.deHoy.length} abiertas</div>
          {[...x.h.hechasHoy, ...x.h.deHoy].slice(0, 6).map((it) => <div key={it.id} onClick={() => onAbrirItem?.(it)} style={{ fontSize: 10.5, color: it.estado === 'hecha' ? theme.textMuted : theme.text, textDecoration: it.estado === 'hecha' ? 'line-through' : 'none', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'pointer' }}>{it.titulo}</div>)}
        </div>)}
      </div>
      <Panel titulo="Tiempo por área" meta="minutos reales (o estimados) de lo hecho esta semana">
        {porArea.map(([k, v]) => <div key={k} style={{ display: 'grid', gridTemplateColumns: '160px 1fr 70px', gap: 8, alignItems: 'center', fontSize: 12, padding: '3px 0' }}><span>{k}</span><div style={{ height: 6, background: `${theme.text}12`, borderRadius: 999 }}><div style={{ height: '100%', width: `${(v / Math.max(1, totMin)) * 100}%`, background: theme.accent, borderRadius: 999 }} /></div><span style={{ textAlign: 'right', color: theme.textMuted }}>{fmtMin(v)}</span></div>)}
        {!porArea.length && <div style={{ fontSize: 12, color: theme.textMuted }}>Aún nada registrado esta semana.</div>}
      </Panel>
    </div>
  );
}

// ── Equipo: lo que trae cada persona hoy + check-in diario
function Equipo({ d, uid, personas, yo, perfil, onVerAgenda, puedeEditar }) {
  const { theme } = useTheme();
  const hoy = useMemo(() => new Date(), []);
  const hoyIso = isoDia(hoy);
  const [resp, setResp] = useState(() => checkinDe(d.checkins, uid, hoyIso)?.respuesta || '');
  const guardar = () => guardarCheckin(uid, hoyIso, 'dia', resp).then(() => toast.ok('Check-in guardado')).catch((e) => toast.error(e.message));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Titulo meta="lo que trae cada quien hoy · check-in «¿qué hiciste hoy?»">Equipo</Titulo>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
        {equipoDe(d, personas, hoy).map(({ persona: p, h, checkin: ci }) => { return (
          <Panel key={p.user_id} titulo={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Avatar persona={p} size={22} />{p.nombre}</span>} meta={`${h.hechasHoy.length} hechas · ${h.deHoy.length} abiertas · ${h.deAyer.length} atrasadas`} acciones={<Boton size="sm" onClick={() => onVerAgenda(p)}>Ver agenda</Boton>}>
            {h.deHoy.slice(0, 5).map((it) => <div key={it.id} style={{ fontSize: 12, padding: '2px 0', color: theme.text }}>· {it.titulo}</div>)}
            {!h.deHoy.length && <div style={{ fontSize: 12, color: theme.textMuted }}>Sin pendientes para hoy.</div>}
            <div style={{ marginTop: 8, fontSize: 11.5, color: theme.textMuted, borderTop: `1px solid ${theme.border}`, paddingTop: 6 }}>{ci ? <><b style={{ color: theme.text }}>Check-in:</b> {ci.respuesta}</> : 'Sin check-in hoy.'}</div>
          </Panel>); })}
      </div>
      {yo && <Panel titulo="Mi check-in de hoy" meta="¿Qué hiciste hoy? Lo ve el equipo en esta misma página.">
        <div style={{ display: 'flex', gap: 8 }}><input value={resp} onChange={(e) => setResp(e.target.value)} placeholder="Cerré la propuesta de Digitalife, cuadré apoyos, llamé a CVA…" style={{ flex: 1, height: 34, borderRadius: 9, border: `1px solid ${theme.border}`, background: theme.surface, color: theme.text, padding: '0 10px', fontFamily: TYPO.fontText, fontSize: 13 }} onKeyDown={(e) => { if (e.key === 'Enter') guardar(); }} /><Boton primario onClick={guardar}>Guardar</Boton></div>
      </Panel>}
    </div>
  );
}
