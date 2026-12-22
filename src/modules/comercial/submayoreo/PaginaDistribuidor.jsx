// Submayoreo · página de un distribuidor: por qué mayoristas compra, qué compra en cada uno, categorías y marcas
// en porcentaje, y el detalle por SKU (con oportunidades y lo que dejó de comprar como filtro de la misma tabla).
// 5.0.83 (Fernando: «ver todos los meses del año y filtrar por Q»): selector Año · Q1–Q4 arriba (deja en ese período
// las cifras, los mayoristas, las categorías, las marcas y el detalle) y la tabla por SKU con TODOS los meses del período;
// las columnas entran por prioridad según el ancho medido (`columnasQueCaben`), así nunca se desliza de lado.
import React, { useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useTheme } from '../../../lib/themeContext';
import { Recuadro, Cifras, RELLENO } from '../../../components/kit/EstiloV5';
import { GraficaLineas, Segmented } from '../../../components/kit';
import { MontoAuto } from '../../../components/kit/Monto';
import { moneyCompact, money, int } from '../../../lib/format';
import { armarPagina, tonoCuota, MESES, columnasQueCaben } from './calculo';
import Seguimiento from './Seguimiento';
import { Caja, Titulo, Tabla, Dona, FiltrosBoton, Buscador, Pastilla, fmtPct, fmtM, colorTono, PALETA, NormalYMemorias } from './piezas';

const Chip = ({ children }) => <span style={{ borderRadius: 999, padding: '2px 9px', fontSize: 11.5, background: RELLENO, whiteSpace: 'nowrap' }}>{children}</span>;

export default function PaginaDistribuidor({ id, data, roadmap, anio, mes, onVolver, movil = false }) {
  const { theme } = useTheme();
  const [mayorista, setMayorista] = useState(null); // idcliente
  const [categoria, setCategoria] = useState(null);
  const [marca, setMarca] = useState(null);
  const [mostrar, setMostrar] = useState('todos'); // todos | oportunidades | dejo
  const [unidad, setUnidad] = useState('$');
  const [q, setQ] = useState('');
  const [abierta, setAbierta] = useState(null);
  const [tri, setTri] = useState(null); // null = el año al corte · 1–4 = ese trimestre
  const trimestre = tri && (tri - 1) * 3 < mes ? tri : null; // un Q que todavía no empieza no se puede elegir

  const P = useMemo(() => armarPagina({ id, ...data, roadmap, anio, mes, mayorista, trimestre }), [id, data, roadmap, anio, mes, mayorista, trimestre]);
  const d = P.d;
  const per = P.periodo;
  const nomCorte = MESES[mes - 1];           // el mes elegido arriba (corte)
  const nomMes = MESES[P.mesRef - 1];        // el mes de la tarjeta: el del corte o el último del Q
  const rangoQ = per.q ? (per.desde === per.hasta ? MESES[per.desde - 1].toLowerCase() : `${MESES[per.desde - 1].toLowerCase()}–${MESES[per.hasta - 1].toLowerCase()}`) : '';
  const etiTotal = per.q ? `Q${per.q}` : mes === 12 ? 'Año' : `Ene–${nomCorte}`;
  const tc = colorTono(theme, tonoCuota(P.pctCuota));

  const datosMes = MESES.map((x, i) => ({ x, actual: i < mes ? P.meses[i] : null, anterior: P.anterior[i], cuota: P.cuotas[i] || null }));
  const series = [
    { key: 'actual', label: String(anio), tipo: 'principal' },
    { key: 'anterior', label: String(anio - 1), tipo: 'anterior' },
    { key: 'cuota', label: 'Cuota', tipo: 'cuota' },
  ];

  const top3 = P.mayoristas.slice(0, 3).reduce((s, m) => s + (m.pct || 0), 0);
  const maxMay = P.mayoristas[0]?.importe || 1;
  const nomMay = mayorista ? P.mayoristas.find((m) => m.idcliente === mayorista)?.nombre : null;

  const filas = useMemo(() => {
    const t = q.trim().toLowerCase();
    // «Todos» = lo que compró en el período (el año al corte o el Q); lo de la ventana del año anterior sólo sale en «Dejó de comprar».
    const conCompra = (r) => r.anioImp !== 0 || r.cal.slice(per.desde - 1, per.hasta).some((v) => v !== 0);
    const base = mostrar === 'oportunidades' ? P.oportunidades : mostrar === 'dejo' ? P.skus.filter((r) => r.dejo) : P.skus.filter(conCompra);
    return base.filter((r) => (!categoria || r.categoria === categoria) && (!marca || r.marca === marca)
      && (!t || `${r.sku} ${r.descripcion} ${r.familia} ${r.categoria} ${r.marca}`.toLowerCase().includes(t)))
      .sort((a, b) => (mostrar === 'oportunidades' ? 0 : a.orden - b.orden));
  }, [P, mostrar, categoria, marca, q, per.desde, per.hasta]);

  const cel = (r, i) => { const v = unidad === '$' ? r.cal[i] : r.calPz[i]; return v ? (unidad === '$' ? moneyCompact(v) : int(v)) : <span style={{ color: theme.textMuted, opacity: 0.5 }}>·</span>; };
  const skuCorto = (r) => <b style={{ fontWeight: 600 }}>{r.sku}</b>;
  const skuCon = (r, max) => <div style={{ maxWidth: max }}><b style={{ fontWeight: 600 }}>{r.sku}</b><div style={{ fontSize: 11.5, color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.descripcion}</div></div>;
  const colDesc = { k: 'descripcion', t: 'Descripción', izq: true, max: 200, render: (r) => <span title={r.descripcion} style={{ color: theme.textMuted, fontSize: 12 }}>{r.descripcion || r.familia || '—'}</span> };

  // Oportunidades: columnas fijas (no llevan meses).
  const columnasOport = [
    { k: 'sku', t: 'SKU', izq: true, valor: (r) => r.sku, render: (r, x) => (x?.ancho != null && x.ancho < 620 ? skuCon(r, Math.max(120, x.ancho - 190)) : skuCorto(r)) },
    { ...colDesc, desde: 620 },
    { desde: 700, k: 'categoria', t: 'Categoría', izq: true, valor: (r) => r.categoria, render: (r) => <span style={{ color: theme.textMuted }}>{r.categoria}</span> },
    { desde: 560, k: 'marca', t: 'Marca', izq: true, valor: (r) => r.marca },
    { k: 'compradores', t: 'Lo compran', valor: (r) => r.compradores, render: (r) => `${r.compradores} de ${r.nOtros}`, title: 'De los demás distribuidores, cuántos lo compraron este año' },
    { k: 'promedio', t: 'Cada uno en el año', valor: (r) => r.promedio, render: (r) => moneyCompact(r.promedio) },
  ];

  // Compra: todos los meses del período (enero al corte, o los del Q). Con muchos meses las celdas van apretadas; lo que
  // no quepa sale por prioridad: primero los meses más viejos, y la descripción baja al renglón del SKU.
  const mesesCols = [];
  for (let m = per.desde; m <= per.hasta; m++) mesesCols.push(m - 1);
  const columnasCompra = (ancho) => {
    const A = ancho || 1040;
    const apretado = mesesCols.length > 4 || A < 760;
    const wSku = A < 520 ? 138 : 98;
    // Dos niveles de apretado: el segundo (letra 11.5) sólo si con él caben TODOS los meses (Duo abierto en horizontal).
    const w1 = unidad === '$' ? 47 : 43, w2 = unidad === '$' ? 43 : 41, nM = mesesCols.length; // en piezas manda el encabezado (mes + flecha)
    const muy = apretado && wSku + 68 + nM * w1 + 8 > A && wSku + 64 + nM * w2 + 8 <= A;
    const wMes = !apretado ? 64 : muy ? w2 : w1;
    const cols = [
      { pri: 0, w: wSku, k: 'sku', t: 'SKU', izq: true, valor: (r) => r.sku },
      { pri: 20, w: 150, ...colDesc, max: mesesCols.length > 4 ? 170 : 220 },
      { pri: 24, w: 124, k: 'mays', t: 'Mayoristas', izq: true, max: 120, render: (r) => <span style={{ color: theme.textMuted, fontSize: 12 }}>{r.mayLista.map((m) => m.nombre.split(' ')[0]).join(' · ') || '—'}</span> },
      ...mesesCols.map((i) => ({ pri: 1 + (per.hasta - 1 - i), w: wMes, pad: muy ? 2 : apretado ? 3 : undefined, fs: muy ? 11.5 : apretado ? 12 : undefined, k: `m${i}`, t: MESES[i], valor: (r) => (unidad === '$' ? r.cal[i] : r.calPz[i]), render: (r) => cel(r, i) })),
      ...(mostrar === 'dejo' ? [{ pri: 0, w: 88, k: 'compraba', t: 'Compraba', valor: (r) => r.compraba, render: (r) => `${moneyCompact(r.compraba)}/mes` }] : []),
      { pri: 0, w: muy ? 64 : 68, pad: muy ? 4 : undefined, k: 'anioImp', t: etiTotal, valor: (r) => r.anioImp, render: (r) => <b style={{ fontWeight: 600 }}>{fmtM(r.anioImp)}</b> },
      { pri: 23, w: 54, k: 'pct', t: '%', valor: (r) => r.pct, title: 'Parte de la compra del distribuidor en el período', render: (r) => fmtPct(r.pct, 1) },
      { pri: 22, w: 56, k: 'anioPz', t: 'Pz', valor: (r) => r.anioPz, render: (r) => (r.anioPz ? int(r.anioPz) : '—') },
      { pri: 21, w: 80, k: 'precio', t: 'Precio ⌀', valor: (r) => r.precio, title: 'Importe ÷ piezas: el precio al que le vende el mayorista', render: (r) => (r.precio ? money(r.precio) : '—') },
    ];
    const caben = columnasQueCaben(cols, ancho);
    const conDesc = caben.some((c) => c.k === 'descripcion');
    // Sin columna de descripción, va bajo el SKU en lo que sobra de ancho.
    const sobra = A - caben.filter((c) => c.k !== 'sku').reduce((a, c) => a + c.w, 0) - 28;
    return caben.map((c) => (c.k === 'sku' ? { ...c, render: (r) => (conDesc ? skuCorto(r) : skuCon(r, Math.max(96, sobra))) } : c));
  };
  const columnas = mostrar === 'oportunidades' ? columnasOport : columnasCompra;

  const expandida = (r) => {
    if (!r.mayLista?.length) return null;
    const min = Math.min(...r.mayLista.filter((m) => m.precio > 0).map((m) => m.precio));
    return (
      <div style={{ background: RELLENO, borderRadius: 16, padding: '10px 14px', margin: '0 4px', display: 'grid', gap: 6, whiteSpace: 'normal' }}>
        <span style={{ fontSize: 12.5 }}>{r.descripcion}</span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {r.mayLista.map((m) => (
            <div key={m.idcliente} style={{ background: theme.surface, borderRadius: 12, padding: '7px 11px', fontSize: 12.5, display: 'grid', gap: 1, minWidth: 130 }}>
              <span style={{ color: theme.textMuted, fontSize: 11.5 }}>{m.nombre}</span>
              <b style={{ fontWeight: 600 }}>{moneyCompact(m.imp)} · {int(m.pz)} pz</b>
              <span style={{ color: r.mayLista.length > 1 && m.precio === min ? theme.green : theme.textMuted }}>{m.precio ? `${money(m.precio)} por pieza` : '—'}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const grupos = [
    { id: 'mostrar', label: 'Mostrar', valor: mostrar, opciones: [['oportunidades', `Oportunidades · ${P.oportunidades.length}`], ['dejo', `Dejó de comprar · ${P.dejaron}`]] },
    { id: 'mayorista', label: 'Mayorista', valor: mayorista ? String(mayorista) : 'todos', opciones: P.mayoristas.map((m) => [String(m.idcliente), m.nombre]) },
    { id: 'categoria', label: 'Categoría', valor: categoria || 'todos', opciones: P.categorias.map((c) => [c.nombre, c.nombre]) },
    { id: 'marca', label: 'Marca', valor: marca || 'todos', opciones: P.marcas.map((c) => [c.nombre, c.nombre]) },
  ];
  const cambio = (g, v) => {
    const x = v === 'todos' ? null : v;
    if (g === 'mostrar') setMostrar(x || 'todos');
    if (g === 'mayorista') setMayorista(x ? Number(x) : null);
    if (g === 'categoria') setCategoria(x);
    if (g === 'marca') setMarca(x);
    setAbierta(null);
  };
  const R = P.rebate;

  return (
    <Recuadro>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 14 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Pastilla onClick={onVolver}><ChevronLeft size={13} />Distribuidores</Pastilla>
          <span style={{ fontSize: 20, fontWeight: 700 }}>{d.nombre}</span>
          {d.alias ? <span style={{ color: theme.textMuted, fontSize: 13 }}>{d.alias}</span> : null}
          <Chip>{d.ejecutivo || 'Sin ejecutivo'}</Chip>
          {d.convenio ? <Chip>convenio {d.convenio}</Chip> : null}
          {d.fase ? <Chip>{d.fase}</Chip> : null}
          {d.ciudad ? <Chip>{[d.ciudad, d.estado].filter(Boolean).join(', ')}</Chip> : null}
          <span style={{ marginLeft: 'auto', maxWidth: '100%' }}>
            <Segmented size="sm" value={trimestre ? `q${trimestre}` : 'anio'} onChange={(v) => { setTri(v === 'anio' ? null : Number(v.slice(1))); setAbierta(null); }}
              options={[{ id: 'anio', label: 'Año', title: mes === 12 ? `Todo ${anio}` : `Enero a ${nomCorte.toLowerCase()} de ${anio}` },
                ...[1, 2, 3, 4].map((n) => ({ id: `q${n}`, label: `Q${n}`, disabled: (n - 1) * 3 >= mes, title: (n - 1) * 3 >= mes ? 'Todavía no empieza' : `${MESES[(n - 1) * 3]}–${MESES[Math.min(n * 3, mes) - 1]} de ${anio}` }))]} />
          </span>
        </div>

        <Cifras cols={movil ? undefined : 7} movil={movil} cifras={[
          { pro: true, eti: per.q ? `Compra de Q${per.q} · ${rangoQ}` : mes === 12 ? `Compra de ${anio}` : `Compra de enero a ${nomCorte.toLowerCase()}`, v: <MontoAuto v={P.ytd} />, progress: P.cuotaYtd > 0 ? P.pctCuota : null, color: undefined,
            sub: P.cuotaYtd > 0 ? `${fmtPct(P.pctCuota)} de ${moneyCompact(P.cuotaYtd)} de cuota${P.yoy != null ? ` · ${P.yoy >= 0 ? '+' : '−'}${Math.abs(P.yoy).toFixed(0)} % vs ${per.q ? `Q${per.q} ` : ''}${anio - 1}` : ''}` : 'sin cuota capturada' },
          { eti: nomMes, v: <MontoAuto v={P.mesV} />, sub: `mes anterior ${moneyCompact(P.mesAnt)}` },
          { eti: 'Mayoristas', v: P.mayoristas.filter((m) => m.importe > 0).length, sub: P.mayoristas.length > 3 ? `3 hacen el ${top3.toFixed(0)} %` : 'donde compra' },
          { eti: 'SKUs', v: P.skusAnio, sub: `${P.oportunidades.length} oportunidades` },
          { eti: 'Categorías', v: P.categorias.filter((c) => c.nombre !== 'Sin categoría').length, sub: P.categorias[0] ? `${P.categorias[0].nombre} ${fmtPct(P.categorias[0].pct)}` : '' },
          { eti: `Rebate Q${R.q}`, v: R.cuota > 0 ? fmtPct(R.pct) : '—', color: R.cuota > 0 ? colorTono(theme, tonoCuota(R.pct)) : undefined,
            sub: R.cuota <= 0 ? 'sin cuota' : R.tasa > 0 ? `${R.tasa} % = ${moneyCompact(R.monto)}` : `faltan ${moneyCompact(R.falta)}` },
        ]} />

        {P.memYtd > 0 ? <NormalYMemorias ytd={P.ytd} memYtd={P.memYtd} mesV={P.mesV} memMes={P.memMes} cuotaYtd={P.cuotaYtd} movil={movil} nomMes={nomMes} periodo={per.q ? `Q${per.q} de ${anio}` : mes === 12 ? `${anio}` : `enero a ${nomCorte.toLowerCase()} de ${anio}`} /> : null}

        <div className="rej-angosta" style={{ display: 'grid', gridTemplateColumns: movil ? 'minmax(0, 1fr)' : 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 10 }}>
          <Caja>
            <Titulo nota={`${anio} contra ${anio - 1} y la cuota`}>Compra por mes</Titulo>
            <GraficaLineas datos={datosMes} series={series} alto={210} mesActivo={P.mesRef - 1} />
          </Caja>
          <Caja>
            <Titulo nota={`${per.q ? `Q${per.q} · ` : ''}tocar uno filtra el detalle`}>Por qué mayoristas compra</Titulo>
            <div style={{ display: 'grid', gap: 2 }}>
              {P.mayoristas.map((m, i) => {
                const on = mayorista === m.idcliente;
                return (
                  <button key={m.idcliente} type="button" onClick={() => { setMayorista(on ? null : m.idcliente); setAbierta(null); }}
                    style={{ border: 0, cursor: 'pointer', fontFamily: 'inherit', color: theme.text, textAlign: 'left', display: 'grid', gridTemplateColumns: 'minmax(90px, 1fr) minmax(40px, 1.2fr) 62px 48px 52px', gap: 8, alignItems: 'center', padding: '6px 8px', borderRadius: 10, fontSize: 13, background: on ? RELLENO : 'transparent', fontVariantNumeric: 'tabular-nums' }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.nombre}</span>
                    <span style={{ height: 8, borderRadius: 9, background: RELLENO, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', borderRadius: 9, width: `${Math.max(2, m.importe / maxMay * 100)}%`, background: PALETA[i % PALETA.length] }} /></span>
                    <span style={{ textAlign: 'right', fontWeight: 600 }}>{moneyCompact(m.importe)}</span>
                    <span style={{ textAlign: 'right' }}>{fmtPct(m.pct)}</span>
                    <span style={{ textAlign: 'right', color: theme.textMuted, fontSize: 12 }}>{m.skus} sku</span>
                  </button>
                );
              })}
              {!P.mayoristas.length ? <span style={{ color: theme.textMuted, fontSize: 13 }}>Sin compra en el período</span> : null}
            </div>
          </Caja>
        </div>

        <div className="rej-angosta" style={{ display: 'grid', gridTemplateColumns: movil ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
          <Caja>
            <Titulo nota={`% de su compra${per.q ? ` en Q${per.q}` : ''} · tocar filtra el detalle`}>Categorías</Titulo>
            <Dona filas={P.categorias} centro={moneyCompact(P.total)} sub={`${P.skusAnio} SKUs`} elegido={categoria} onElegir={(c) => { setCategoria(c); setAbierta(null); }} />
          </Caja>
          <Caja>
            <Titulo nota={`% de su compra${per.q ? ` en Q${per.q}` : ''} · tocar filtra el detalle`}>Marcas</Titulo>
            <Dona filas={P.marcas} centro={moneyCompact(P.total)} sub={`${P.marcas.length} marca${P.marcas.length === 1 ? '' : 's'}`} elegido={marca} onElegir={(c) => { setMarca(c); setAbierta(null); }} />
          </Caja>
        </div>

        <Caja>
          <Titulo nota={[mostrar === 'oportunidades' ? 'lo compran otros distribuidores y este no' : mostrar === 'dejo' ? 'compraba y lleva 3 meses o más sin hacerlo' : 'orden del roadmap', mostrar === 'oportunidades' ? null : per.q ? `Q${per.q} · ${rangoQ}` : mes === 12 ? 'enero a diciembre' : `enero a ${nomCorte.toLowerCase()}`, nomMay ? `en ${nomMay}` : null, categoria, marca].filter(Boolean).join(' · ')}
            derecha={<span style={{ fontSize: 12, color: theme.textMuted }}>{filas.length} SKUs</span>}>Detalle por SKU</Titulo>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
            <Buscador valor={q} onCambio={setQ} placeholder="Buscar SKU, familia, categoría…" ancho={250} />
            <FiltrosBoton grupos={grupos} onCambio={cambio} />
            {mostrar !== 'oportunidades' ? <Segmented size="sm" value={unidad} onChange={setUnidad} options={[{ id: 'pz', label: 'Piezas' }, { id: '$', label: '$' }]} /> : null}
          </div>
          <Tabla columnas={columnas} filas={filas} lote={50} filaKey={(r) => r.sku} expandida={abierta} renderExpandida={expandida}
            onFila={mostrar === 'oportunidades' ? undefined : (r) => setAbierta((a) => (a === r.sku ? null : r.sku))}
            vacio={mostrar === 'oportunidades' ? 'Sin oportunidades con esos filtros' : mostrar === 'dejo' ? 'No ha dejado de comprar nada' : 'Sin compra con esos filtros'} />
        </Caja>

        <Seguimiento data={data} distribuidor={d} movil={movil} />
      </div>
    </Recuadro>
  );
}
