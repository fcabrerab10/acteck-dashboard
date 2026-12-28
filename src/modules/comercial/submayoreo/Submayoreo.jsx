// Submayoreo (5.0.71 · 2026-12-17) · distribuidores indirectos que coordina Fernando. Sólo super admin.
// vista = 'lista' (Distribuidores: tabla tipo Análisis por cliente → página del distribuidor) | 'control'.
import React, { useEffect, useMemo, useState } from 'react';
import { useTheme } from '../../../lib/themeContext';
import { Recuadro, Cifras, RELLENO } from '../../../components/kit/EstiloV5';
import { Cargando, ControlesCabecera } from '../../../components/kit';
import { MontoAuto } from '../../../components/kit/Monto';
import { useRoadmap } from '../../../lib/queries';
import { moneyCompact } from '../../../lib/format';
import { useSubmayoreo } from './datos';
import { armarLista, totales, porEjecutivo, tonoCuota, haceDias, MESES } from './calculo';
import { Caja, Titulo, Tabla, PillRitmo, Pastilla, TresMeses, PctBarra, FiltrosBoton, Buscador, fmtPct, fmtM, colorTono, NormalYMemorias } from './piezas';
import PaginaDistribuidor from './PaginaDistribuidor';
import Control from './Control';
import Seguimiento from './Seguimiento';
import Potenciales from './Potenciales';

const sel = (theme) => ({ border: 0, borderRadius: 999, padding: '0 10px', height: 30, background: RELLENO, color: theme.text, fontSize: 12.5, fontFamily: 'inherit' });

export default function Submayoreo({ vista = 'lista', movil = false }) {
  const { theme } = useTheme();
  const hoy = useMemo(() => new Date(), []);
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [mes, setMes] = useState(hoy.getMonth() + 1);
  const [abierto, setAbierto] = useState(null);
  const [mini, setMini] = useState(null); // renglón con su mini desglose a la vista
  // Al abrir o cerrar un distribuidor la pantalla empieza arriba.
  useEffect(() => { document.querySelector('[data-scroll-principal]')?.scrollTo?.(0, 0); }, [abierto]);
  const [f, setF] = useState({ coordinador: 'todos', ejecutivo: 'todos', mayorista: 'todos', convenio: 'todos', estado: 'todos' });
  const [q, setQ] = useState('');
  const { data, isLoading, error } = useSubmayoreo(anio);
  const { data: roadmap = [] } = useRoadmap();

  // `todos` incluye a los clientes del radar (se siguen sin convenio: viven en Potenciales); `lista` = los distribuidores.
  const todos = useMemo(() => (data ? armarLista({ ...data, roadmap, anio, mes, hoy }) : []), [data, roadmap, anio, mes, hoy]);
  const lista = useMemo(() => todos.filter((r) => !r.radar), [todos]);
  const filtrada = useMemo(() => {
    const t = q.trim().toLowerCase();
    return lista.filter((r) => (f.ejecutivo === 'todos' || r.ejecutivo === f.ejecutivo)
      && (f.coordinador === 'todos' || r.coordinador === f.coordinador)
      && (f.convenio === 'todos' || r.convenio === f.convenio)
      && (f.estado === 'todos' || r.estado === f.estado)
      && (f.mayorista === 'todos' || r.mayIds.includes(Number(f.mayorista)))
      && (!t || `${r.nombre} ${r.alias || ''} ${r.d.rfc || ''} ${r.d.ciudad || ''}`.toLowerCase().includes(t)))
      .sort((a, b) => b.ytd - a.ytd);
  }, [lista, f, q]);

  if (isLoading || !data) return <Cargando pantalla="analisisClientes" />;
  if (error) return <Recuadro><div style={{ padding: 16, color: theme.red }}>No se pudo leer Submayoreo: {String(error.message || error)}</div></Recuadro>;

  const controles = (
    <ControlesCabecera>
      <select aria-label="Mes" value={mes} onChange={(e) => setMes(Number(e.target.value))} style={{ ...sel(theme), marginLeft: movil ? 12 : 0 }}>
        {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <select aria-label="Año" value={anio} onChange={(e) => setAnio(Number(e.target.value))} style={sel(theme)}>
        {[hoy.getFullYear(), hoy.getFullYear() - 1].map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
    </ControlesCabecera>
  );

  if (vista === 'control') return <>{controles}<Control data={data} anio={anio} movil={movil} /></>;
  if (vista === 'seguimiento' && !abierto) return <Seguimiento data={data} onAbrirDist={setAbierto} movil={movil} />;
  if (abierto) return <>{controles}<PaginaDistribuidor id={abierto} data={data} roadmap={roadmap} anio={anio} mes={mes} onVolver={() => setAbierto(null)} lista={lista} movil={movil} /></>;
  if (vista === 'potenciales') return <>{controles}<Potenciales data={data} lista={todos} anio={anio} mes={mes} hoy={hoy} onAbrirDist={setAbierto} movil={movil} /></>;

  const T = totales(lista, mes);
  const TF = totales(filtrada, mes);
  const ejecutivos = porEjecutivo(lista, mes);
  const nomMes = MESES[mes - 1];
  const uniq = (k) => [...new Set(lista.map((r) => r[k]).filter(Boolean))].sort().map((v) => [v, v]);
  const grupos = [
    { id: 'coordinador', label: 'Coordinador', valor: f.coordinador, opciones: uniq('coordinador') },
    { id: 'ejecutivo', label: 'Ejecutivo', valor: f.ejecutivo, opciones: uniq('ejecutivo') },
    { id: 'mayorista', label: 'Compra en el mayorista', valor: f.mayorista, opciones: data.mayoristas.map((m) => [String(m.idcliente), m.nombre]) },
    { id: 'convenio', label: 'Convenio', valor: f.convenio, opciones: uniq('convenio') },
    { id: 'estado', label: 'Estado', valor: f.estado, opciones: uniq('estado') },
  ];
  const tc = (p) => colorTono(theme, tonoCuota(p));
  const columnas = [
    { k: 'nombre', t: 'Distribuidor', izq: true, valor: (r) => r.nombre, max: 185, render: (r) => <span title={r.alias || r.nombre}><b style={{ fontWeight: 600 }}>{r.nombre}</b></span> },
    { desde: 820, k: 'ejecutivo', t: 'Ejecutivo', izq: true, valor: (r) => r.ejecutivo, render: (r) => <span style={{ color: theme.textMuted }}>{r.ejecutivo}</span> },
    { desde: 620, k: 'mesV', t: nomMes, valor: (r) => r.mesV, render: (r) => fmtM(r.mesV) },
    { k: 'ytd', t: mes === 12 ? 'Año' : `Ene–${nomMes}`, valor: (r) => r.ytd, render: (r) => <b style={{ fontWeight: 600 }}>{fmtM(r.ytd)}</b> },
    { desde: 1120, k: 'memYtd', t: 'Memorias', title: 'Memorias USB dentro de su compra (sí cuentan para la cuota)', valor: (r) => r.memYtd, render: (r) => (r.memYtd > 0 ? <span title={`negocio normal ${moneyCompact(r.ytd - r.memYtd)}`} style={{ color: '#FF9F0A' }}>{fmtM(r.memYtd)}</span> : <span style={{ color: theme.textMuted }}>—</span>) },
    { desde: 700, k: 'yoy', t: `vs ${anio - 1}`, valor: (r) => r.yoy, render: (r) => (r.yoy == null ? <span style={{ color: theme.textMuted }}>{r.ytd > 0 ? 'nuevo' : '—'}</span> : <span style={{ color: r.yoy >= 0 ? theme.green : theme.red }}>{r.yoy >= 0 ? '+' : '−'}{Math.abs(r.yoy).toFixed(0)} %</span>) },
    { k: 'pctCuota', t: 'Cuota', valor: (r) => r.pctCuota, title: 'Compra ÷ cuota, de enero al mes elegido', render: (r) => (r.cuotaYtd > 0 ? <span title={`${moneyCompact(r.ytd)} de ${moneyCompact(r.cuotaYtd)}`}><PctBarra pct={r.pctCuota} color={tc(r.pctCuota)} /></span> : <span style={{ color: theme.textMuted }}>sin cuota</span>) },
    { desde: 1200, k: 'mayoristas', t: 'Mayor.', title: 'Mayoristas en los que compra', valor: (r) => r.mayoristas },
    { desde: 1060, k: 'skus', t: 'SKUs', valor: (r) => r.skus },
    { desde: 1200, k: 'categorias', t: 'Categ.', title: 'Categorías que compra', valor: (r) => r.categorias },
    { desde: 820, k: 'dias', t: 'Última compra', valor: (r) => (r.dias == null ? null : -r.dias), render: (r) => <span style={{ color: r.dias != null && r.dias > 30 ? theme.orange : theme.textMuted }}>{haceDias(r.dias)}</span> },
    { desde: 430, k: 'ritmo', t: 'Ritmo', title: 'Últimos 3 meses contra los 3 anteriores (meses cerrados)', valor: (r) => (r.ritmo ? r.ritmo.pct ?? 1e6 : null), render: (r) => <PillRitmo ritmo={r.ritmo} /> },
  ];
  const pie = filtrada.length > 1 ? { nombre: `${filtrada.length} distribuidores`, mesV: fmtM(TF.mesV), ytd: fmtM(TF.ytd), memYtd: fmtM(TF.memYtd), yoy: TF.yoy == null ? '' : `${TF.yoy >= 0 ? '+' : '−'}${Math.abs(TF.yoy).toFixed(0)} %`, pctCuota: fmtPct(TF.pctCuota) } : null;

  return (
    <>
      {controles}
      <Recuadro>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 14 }}>
          <Cifras cols={movil ? undefined : 6} movil={movil} cifras={[
            { pro: true, eti: `Compra ${mes === 12 ? 'del año' : `de enero a ${nomMes.toLowerCase()}`} · ${T.n} distribuidores`, v: <MontoAuto v={T.ytd} />, progress: T.pctCuota, sub: `${fmtPct(T.pctCuota)} de ${moneyCompact(T.cuotaYtd)} de cuota${T.yoy != null ? ` · ${T.yoy >= 0 ? '+' : '−'}${Math.abs(T.yoy).toFixed(0)} % vs ${anio - 1}` : ''}` },
            { eti: `Compra de ${nomMes.toLowerCase()}`, v: <MontoAuto v={T.mesV} />, sub: T.cuotaMes > 0 ? `${fmtPct(T.pctMes)} de la cuota del mes` : 'sin cuota del mes' },
            { eti: 'Activos en el mes', v: T.activos, sub: `de ${T.n} · ${T.n - T.activos} sin compra` },
            { eti: 'En cuota', v: T.enCuota, sub: `de ${T.conCuota} con cuota · ${T.bajo80} abajo del 80 %` },
            { eti: 'SKUs por distribuidor', v: T.skusProm.toFixed(0), sub: `promedio · ${T.catsProm.toFixed(1)} categorías` },
          ]} />

          <NormalYMemorias ytd={T.ytd} memYtd={T.memYtd} mesV={T.mesV} memMes={T.memMes} cuotaYtd={T.cuotaYtd} movil={movil} nomMes={nomMes} periodo={mes === 12 ? `${anio}` : `enero a ${nomMes.toLowerCase()} de ${anio}`} />

          <Caja>
            <Titulo nota="tocar uno filtra la tabla">Por ejecutivo</Titulo>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
              {ejecutivos.map((e) => {
                const on = f.ejecutivo === e.nombre;
                return (
                  <button key={e.nombre} type="button" onClick={() => setF((x) => ({ ...x, ejecutivo: on ? 'todos' : e.nombre }))}
                    style={{ border: 0, textAlign: 'left', cursor: 'pointer', borderRadius: 18, padding: '11px 13px', background: on ? theme.text : RELLENO, color: on ? theme.bg : theme.text, fontFamily: 'inherit', display: 'grid', gap: 2 }}>
                    <span style={{ fontSize: 12, opacity: 0.7 }}>{e.nombre}</span>
                    <span style={{ fontSize: 19, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{moneyCompact(e.ytd)}</span>
                    <span style={{ fontSize: 11.5, opacity: 0.75 }}>{e.n} cuenta{e.n === 1 ? '' : 's'} · <span style={{ color: on ? 'inherit' : tc(e.pctCuota) }}>{fmtPct(e.pctCuota)}</span> de cuota</span>
                  </button>
                );
              })}
            </div>
          </Caja>

          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
              <Buscador valor={q} onCambio={setQ} placeholder="Buscar distribuidor, RFC o ciudad…" ancho={260} />
              <FiltrosBoton grupos={grupos} onCambio={(id, v) => setF((x) => ({ ...x, [id]: v }))} />
              <span style={{ marginLeft: 'auto', fontSize: 12, color: theme.textMuted }}>cuota <span style={{ color: theme.green }}>●</span> ≥ 100 % <span style={{ color: theme.orange }}>●</span> ≥ 80 % <span style={{ color: theme.red }}>●</span> menos</span>
            </div>
            <Tabla columnas={columnas} filas={filtrada} pie={pie} vacio="Ningún distribuidor con esos filtros" alto={movil ? 430 : 400} lote={500}
              onFila={(r) => setMini((m) => (m === r.id ? null : r.id))} expandida={mini}
              renderExpandida={(r, { ancho }) => {
                const may = new Map(data.mayoristas.map((m) => [m.idcliente, m.nombre]));
                const parte = (xs, nom) => xs.map((x) => `${nom(x.k)} ${x.pct.toFixed(0)} %`).join(' · ');
                const conteo = ancho != null && ancho < 1200 && r.skus ? `${ancho < 1060 ? `${r.skus} SKUs · ` : ''}${r.categorias} categorías${r.memYtd > 0 && ancho < 1120 ? ` · memorias ${moneyCompact(r.memYtd)}` : ''}` : '';
                const trozos = [ancho != null && ancho < 820 ? r.ejecutivo : '', conteo, parte(r.mayTop, (k) => may.get(k) || `#${k}`), parte(r.catTop, (k) => k), [r.convenio !== 'sin dato' ? `convenio ${r.convenio}` : '', r.fase, r.d.ciudad].filter(Boolean).join(' · ')].filter(Boolean);
                const tres = [2, 1, 0].map((k) => ({ eti: MESES[(mes - 1 - k + 12) % 12], v: r.doce[11 - k], actual: k === 0 }));
                return (
                  <div style={{ boxSizing: 'border-box', width: ancho || undefined, position: 'sticky', left: 0, background: RELLENO, borderRadius: 16, padding: 10, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 12, color: theme.textMuted, whiteSpace: 'normal' }}>
                    <TresMeses meses={tres} />
                    {ancho != null && ancho < 430 && r.ritmo ? <PillRitmo ritmo={r.ritmo} /> : null}
                    <span style={{ minWidth: 180, flex: 1, lineHeight: 1.5 }}>
                      {trozos.length ? trozos.map((t, i) => <span key={i}>{i ? <span style={{ opacity: 0.5 }}>{'   |   '}</span> : null}{t}</span>) : 'Sin compra en el período'}
                    </span>
                    <span style={{ flex: 'none' }}><Pastilla activo onClick={() => setAbierto(r.id)}>Ir a la página del distribuidor →</Pastilla></span>
                  </div>
                );
              }} />
          </div>
        </div>
      </Recuadro>
    </>
  );
}
