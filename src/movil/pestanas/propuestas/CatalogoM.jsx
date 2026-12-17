// Catálogo del armador en el celular (2026-12-01): lo mismo que la tabla de la computadora, renglón por SKU.
//   InfoSkuM  — tira de meses (venta + inventario de arranque + barrita) y una línea con inventario del cliente y
//               sus días, inventario Acteck · disponible, próxima llegada y la lectura «48/mes · faltan 145».
//   CatalogoM — hoja con buscador que entiende, filtros Con stock / Con sell-out y la lista; tocar agrega o quita.
// Motor y datos: los del armador web (propuestas/datos.js#fetchCatalogo, referencia.js, CeldaMes). Sin sugeridos.
import React, { useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { TYPO } from '../../../lib/themeTokens';
import { fechaCorta } from '../../../lib/format';
import { interpretarBusqueda } from '../../../lib/buscarSku';
import { MES_LABEL } from '../../../modules/comercial/propuestas/constantes';
import { FILTROS_VACIOS, tokens, pasaTodos } from '../../../modules/comercial/propuestas/filtros';
import { tonoDias } from '../../../modules/comercial/propuestas/referencia';
import CeldaMes from '../../../modules/comercial/propuestas/CeldaMes';
import { HojaM, CampoBusqueda, Pill, Skeleton, Vacio } from '../../piezas';
import { int, N } from '../../util';

const mesLbl = (k) => { const m = Number(String(k || '').split('-')[1]); return MES_LABEL[(m || 1) - 1]; };

export function InfoSkuM({ r, x, mesesKeys = [], mesActualKey = '', objetivo = 60 }) {
  const { theme } = useTheme();
  if (!r) return null;
  const t = tonoDias(x?.dias, objetivo);
  const col = t === 'red' ? (theme.red || '#FF3B30') : t === 'orange' ? (theme.orange || '#FF9500') : theme.textMuted;
  const num = { fontFamily: TYPO.fontDisplay, fontVariantNumeric: 'tabular-nums' };
  const meses = [...[2, 1, 0].map((i) => mesesKeys[i]).filter(Boolean).map((k) => ({ k, actual: false })), ...(mesActualKey ? [{ k: mesActualKey, actual: true }] : [])];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 10 }}>
        {meses.map((m) => <CeldaMes key={m.k} etiqueta={`${mesLbl(m.k)}${m.actual ? '·' : ''}`} actual={m.actual} venta={r.selloutMes?.[m.k]} inv={r.invMes?.[m.k]} ritmo={x?.ritmo} />)}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 12, rowGap: 2, fontSize: 11.5, color: theme.textMuted, ...num }}>
        <span>Cliente <b style={{ color: t === 'red' ? col : theme.text, fontWeight: 600 }}>{int(N(r.invCliente))}</b>{x?.dias != null && <span style={{ color: col }}> · {x.dias > 999 ? '+999' : int(x.dias)} d</span>}</span>
        <span>Acteck <b style={{ color: theme.text, fontWeight: 600 }}>{int(N(r.invActeck))}</b> · <span style={{ color: N(r.dispActeck) > 0 ? theme.textMuted : (theme.red || '#FF3B30') }}>{int(N(r.dispActeck))} disp</span></span>
        {r.arribo?.fecha && <span>llega {fechaCorta(r.arribo.fecha)} · {int(r.arribo.piezas)}</span>}
      </div>
      {x?.mini && <div style={{ fontSize: 11.5, color: x.faltan > 0 ? theme.text : (theme.textSubtle || theme.textMuted), ...num }}>{x.mini}{x.faltan > 0 ? ` para ${objetivo} d` : ` ${objetivo} d`}</div>}
    </div>
  );
}

export default function CatalogoM({ abierto, onClose, cargando, skus = [], refs, contexto, objetivo, enLineas, onToggle, clienteLabel }) {
  const { theme } = useTheme();
  const [q, setQ] = useState('');
  const [soloStock, setSoloStock] = useState(true);
  const [soloSellout, setSoloSellout] = useState(false);
  const [limite, setLimite] = useState(40);
  const categorias = useMemo(() => [...new Set(skus.map((r) => r.categoria || r.familia).filter(Boolean))], [skus]);
  const filtrados = useMemo(() => {
    const f = { ...FILTROS_VACIOS(), soloStock, soloSellout, tokens: tokens(q), interp: interpretarBusqueda(q, { categorias }) };
    return skus.filter((r) => pasaTodos(r, f));   // ya vienen ordenados por venta de los 3 meses cerrados
  }, [skus, q, soloStock, soloSellout, categorias]);
  const mesesKeys = contexto?.mesesKeys || [], mesActualKey = contexto?.mesActualKey || '';
  return (
    <HojaM abierto={abierto} onClose={onClose} titulo="Catálogo" sub={`${clienteLabel} · objetivo ${objetivo} días · toca para agregar o quitar`} alto="92vh">
      <div style={{ padding: '0 16px 8px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <CampoBusqueda value={q} onChange={(v) => { setQ(v); setLimite(40); }} placeholder={'AC-93, monitor 27", balam, mouse…'} />
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <Pill tone={soloStock ? 'blue' : 'gray'} onClick={() => setSoloStock((v) => !v)}>Con stock</Pill>
          <Pill tone={soloSellout ? 'blue' : 'gray'} onClick={() => setSoloSellout((v) => !v)}>Con sell-out</Pill>
          <span style={{ marginLeft: 'auto', fontSize: 11.5, color: theme.textMuted }}>{int(filtrados.length)} SKUs</span>
        </div>
        <div style={{ fontSize: 10.5, color: theme.textSubtle || theme.textMuted, lineHeight: 1.35 }}>Cada mes: venta y, en chico, con cuánto arrancó. <span style={{ color: theme.orange || '#FF9500' }}>Naranja</span> = arrancó casi vacío · <span style={{ color: theme.green || '#34C759' }}>verde ↑</span> = se resurtió.</div>
      </div>
      {cargando && <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 8 }}><Skeleton h={92} r={12} /><Skeleton h={92} r={12} /><Skeleton h={92} r={12} /></div>}
      {!cargando && filtrados.length === 0 && <Vacio icon={null} titulo="Ningún SKU coincide" sub="Cambia la búsqueda o quita un filtro." />}
      {!cargando && filtrados.slice(0, limite).map((r) => {
        const ya = enLineas.has(r.sku);
        return (
          <div key={r.sku} role="button" tabIndex={0} onClick={() => onToggle(r)} style={{ margin: '0 16px 8px', padding: '10px 12px', borderRadius: 12, border: `1px solid ${ya ? (theme.accent || '#007AFF') : 'transparent'}`, background: ya ? `${theme.accent || '#007AFF'}14` : theme.surface, cursor: 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <div style={{ minWidth: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}>
                <span style={{ fontFamily: TYPO.fontDisplay, fontWeight: 600, color: ya ? (theme.accent || '#007AFF') : theme.text }}>{r.sku}</span> <span style={{ color: theme.textMuted }}>{r.descripcion}</span>
              </div>
              <span style={{ flexShrink: 0, width: 26, height: 26, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: ya ? (theme.accent || '#007AFF') : 'transparent', border: `1.5px solid ${ya ? (theme.accent || '#007AFF') : (theme.borderStrong || theme.border)}`, color: ya ? '#FFF' : theme.textMuted }}>{ya ? <Check size={14} strokeWidth={3} /> : <Plus size={14} />}</span>
            </div>
            <InfoSkuM r={r} x={refs.get(r.sku)} mesesKeys={mesesKeys} mesActualKey={mesActualKey} objetivo={objetivo} />
          </div>
        );
      })}
      {!cargando && filtrados.length > limite && <div style={{ padding: '4px 16px 16px' }}><Pill tone="gray" onClick={() => setLimite((n) => n + 40)}>Mostrar 40 más</Pill></div>}
    </HojaM>
  );
}
