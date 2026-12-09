// LoHecho — «Lo que hice»: el repositorio de lo ya hecho (5.0.3 · 2026-12-08). Fernando: «las actividades que ya hice,
// que las mande a un repositorio y quede escondido… si quiero abrir lo que hice hoy o X día, lo pueda abrir; y de mis
// usuarios, que cuente por usuario: tal día se metió tantos minutos, hizo tantas actividades».
// Una sola vista para web y celular (`movil`). Estilo v5: sin líneas. «Por persona» sólo con `verEquipo` (super admin):
// minutos = latidos de eventos_usuario de ese día (28 días de historia).
import React, { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { useTheme } from '../../lib/themeContext';
import { TYPO } from '../../lib/themeTokens';
import { nombreClienteAgenda } from '../agenda5/base/etiquetas';
import { useDatosEquipo } from '../interno/equipo/datos';
import { diasConHecho, hechasDelDia, porPersona, isoLocal, fmtMinutos } from './hecho';

const RELLENO = 'rgba(120,120,128,0.12)';
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const etiqueta = (iso, hoyIso) => { if (iso === hoyIso) return 'Hoy'; const d = new Date(`${iso}T12:00:00`); return `${DIAS[d.getDay()]} ${d.getDate()}`; };
const hora = (ts) => { const d = new Date(ts); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }); };

export function LoHechoVista({ items = [], uid, hoy = new Date(), dia, onDia, equipo = null, onAbrir, movil = false }) {
  const { theme } = useTheme();
  const hoyIso = isoLocal(hoy);
  const sel = dia || hoyIso;
  const dias = useMemo(() => diasConHecho(items, uid, { hoy, dias: 14 }), [items, uid, hoy]);
  const lista = useMemo(() => hechasDelDia(items, uid, sel), [items, uid, sel]);
  const personas = useMemo(() => (equipo ? porPersona({ items: equipo.items, eventos: equipo.eventos, personas: equipo.personas, dia: sel }) : []), [equipo, sel]);
  const mios = personas.find((p) => p.user_id === uid);
  const chip = (on) => ({ border: 0, borderRadius: 999, padding: '7px 13px', fontFamily: TYPO.fontText, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer', background: on ? theme.text : RELLENO, color: on ? theme.bg : theme.text, display: 'inline-flex', gap: 6, alignItems: 'center' });
  const num = { fontFamily: TYPO.fontRounded || TYPO.fontDisplay, fontWeight: 600, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: movil ? '0 16px 16px' : 0, fontFamily: TYPO.fontText, color: theme.text }}>
      {!movil && <div style={{ fontFamily: TYPO.fontDisplay, fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>Lo que hice</div>}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2, alignItems: 'center' }}>
        {dias.map((x) => <button key={x.iso} type="button" onClick={() => onDia?.(x.iso)} aria-pressed={sel === x.iso} style={{ ...chip(sel === x.iso), opacity: x.n || sel === x.iso ? 1 : 0.5 }}>{etiqueta(x.iso, hoyIso)}{x.n > 0 && <span style={{ ...num, fontSize: 12, opacity: 0.7 }}>{x.n}</span>}</button>)}
        <input type="date" aria-label="Otro día" value={sel} max={hoyIso} onChange={(e) => e.target.value && onDia?.(e.target.value)} style={{ border: 0, borderRadius: 999, padding: '6px 10px', background: RELLENO, color: theme.text, fontFamily: TYPO.fontText, fontSize: 13, flex: 'none' }} />
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ background: RELLENO, borderRadius: 20, padding: '12px 16px', minWidth: 130 }}><span style={{ fontSize: 12, fontWeight: 600, color: theme.textMuted, display: 'block' }}>Actividades hechas</span><span style={{ ...num, fontSize: 26 }}>{lista.length}</span></div>
        {equipo && <div style={{ background: RELLENO, borderRadius: 20, padding: '12px 16px', minWidth: 130 }}><span style={{ fontSize: 12, fontWeight: 600, color: theme.textMuted, display: 'block' }}>Tiempo en el dashboard</span><span style={{ ...num, fontSize: 26 }}>{mios?.minutos ? fmtMinutos(mios.minutos) : '—'}</span></div>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {lista.length === 0 && <div style={{ padding: '18px 12px', color: theme.textMuted, fontSize: 13 }}>Nada hecho ese día.</div>}
        {lista.map((it) => (
          <button key={it.id} type="button" onClick={() => onAbrir?.(it)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: movil ? '11px 4px' : '9px 10px', minHeight: movil ? 48 : 40, border: 0, borderRadius: 12, background: 'transparent', color: theme.text, textAlign: 'left', cursor: 'pointer', fontFamily: TYPO.fontText, fontSize: movil ? 15 : 13.5, width: '100%' }}>
            <span style={{ width: 20, height: 20, borderRadius: 99, background: theme.green || '#34C759', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Check size={13} strokeWidth={3} /></span>
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.titulo}</span>
            {it.cliente_key && <span style={{ fontSize: 11.5, fontWeight: 600, color: theme.orange || '#FF9500', flex: 'none' }}>{nombreClienteAgenda(it.cliente_key)}</span>}
            <span style={{ fontSize: 12, color: theme.textMuted, fontVariantNumeric: 'tabular-nums', flex: 'none' }}>{hora(it.completado_en || it.updated_at)}</span>
          </button>
        ))}
      </div>
      {equipo && (
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: theme.textMuted, margin: '4px 4px 8px' }}>Por persona · {etiqueta(sel, hoyIso).toLowerCase()}</div>
          {personas.length === 0 && <div style={{ padding: '4px 4px', color: theme.textMuted, fontSize: 13 }}>{equipo.cargando ? 'Cargando…' : 'Nadie entró ni cerró pendientes ese día.'}</div>}
          <div style={{ display: 'grid', gridTemplateColumns: movil ? '1fr' : 'repeat(auto-fill, minmax(230px, 1fr))', gap: 8 }}>
            {personas.map((p) => (
              <div key={p.user_id} style={{ background: RELLENO, borderRadius: 20, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(p.nombre).split(' ')[0]}</span>
                <span style={{ textAlign: 'right' }}><span style={{ ...num, fontSize: 18, display: 'block' }}>{p.hechas}</span><span style={{ fontSize: 11, color: theme.textMuted }}>actividades</span></span>
                <span style={{ textAlign: 'right', minWidth: 70 }}><span style={{ ...num, fontSize: 18, display: 'block' }}>{p.minutos ? fmtMinutos(p.minutos) : '—'}</span><span style={{ fontSize: 11, color: theme.textMuted }}>en el dashboard</span></span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoHecho({ d, propietario, uid, hoy, onAbrirItem, abrirItem, verEquipo = false, movil = false }) {
  const [dia, setDia] = useState(null);
  const eq = useDatosEquipo(verEquipo);
  const equipo = verEquipo ? { items: eq.agenda?.items || [], eventos: eq.eventos || [], personas: (eq.usuarios || []).filter((u) => u.tipo !== 'externo'), cargando: eq.cargando } : null;
  return <LoHechoVista items={d?.items || []} uid={propietario || uid} hoy={hoy || new Date()} dia={dia} onDia={setDia} equipo={equipo} onAbrir={onAbrirItem || abrirItem} movil={movil} />;
}
