// Hoja de control de pagos por cliente (2026-12-21). Fernando lleva una hoja por cliente y año («Gestión de Creación,
// Control y Administración VENDOR»): cuota, facturación, lo que se descuenta, alcance, los fondos que genera, las
// condiciones, el saldo de cada fondo y los eventos pagados con su folio. Cada cliente y cada año la tienen acomodada
// distinto, así que se lee por sus encabezados, no por celdas fijas, y se guarda TAL CUAL: sus saldos mandan aunque la
// aritmética no cierre (decisión de Fernando). Puro: recibe la hoja como arreglo de renglones.

const T = (v) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
const U = (v) => T(v).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const vacio = (v) => v == null || T(v) === '';
const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const esFecha = (v) => v instanceof Date && !Number.isNaN(v.getTime());

// «Apr-26» en la hoja es mes y año: el día que trae la celda es un accidente de cómo se tecleó.
export const valor = (v) => {
  if (esFecha(v)) return `${v.getUTCFullYear()}-${String(v.getUTCMonth() + 1).padStart(2, '0')}`;
  if (typeof v === 'number') return Math.round(v * 1e6) / 1e6;
  const t = T(v);
  return t === '' || /^#(DIV|REF|N\/A|VALUE)/i.test(t) ? null : t;
};

const celda = (rows, r, c) => (rows[r] ? rows[r][c] : null);

// Encabezados seguidos hacia la derecha desde (r, c); tolera un hueco (hay hojas con una columna vacía en medio).
function encabezados(rows, r, c, { tope = 12, alto = null } = {}) {
  const cols = []; let huecos = 0;
  for (let j = c; j < c + tope; j += 1) {
    const v = celda(rows, r, j);
    if (vacio(v)) { huecos += 1; if (huecos > 1) break; continue; }
    if (alto && j > c && alto(U(v))) break;
    huecos = 0; cols.push({ j, label: T(v) });
  }
  return cols;
}

function filasDe(rows, r0, cols, parar) {
  const filas = [];
  for (let r = r0; r < rows.length && r < r0 + 40; r += 1) {
    const primero = celda(rows, r, cols[0].j);
    if (vacio(primero) || (parar && parar(U(primero)))) break;
    filas.push(cols.map((c) => valor(celda(rows, r, c.j))));
  }
  return filas;
}

const tituloArriba = (rows, r, c) => { for (let k = 1; k <= 2; k += 1) { const v = celda(rows, r - k, c); if (!vacio(v)) return T(v); } return ''; };
const ES_TITULO = (u) => /^(FONDO|ADMINISTRACION|NOMBRE DEL EVENTO|\*|MES$|TRIMESTRE$)/.test(u);

/** Lee una hoja de control. rows = arreglo de renglones (arreglo de celdas; fechas como Date). */
export function leerHojaControl(rows) {
  const out = { kam: null, empresa: null, meses: null, condiciones: [], fondos: [], eventos: [] };
  for (let r = 0; r < Math.min(rows.length, 8); r += 1) {
    (rows[r] || []).forEach((v, j) => {
      if (/NOMBRE KAM/.test(U(v))) out.kam = T(celda(rows, r, j + 1)) || null;
      if (U(v) === 'EMPRESA') out.empresa = T(celda(rows, r, j + 1)) || null;
    });
  }
  for (let r = 0; r < Math.min(rows.length, 140); r += 1) {
    const row = rows[r] || [];
    for (let j = 0; j < row.length; j += 1) {
      const u = U(row[j]); if (!u) continue;
      // 1 · Tabla del año: MES | CUOTAS | FACTURACIÓN…
      if (!out.meses && u === 'MES' && /^CUOTA/.test(U(row[j + 1]))) {
        const cols = encabezados(rows, r, j, { tope: 16, alto: (x) => /^LIMITE|^CUMPLIMIENTO|^CONDICIONES|^NOTA/.test(x) });
        const filas = [];
        for (let k = r + 1; k < rows.length && k < r + 30; k += 1) {
          const e = U(celda(rows, k, j));
          if (!e) { if (filas.length && filas[filas.length - 1].tipo === 'anio') break; continue; }
          const tipo = MESES.includes(e) ? 'mes' : e === 'TOTAL' ? 'q' : /^TOTAL EJERCICIO/.test(e) ? 'anio' : null;
          if (!tipo) break;
          filas.push({ tipo, v: cols.map((c) => valor(celda(rows, k, c.j))) });
          if (tipo === 'anio') break;
        }
        out.meses = { cols: cols.map((c) => c.label), filas };
      }
      // 2 · Condiciones: escalones de alcance → % de cada fondo.
      if (/^LIMITE INFERIOR|^CUMPLIMIENTO$/.test(u)) {
        const cols = encabezados(rows, r, j, { tope: 7 });
        const filas = filasDe(rows, r + 1, cols, (x) => /^LIMITE|^CONDICIONES|^NOTA|^DATOS/.test(x));
        if (filas.length) out.condiciones.push({ titulo: tituloArriba(rows, r, j) || 'Condiciones', cols: cols.map((c) => c.label), filas });
      }
      // 3 · Fondos: periodo | saldo inicial | generó | apoyo | saldo final (y las tablas de «se cumplió» / utilidad).
      if (/^SALDO A INICIO|^INICIO DE MES|SE CUMPLIO|^UTILIDAD BRUTA$/.test(u) && j > 0 && !vacio(celda(rows, r, j - 1))) {
        const cols = encabezados(rows, r, j - 1, { tope: 7, alto: (x) => /^MES$|^TRIMESTRE$/.test(x) });
        const filas = filasDe(rows, r + 1, cols, ES_TITULO);
        if (filas.length) out.fondos.push({ titulo: tituloArriba(rows, r, j - 1) || 'Fondo', cols: cols.map((c) => c.label), filas });
      }
      // 4 · Eventos pagados de cada fondo, con su folio.
      if (u === 'NOMBRE DEL EVENTO') {
        const cols = encabezados(rows, r, j, { tope: 7, alto: (x) => x === 'NOMBRE DEL EVENTO' });
        const filas = filasDe(rows, r + 1, cols, (x) => x.startsWith('*') || x === 'NOMBRE DEL EVENTO')
          .filter((f) => f.some((x, k) => k > 0 && !/NUMERO DE PAGOS/.test(U(cols[k].label)) && x != null && x !== 0)); // un rebate en $0 y sin folio no es un evento
        if (filas.length) out.eventos.push({ titulo: tituloArriba(rows, r, j) || 'Eventos', cols: cols.map((c) => c.label), filas });
      }
    }
  }
  return out;
}

export const anioDeHoja = (nombre) => { const m = /CONTROL\s+(20\d\d)/i.exec(String(nombre || '')); return m ? Number(m[1]) : null; };

// ── Lectura para la pantalla ─────────────────────────────────────────────────────────────────────────────────────
const col = (cols, re) => cols.findIndex((c) => re.test(U(c)));

/** Cómo se pinta una columna: 'pct' · 'dinero' · 'entero' · 'texto'. */
export function formatoColumna(label) {
  const u = U(label);
  if (/\(%\)|^%|ALCANCE|^FONDO (DE )?(MKT|MERCADOTECNIA|MARKETING)$|^FONDOS DE MARKETING$|FONDO DIRECTO GENERACION|FONDO PARA GENERACION|^\(%\)|FONDO ACTECK UB|UTILIDAD BRUTA|^MKT$|^REBATE$/.test(u)) return 'pct';
  if (/NUMERO DE PAGOS/.test(u)) return 'entero';
  if (/FOLIO|FECHA|NOMBRE|^MES$|TRIMESTRE|CUMPLI|OBSERVACIONES|NOTA|LIMITE SUPERIOR/.test(u)) return u.startsWith('LIMITE') ? 'pct' : 'texto';
  if (/LIMITE INFERIOR/.test(u)) return 'pct';
  return 'dinero';
}

/** Etiqueta corta de una columna de la hoja (con las palabras del dashboard). */
export function etiquetaColumna(label) {
  const u = U(label);
  if (u === 'MES') return 'Mes';
  if (/^CUOTA/.test(u)) return 'Cuota';
  if (/^FACT\S* NETA SELL OUT/.test(u)) return 'Sell out';
  if (/^FACT\S* NETA/.test(u)) return 'Facturación neta';
  if (/A DESC/.test(u)) return 'A descontar';
  if (/TOTAL BASE/.test(u)) return 'Base';
  if (/^%( ALCANCE)?$/.test(u)) return 'Alcance';
  if (/SALDO A INICIO|^INICIO DE MES/.test(u)) return 'Saldo inicial';
  if (/^APOYO/.test(u)) return 'Se le dio';
  if (/SALDO FINAL/.test(u)) return 'Saldo final';
  if (/NUMERO DE PAGOS/.test(u)) return 'Pagos';
  if (/NOMBRE DEL EVENTO/.test(u)) return 'Evento';
  if (/COSTO TOTAL/.test(u)) return 'Monto';
  if (/^FECHA/.test(u)) return 'Fecha';
  if (/LIMITE INFERIOR/.test(u)) return 'Desde';
  if (/LIMITE SUPERIOR/.test(u)) return 'Hasta';
  // Fondos: «FONDO DIRECTO SELL OUT (ACCESORIOS)» → «Accesorios», «FONDO DE MKT($)» → «MKT $».
  if (/FONDO|GENERACION SELL OUT/.test(u) && !/SALDO/.test(u)) {
    const cat = /\((ACCESORIOS|SILLAS|MONITORES)\)|SELL OUT (ACCESORIOS|MONITORES|SILLAS)/.exec(u);
    const base = cat ? (cat[1] || cat[2]).toLowerCase().replace(/^./, (c) => c.toUpperCase()) : /MKT|MERCADOTECNIA|MARKETING/.test(u) ? 'MKT' : /ACTECK/.test(u) ? 'Acteck' : /SELL OUT|DIRECTO/.test(u) ? 'Sell out' : null;
    if (base) return `${base}${/\(\$\)|\$\)/.test(u) ? ' $' : /%/.test(u) ? ' %' : ''}`;
  }
  const t = T(label).toLowerCase().replace(/\bmkt\b/g, 'MKT').replace(/\bacteck\b/g, 'Acteck').replace(/\brevko\b/g, 'Revko');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Resumen de una hoja para la lista de clientes: alcance del año, lo generado, lo dado y el saldo de cada fondo. */
export function resumenHoja(datos) {
  const r = { cuota: null, facturado: null, alcance: null, fondos: [], generado: 0, dado: 0, saldo: 0, eventos: 0, pagadoEventos: 0 };
  const m = datos?.meses;
  if (m) {
    const anio = m.filas.find((f) => f.tipo === 'anio') || null;
    const iC = col(m.cols, /^CUOTA/), iF = col(m.cols, /^FACT\S* NETA/), iP = col(m.cols, /^%( ALCANCE)?$/);
    const suma = (i) => m.filas.filter((f) => f.tipo === 'mes').reduce((s, f) => s + (typeof f.v[i] === 'number' ? f.v[i] : 0), 0);
    r.cuota = anio && typeof anio.v[iC] === 'number' ? anio.v[iC] : suma(iC);
    r.facturado = anio && typeof anio.v[iF] === 'number' ? anio.v[iF] : suma(iF);
    r.alcance = r.cuota > 0 ? r.facturado / r.cuota : (anio && typeof anio.v[iP] === 'number' ? anio.v[iP] : null);
  }
  for (const f of datos?.fondos || []) {
    const iFin = col(f.cols, /SALDO FINAL/), iAp = col(f.cols, /^APOYO/), iIni = col(f.cols, /SALDO A INICIO|^INICIO DE MES/);
    if (iFin < 0) continue;
    const n = (x) => (typeof x === 'number' ? x : 0);
    const iGen = iIni + 1;
    const generado = f.filas.reduce((s, x) => s + n(x[iGen]), 0), dado = iAp >= 0 ? f.filas.reduce((s, x) => s + n(x[iAp]), 0) : 0;
    const ult = [...f.filas].reverse().find((x) => typeof x[iFin] === 'number');
    const saldo = ult ? ult[iFin] : 0;
    r.fondos.push({ titulo: f.titulo, inicial: n(f.filas[0]?.[iIni]), generado, dado, saldo });
    r.generado += generado; r.dado += dado; r.saldo += saldo;
  }
  for (const e of datos?.eventos || []) {
    const iM = col(e.cols, /COSTO TOTAL/);
    r.eventos += e.filas.length; r.pagadoEventos += e.filas.reduce((s, x) => s + (typeof x[iM] === 'number' ? x[iM] : 0), 0);
  }
  return r;
}

/** Eventos de la hoja en una sola lista (para comparar contra lo capturado en Pagos). */
export function eventosPlanos(datos) {
  const out = [];
  for (const e of datos?.eventos || []) {
    const i = { n: col(e.cols, /NOMBRE/), m: col(e.cols, /COSTO TOTAL/), p: col(e.cols, /NUMERO DE PAGOS/), f: col(e.cols, /^FECHA/), o: col(e.cols, /FOLIO/) };
    for (const x of e.filas) out.push({ fondo: e.titulo, nombre: x[i.n], monto: typeof x[i.m] === 'number' ? x[i.m] : 0, pagos: x[i.p] ?? null, fecha: i.f >= 0 ? x[i.f] : null, folio: i.o >= 0 && x[i.o] != null ? String(x[i.o]) : null });
  }
  return out;
}
