// Acteck Ciudad · modelo (puro, sin React ni three). Pruebas: scripts/test-ciudad-modelo.mjs
//
// Convierte los datos del dashboard en un «mapa-ciudad»: México estilizado donde cada ciudad real es un distrito
// con las tiendas (sucursales) de los clientes que venden ahí, Acteck está en Guadalajara (oficina + CEDIS),
// Manzanillo es el puerto por donde llegan los contenedores, y por las carreteras van los camiones (facturas)
// y los vendedores (equipo comercial del ERP) hacia los clientes que atienden.
// Regla de Fernando: NADA escala por el tamaño del cliente; lo que se ve es actividad (luces, movimiento).
import { estadoCobertura, PERFILES } from '../../lib/cobertura.js';
import { normalizarMarca, marcaDeSku } from '../../lib/marcas.js';
import { pedidos as pedidosPcs, resumen as resumenPcs } from '../comercial/pcs/calculo.js'; // Acteck PCs: mismas cuentas que la sección (archivo puro)


// 4.7.15: `numero()` lee montos y conteos en texto con «$», comas o espacios («$5,000», « 1,200 ») como número (antes 0:
// cartera, inventario, piezas y ventas de esas filas no sumaban); vacío, booleano, objeto, NaN o Infinity → 0.
// 4.7.72: también «12%» / « 45 % » (como `porcentaje()`; antes 0).
// 4.12.53: negativo contable entre paréntesis («(1,500)», «$(2,000)») se lee negativo (antes 0: una nota de crédito o un
// ajuste de Sheets no restaba); «()» vacío sigue siendo basura.
// 4.12.82: una unidad al final tras el número («3 días», «45 d», «1 200 pz», «24 °C», «$5,000 MXN») se ignora (antes 0 o
// vacío: DSO, temperatura, piezas y ETA en texto no salían); la unidad sola («días», «pz») sigue siendo basura.
// 4.12.109: más unidades de conteo del ERP/Sheets: «pzs», «pcs», «pc», «u», «tiendas», «sucursales», «clientes», «cajas»,
// «tarimas», «contenedores», «personas», «SKUs» y «días hábiles/naturales» (antes 0: «1,500 pzs» salía «0 pz»).
// 4.15.6: también el singular y otras formas («1 día hábil», «1 día natural», «2 días laborables», «3 días de calendario»; antes 0/sin texto).
// 4.12.150: la unidad también va tras el múltiplo («1.2 mil pz», «2.5k piezas», «3 millones de unidades») y cuentan «pendientes»,
// «hechas» y «tareas» («3 pendientes», «12 tareas»); antes 0 («0 pz», «0 pendientes hoy»).
const UNIDAD_FINAL = /(\d|\)|(?<=\d\s*)(?:k|mil|mill[oó]n(?:es)?|mdp|mm))\s*(?:(?:de\s+)?(?:piezas?|pzas?|pzs|pz|pcs?|unidades?|uds?)(?=\.?$)|pendientes?|hechas?|tareas?|piezas?|pzas?|pzs|pz|pcs?|d[ií]as?(?:\s+(?:h[aá]bil(?:es)?|natural(?:es)?|laborables?|de\s+calendario))?|d|°\s*c?|grados?|mxn|pesos?(?:\s+mexicanos)?|unidades?|uds?|u|tiendas?|sucursal(?:es)?|clientes?|cajas?|tarimas?|contenedor(?:es)?|personas?|skus?)\.?$/i;
// 4.12.94: coma decimal de Sheets/Excel en español («24,5», «-3,2», «45,5 días», «$1,50»): una sola coma con 1–2 dígitos
// detrás y sin puntos es decimal (antes «24,5» se leía 245: «245°», «DSO 455 días»); «1,200» / «1,234,567» siguen siendo miles.
const COMA_DECIMAL = /^([-+(]?\s*\$?\s*\(?\s*-?\d+),(\d{1,2}\s*%?\)?)$/;
// 4.12.95: montos abreviados («1.2M», «$1.5 M», «2.5K», «3 mil», «1.5 millones», «4 MDP», «(1,5 M)») y «MXN» al inicio
// («MXN 5,000») se leen (antes 0: «$0» en tarjetas y cifras); la «m» minúscula sola no es millón (metros/minutos: sigue basura).
// 4.12.128: «mil millones» (1e9, como dicen los reportes: «3 mil millones», «1.2 mil millones») y la moneda tras el múltiplo
// («2 millones de pesos», «5 mil pesos», «1.5 M de MXN») se leen; antes 0. «mdd»/«USD» siguen fuera: no son pesos.
const MULTIPLO = /(\d)\s*(mil\s+mill[oó]n(?:es)?|k|mil|mm|mdp|m|mill[oó]n(?:es)?|mill?s?\.?)(?:\s+(?:de\s+)?(?:pesos|mxn))?\s*(\)?)$/i;
// 4.12.118: el signo menos tipográfico («−12» U+2212, «–5» / «—5» guiones largos, «－», como los pegan Excel, Word o una
// hoja con formato) se lee como «-» (antes «−12» valía 0 y el porcentaje salía «—»).
const MENOS = /[\u2212\u2012\u2013\u2014\uFE63\uFF0D]/g;
// 4.12.123: «M.N.» / «MN» (moneda nacional, como en facturas: «$1,200.00 M.N.», «1,200 pesos M.N.») al final y «MX$» / «M.N.» al
// inicio se leen como pesos (antes 0: «$0» en tarjetas y cifras). «USD» sigue fuera a propósito: no se suma como pesos.
const MN_FINAL = /(\d|\)|pesos?|mxn)\s*m\.?\s?n\.?$/i;
// 4.12.124: apóstrofo, comilla tipográfica o guion bajo como separador de miles («1'200,000», «1’200.50», «1_200_000», como Excel
// en configuración suiza o un CSV de sistema): sólo entre un dígito y grupos de tres. Antes salían 0.
const MILES_RAROS = /(\d)['’_](?=\d{3}(?!\d))/g;
// 4.12.127: miles con punto y decimales con coma, como Excel/Sheets en configuración europea o latina («1.200,50», «$1.234.567,89»,
// «1.200.000») y miles con espacio + coma decimal («1 200,5»): antes «1.200,50» se leía 1.2005 y «1.200.000» valía 0. Un solo
// punto sin coma («1.200») sigue siendo decimal (ambiguo).
const PUNTO_MILES = /(\d{1,3}(?:\.\d{3})+),(\d+)(?!\d)|(\d{1,3}(?:\.\d{3}){2,})(?![\d.,])|(\d{1,3}(?:[ \u00a0\u202f]\d{3})+),(\d{1,2})(?![\d.,])/g;
// 4.12.135: el negativo con el signo al final, como exportan SAP y otros ERP («1,200-», «$1,200.50-», «12.5 %-», «1,200 MXN-»):
// se lee como negativo (antes 0 / «—»). Sólo con el «-» pegado: «3 - » sigue siendo rango incompleto y «-5-» / «1-2» basura.
const MENOS_FINAL = /^(\$?\s*\d(?:[\d.,'’_ \u00a0\u202f]*\d)?(?:\s*%|\s*mxn)?)-$/i;
const sinPuntoMiles = (t) => t.replace(PUNTO_MILES, (_, a, b, c, d, e) => a ? `${a.replace(/\./g, '')}.${b}` : c ? c.replace(/\./g, '') : `${d.replace(/[ \u00a0\u202f]/g, '')}.${e}`);
// 4.12.181: valores aproximados, como se capturan a mano en hojas y notas («~12 %», «≈ $1,200», «aprox. 24 °C», «ca. 45 días»,
// «alrededor de 3 mil», «12.5 % aprox.»): se quita la marca y se lee el número (antes 0 / «—» / sin texto). «±» no: es tolerancia.
const APROX = /^(?:[~∼≈]|(?:aprox(?:\.|imadamente)?|approx\.?|ca\.|cerca\s+de|alrededor\s+de)(?=\s|\$|\d|\())\s*|\s*(?:aprox(?:\.|imadamente)?|approx\.?)$|\s*\(\s*(?:aprox(?:\.|imadamente)?|approx\.?)\s*\)$/gi;
// 4.12.182: etiqueta con «:» o «=» al inicio, como se pega de un reporte o una nota («Total: $1,200», «Venta = 1,200», «Saldo
// vencido: (5,000)»): se aparta (antes 0). Sin «:»/«=» no se quita nada (no adivina). «$1,200.-» (pesos exactos, como en facturas y
// cheques) se lee 1,200 y «pesos mexicanos» cuenta como pesos; antes 0. «1,200-» sigue siendo el negativo de SAP.
const ETIQUETA_NUM = /^\p{L}[\p{L}\s.]{0,30}?\s*[:=]\s*(?=[-+−–(~≈$\d]|mxn|m\.?\s?n\.?\s*[$\d(]|(?:un|medio)\s+mill)/iu;
const PESOS_EXACTOS = /(\d)\s*\.-$/;
// 4.12.185: montos compuestos dichos como se escriben a mano («12 mil 500», «$1 millón 200 mil», «2 millones 350 mil 100»,
// «1 millón 500 pesos»): se suman las partes (antes 0). Sólo enteros de hasta tres cifras por parte; «12 mil 500 mil» sigue basura.
const COMPUESTO = /^([-+]?\$?\s*)(\d{1,3})\s+(mill[oó]n(?:es)?|mil)\s+(\d{1,3})(\s+mil(?:\s+(\d{1,3}))?)?$/i;
const compuesto = (t) => { const m = COMPUESTO.exec(t); if (!m) return t; const mill = !/^mil$/i.test(m[3]);
  if (!mill && m[5]) return t; const v = mill ? m[2] * 1e6 + m[4] * (m[5] ? 1e3 : 1) + (Number(m[6]) || 0) : m[2] * 1e3 + Number(m[4]); return m[1] + v; };
// 4.12.188: «un millón» / «medio millón» con letra, como se escribe en notas y correos («un millón de pesos», «$medio millón»,
// «Total: un millón 200 mil»): «un» = 1 y «medio» = 0.5 (antes 0). Sólo ante «millón»: «un mil» / «medio» solos siguen basura.
const UN_MILLON = /^([-+]?\$?\s*)(un|medio)\s+(?=mill[oó]n(?![\p{L}]))/iu;
// 4.12.197: tolerancia tras el valor, como se anota en mediciones y estimados («1,200 ± 50», «12 % ±2», «24 °C +/- 1», «45 días
// ± 5»): se aparta y queda el valor central (antes 0 / «—»). «±5» solo (sin valor central) sigue basura.
const TOLERANCIA = /(\d\s*(?:%|[°º˚]\s*[cfk]?|\p{L}[\p{L}.]{0,11})?)\s*(?:±|\+\s*\/\s*-|\+\s*-(?=\s*\d))\s*\d[\d.,]*(?=\s*(?:%|[\p{L}°$].*)?$)/iu;
// 4.19.20: marca de IVA al final, como se captura en hojas de compras, cotizaciones y notas («$500 + IVA», «1,200 más IVA»,
// «$1,200 IVA incluido», «$1,000 c/IVA», «s/IVA», «sin IVA», «1.2 M + I.V.A.»): se aparta y queda el monto escrito (antes 0 / «$0»).
// Pide espacio o signo antes («positiva» no se toca) y un valor antes de la marca («IVA» / «+ IVA» solos siguen basura).
const IVA_FINAL = /(?<=[\d).%\p{L}])(?:\s*\+\s*|\s+(?:m[aá]s|con|sin|incluye)\s+|\s*\b[cs]\s*\/\s*|\s+)i\.?\s?v\.?\s?a\.?(?:\s+incl(?:uido|\.)?)?$/iu;
// 4.19.23: moneda nacional entre paréntesis al final, como se rotulan columnas y totales en reportes y hojas («1,200 (MXN)»,
// «$1,200.00 (M.N.)», «1.2 M (pesos)», «(1,200) (MXN)»): se aparta y queda el monto (antes 0 / «$0»). «(USD)» sigue fuera a
// propósito (no son pesos) y «(MXN)» solo sigue basura.
const MONEDA_PAREN = /(?<=[\d).%\p{L}])\s*\(\s*(?:mxn|m\.?\s?n\.?|pesos?(?:\s+mexicanos)?)\s*\)$/iu;
// 4.19.26: marca de nota al pie tras el valor, como se anotan cifras en hojas y reportes («$1,200*», «12 %*», «1,200 **»,
// «$500 + IVA*», «1,200†»): se aparta y queda el valor (antes 0 / «$0» / «—»). Pide un valor antes («*» solo sigue basura).
const NOTA_FINAL = /(?<=[\d).%\p{L}])\s*[*†‡]+$/u;
function textoNum(s, quita) {
  let t = sinPuntoMiles(s.trim().replace(NOTA_FINAL, '').replace(IVA_FINAL, '').replace(MONEDA_PAREN, '').replace(TOLERANCIA, '$1').replace(ETIQUETA_NUM, '').replace(APROX, '').replace(UN_MILLON, (_, a, u) => `${a}${/^un$/i.test(u) ? 1 : 0.5} `).replace(PESOS_EXACTOS, '$1').replace(MILES_RAROS, '$1')).replace(MENOS, '-').replace(MENOS_FINAL, '-$1').replace(MN_FINAL, '$1').replace(UNIDAD_FINAL, '$1').replace(/^(?:mxn|mx(?=\s*\$)|m\.?\s?n\.?(?=\s*[$\d(-]))\s*/i, ''); t = compuesto(t); let e = 0; const m = MULTIPLO.exec(t);
  if (m && m[2] !== 'm') { e = /^mil\s/i.test(m[2]) ? 9 : /^(k|mil)$/i.test(m[2]) ? 3 : 6; t = t.slice(0, m.index) + m[1] + m[3]; }
  t = t.replace(/^\$\s*(?=\()/, '').replace(COMA_DECIMAL, '$1.$2'); const p = /^\((.*)\)$/.exec(t); const c = (p ? p[1] : t).replace(quita, '');
  if (!c) return NaN; const n = Number(e && !/e/i.test(c) ? `${c}e${e}` : c) * (e && /e/i.test(c) ? 10 ** e : 1); return p ? (n < 0 ? NaN : -n) : n;
}
export const numero = (v) => { const k = typeof v === 'string' ? textoNum(v, /[\s$,%]/g) : typeof v === 'number' ? v : NaN; return Number.isFinite(k) ? k : 0; };
const N = numero;
// (4.3.19) Lo que no es lista (null, texto, número, objeto) → []: una consulta que regresa algo raro no tumba la capa.
export const comoLista = (x) => (Array.isArray(x) ? x : []);
// (4.3.20) Cuántos mostrar: número o texto ≥ 0 → entero (3.7 → 3); NaN, negativo, null o basura → la omisión. Antes un
// `max`/`n` inválido llegaba a `slice(0, NaN)` y la lista salía vacía (misiones, pensamientos, bitácora, cintas, racks…).
export const cuantos = (x, omision) => { const n = x == null || x === '' ? NaN : Number(x); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : omision; };
// 4.7.73: un objeto, lista, booleano o Infinity ya no sale «[OBJECT OBJECT]» / «TRUE» / «INFINITY» (cuenta, ciudad, nombre): vacío.
export const norm = (s) => String(s && (typeof s === 'string' || (typeof s === 'number' && Number.isFinite(s))) ? s : '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
// 4.12.54: tipo/estado de agenda, reuniones y perfiles sin importar mayúsculas, acentos ni espacios («Viaje», « hecha », «EXTERNO»).
export const esClase = (v, ...clases) => { const k = norm(v); return !!k && clases.some((c) => norm(c) === k); };

/** Ciudades (lat, lon) · la escena usa x = (lon − lonGDL)·ESC, z = −(lat − latGDL)·ESC. */
export const CIUDADES = {
  GUADALAJARA: { lat: 20.67, lon: -103.35, estado: 'JALISCO' },
  'CIUDAD DE MEXICO': { lat: 19.43, lon: -99.13, estado: 'CIUDAD DE MEXICO' },
  MONTERREY: { lat: 25.67, lon: -100.31, estado: 'NUEVO LEON' },
  HERMOSILLO: { lat: 29.07, lon: -110.96, estado: 'SONORA' },
  ZACATECAS: { lat: 22.77, lon: -102.58, estado: 'ZACATECAS' },
  PUEBLA: { lat: 19.04, lon: -98.2, estado: 'PUEBLA' },
  MERIDA: { lat: 20.97, lon: -89.62, estado: 'YUCATAN' },
  TIJUANA: { lat: 32.51, lon: -117.04, estado: 'BAJA CALIFORNIA' },
  MEXICALI: { lat: 32.62, lon: -115.45, estado: 'BAJA CALIFORNIA' },
  ENSENADA: { lat: 31.87, lon: -116.6, estado: 'BAJA CALIFORNIA' },
  CHIHUAHUA: { lat: 28.63, lon: -106.08, estado: 'CHIHUAHUA' },
  'CIUDAD JUAREZ': { lat: 31.74, lon: -106.49, estado: 'CHIHUAHUA' },
  CULIACAN: { lat: 24.8, lon: -107.39, estado: 'SINALOA' },
  MAZATLAN: { lat: 23.25, lon: -106.41, estado: 'SINALOA' },
  'LA PAZ': { lat: 24.14, lon: -110.31, estado: 'BAJA CALIFORNIA SUR' },
  TORREON: { lat: 25.54, lon: -103.41, estado: 'COAHUILA' },
  SALTILLO: { lat: 25.42, lon: -100.99, estado: 'COAHUILA' },
  DURANGO: { lat: 24.02, lon: -104.66, estado: 'DURANGO' },
  'SAN LUIS POTOSI': { lat: 22.15, lon: -100.98, estado: 'SAN LUIS POTOSI' },
  AGUASCALIENTES: { lat: 21.88, lon: -102.29, estado: 'AGUASCALIENTES' },
  LEON: { lat: 21.12, lon: -101.68, estado: 'GUANAJUATO' },
  QUERETARO: { lat: 20.59, lon: -100.39, estado: 'QUERETARO' },
  MORELIA: { lat: 19.7, lon: -101.19, estado: 'MICHOACAN' },
  TOLUCA: { lat: 19.29, lon: -99.66, estado: 'ESTADO DE MEXICO' },
  PACHUCA: { lat: 20.12, lon: -98.73, estado: 'HIDALGO' },
  CUERNAVACA: { lat: 18.92, lon: -99.23, estado: 'MORELOS' },
  XALAPA: { lat: 19.54, lon: -96.91, estado: 'VERACRUZ' },
  VERACRUZ: { lat: 19.17, lon: -96.13, estado: 'VERACRUZ' },
  TAMPICO: { lat: 22.25, lon: -97.86, estado: 'TAMAULIPAS' },
  REYNOSA: { lat: 26.08, lon: -98.29, estado: 'TAMAULIPAS' },
  OAXACA: { lat: 17.07, lon: -96.72, estado: 'OAXACA' },
  ACAPULCO: { lat: 16.86, lon: -99.88, estado: 'GUERRERO' },
  'TUXTLA GUTIERREZ': { lat: 16.75, lon: -93.12, estado: 'CHIAPAS' },
  VILLAHERMOSA: { lat: 17.99, lon: -92.93, estado: 'TABASCO' },
  CANCUN: { lat: 21.16, lon: -86.85, estado: 'QUINTANA ROO' },
  TEPIC: { lat: 21.5, lon: -104.89, estado: 'NAYARIT' },
  COLIMA: { lat: 19.24, lon: -103.72, estado: 'COLIMA' },
  MANZANILLO: { lat: 19.05, lon: -104.32, estado: 'COLIMA' },
  CAMPECHE: { lat: 19.85, lon: -90.53, estado: 'CAMPECHE' },
  TLAXCALA: { lat: 19.31, lon: -98.24, estado: 'TLAXCALA' },
  IRAPUATO: { lat: 20.67, lon: -101.35, estado: 'GUANAJUATO' },
  CELAYA: { lat: 20.52, lon: -100.81, estado: 'GUANAJUATO' },
  // 4.12.10: ciudades con tiendas que no estaban en el catálogo (antes sus sucursales no salían en el mapa). Van al final para
  // no cambiar la ciudad representativa de su estado (`CIUDAD_POR_ESTADO` toma la primera).
  'PLAYA DEL CARMEN': { lat: 20.63, lon: -87.07, estado: 'QUINTANA ROO' },
  CHETUMAL: { lat: 18.5, lon: -88.3, estado: 'QUINTANA ROO' },
  'LOS CABOS': { lat: 23.06, lon: -109.7, estado: 'BAJA CALIFORNIA SUR' },
  'NUEVO LAREDO': { lat: 27.48, lon: -99.52, estado: 'TAMAULIPAS' },
  MATAMOROS: { lat: 25.87, lon: -97.5, estado: 'TAMAULIPAS' },
  MONCLOVA: { lat: 26.9, lon: -101.42, estado: 'COAHUILA' },
  'CIUDAD OBREGON': { lat: 27.49, lon: -109.94, estado: 'SONORA' },
  'CIUDAD DEL CARMEN': { lat: 18.65, lon: -91.83, estado: 'CAMPECHE' },
  // 4.19.33: más ciudades con tiendas (antes «Puerto Vallarta», «Los Mochis», «Tapachula», «Uruapan», «Cd. Victoria» o
  // «Coatzacoalcos» no caían en ninguna ciudad y la tienda no salía en el mapa). Al final, por `CIUDAD_POR_ESTADO`.
  'PUERTO VALLARTA': { lat: 20.65, lon: -105.23, estado: 'JALISCO' },
  'LOS MOCHIS': { lat: 25.79, lon: -108.99, estado: 'SINALOA' },
  TAPACHULA: { lat: 14.9, lon: -92.26, estado: 'CHIAPAS' },
  URUAPAN: { lat: 19.42, lon: -102.06, estado: 'MICHOACAN' },
  'CIUDAD VICTORIA': { lat: 23.74, lon: -99.15, estado: 'TAMAULIPAS' },
  COATZACOALCOS: { lat: 18.13, lon: -94.46, estado: 'VERACRUZ' },
  // 4.19.34: más ciudades con tiendas (antes «Nogales», «Salamanca», «San Juan del Río», «Zamora», «Córdoba», «Poza Rica»,
  // «Piedras Negras» o «Chilpancingo» no caían en ninguna ciudad y la tienda no salía en el mapa). Al final, por `CIUDAD_POR_ESTADO`.
  NOGALES: { lat: 31.31, lon: -110.94, estado: 'SONORA' },
  SALAMANCA: { lat: 20.57, lon: -101.19, estado: 'GUANAJUATO' },
  'SAN JUAN DEL RIO': { lat: 20.39, lon: -99.99, estado: 'QUERETARO' },
  ZAMORA: { lat: 19.98, lon: -102.28, estado: 'MICHOACAN' },
  CORDOBA: { lat: 18.88, lon: -96.93, estado: 'VERACRUZ' },
  'POZA RICA': { lat: 20.53, lon: -97.46, estado: 'VERACRUZ' },
  'PIEDRAS NEGRAS': { lat: 28.7, lon: -100.52, estado: 'COAHUILA' },
  CHILPANCINGO: { lat: 17.55, lon: -99.5, estado: 'GUERRERO' },
  // 4.19.35: más ciudades con tiendas (antes «Navojoa», «Guaymas», «Tehuacán», «Orizaba», «Tulancingo», «Cuautla», «Iguala» o
  // «Comitán» no caían en ninguna ciudad y la tienda no salía en el mapa). Al final, por `CIUDAD_POR_ESTADO`.
  NAVOJOA: { lat: 27.07, lon: -109.44, estado: 'SONORA' },
  GUAYMAS: { lat: 27.92, lon: -110.9, estado: 'SONORA' },
  TEHUACAN: { lat: 18.46, lon: -97.39, estado: 'PUEBLA' },
  ORIZABA: { lat: 18.85, lon: -97.1, estado: 'VERACRUZ' },
  TULANCINGO: { lat: 20.08, lon: -98.37, estado: 'HIDALGO' },
  CUAUTLA: { lat: 18.81, lon: -98.95, estado: 'MORELOS' },
  IGUALA: { lat: 18.34, lon: -99.54, estado: 'GUERRERO' },
  COMITAN: { lat: 16.25, lon: -92.13, estado: 'CHIAPAS' },
  // 4.19.36: más ciudades con tiendas (antes «Tecate», «Parral», «La Piedad», «Zihuatanejo», «Cd. Mante», «Cd. Valles», «Salina
  // Cruz» o «Juchitán» no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Tuxpan» no: hay en Veracruz, Jalisco y Nayarit.
  TECATE: { lat: 32.57, lon: -116.63, estado: 'BAJA CALIFORNIA' },
  PARRAL: { lat: 26.93, lon: -105.66, estado: 'CHIHUAHUA' },
  'LA PIEDAD': { lat: 20.35, lon: -102.03, estado: 'MICHOACAN' },
  ZIHUATANEJO: { lat: 17.64, lon: -101.55, estado: 'GUERRERO' },
  'CIUDAD MANTE': { lat: 22.74, lon: -98.97, estado: 'TAMAULIPAS' },
  'CIUDAD VALLES': { lat: 21.99, lon: -99.01, estado: 'SAN LUIS POTOSI' },
  'SALINA CRUZ': { lat: 16.17, lon: -95.2, estado: 'OAXACA' },
  JUCHITAN: { lat: 16.43, lon: -95.02, estado: 'OAXACA' },
  // 4.19.37: más ciudades con tiendas (antes «Fresnillo», «Lagos de Moreno», «Cd. Guzmán», «Guasave», «Cd. Acuña», «Matehuala»
  // o «Cozumel» no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «San Miguel de Allende» no: «San Miguel» o «Allende»
  // solos (colonias, municipio de N.L.) caerían ahí por nombre parcial; «San Luis Río Colorado» tampoco (21 letras, pasa el tope de etiqueta).
  FRESNILLO: { lat: 23.17, lon: -102.87, estado: 'ZACATECAS' },
  'LAGOS DE MORENO': { lat: 21.36, lon: -101.93, estado: 'JALISCO' },
  'CIUDAD GUZMAN': { lat: 19.7, lon: -103.46, estado: 'JALISCO' },
  GUASAVE: { lat: 25.57, lon: -108.47, estado: 'SINALOA' },
  'CIUDAD ACUNA': { lat: 29.32, lon: -100.93, estado: 'COAHUILA' },
  MATEHUALA: { lat: 23.65, lon: -100.64, estado: 'SAN LUIS POTOSI' },
  COZUMEL: { lat: 20.51, lon: -86.95, estado: 'QUINTANA ROO' },
  // 4.19.38: más ciudades con tiendas (antes «Tepatitlán», «Silao», «Apatzingán», «Atlixco», «Huatulco», «Caborca», «Agua Prieta» o
  // «Puerto Escondido» no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Valladolid» no (antiguo nombre de Morelia,
  // calles y colonias), ni «Tulum» (avenida de Cancún: «Plaza Av. Tulum»), ni «Delicias» o «Cuauhtémoc» (colonia / alcaldía de CDMX).
  TEPATITLAN: { lat: 20.82, lon: -102.76, estado: 'JALISCO' },
  SILAO: { lat: 20.95, lon: -101.43, estado: 'GUANAJUATO' },
  APATZINGAN: { lat: 19.09, lon: -102.35, estado: 'MICHOACAN' },
  ATLIXCO: { lat: 18.91, lon: -98.44, estado: 'PUEBLA' },
  HUATULCO: { lat: 15.77, lon: -96.13, estado: 'OAXACA' },
  CABORCA: { lat: 30.72, lon: -112.16, estado: 'SONORA' },
  'AGUA PRIETA': { lat: 31.33, lon: -109.55, estado: 'SONORA' },
  'PUERTO ESCONDIDO': { lat: 15.86, lon: -97.07, estado: 'OAXACA' },
  // 4.19.39: más ciudades con tiendas (antes «Minatitlán», «Tuxtepec», «Autlán», «Zitácuaro», «Pénjamo», «Tecomán», «Papantla» o
  // «Huajuapan» no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Dolores Hidalgo» no («Hidalgo» solo caería ahí por
  // nombre parcial), ni «San Andrés Tuxtla» («San Andrés» Cholula), «Ocotlán» (Jal./Oax./Tlax.) o «Lázaro Cárdenas» (avenidas).
  MINATITLAN: { lat: 17.99, lon: -94.55, estado: 'VERACRUZ' },
  TUXTEPEC: { lat: 18.09, lon: -96.12, estado: 'OAXACA' },
  AUTLAN: { lat: 19.77, lon: -104.37, estado: 'JALISCO' },
  ZITACUARO: { lat: 19.44, lon: -100.36, estado: 'MICHOACAN' },
  PENJAMO: { lat: 20.43, lon: -101.72, estado: 'GUANAJUATO' },
  TECOMAN: { lat: 18.91, lon: -103.87, estado: 'COLIMA' },
  PAPANTLA: { lat: 20.45, lon: -97.32, estado: 'VERACRUZ' },
  HUAJUAPAN: { lat: 17.8, lon: -97.78, estado: 'OAXACA' },
  // 4.19.40: más ciudades con tiendas (antes «Acámbaro», «Moroleón», «Sahuayo», «Rioverde», «Teziutlán», «Texmelucan» o «Acayucan»
  // no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Uriangato» va como alias de
  // Moroleón (conurbados, se encimarían); «Texmelucan» corto (la etiqueta tiene tope de 20 letras); «San Luis Río Colorado» no cabe
  // en 20 letras, «Tuxpan» (Ver./Jal./Nay./Mich.) y «Tula» (Hgo./Tamps.) son ambiguos: fuera.
  ACAMBARO: { lat: 20.03, lon: -100.72, estado: 'GUANAJUATO' },
  MOROLEON: { lat: 20.13, lon: -101.19, estado: 'GUANAJUATO' },
  SAHUAYO: { lat: 20.06, lon: -102.72, estado: 'MICHOACAN' },
  RIOVERDE: { lat: 21.93, lon: -99.99, estado: 'SAN LUIS POTOSI' },
  TEZIUTLAN: { lat: 19.82, lon: -97.36, estado: 'PUEBLA' },
  TEXMELUCAN: { lat: 19.28, lon: -98.43, estado: 'PUEBLA' },
  ACAYUCAN: { lat: 17.95, lon: -94.91, estado: 'VERACRUZ' },
  // 4.19.41: más ciudades con tiendas (antes «Montemorelos», «Cananea», «Puerto Peñasco», «Huejutla», «Ixmiquilpan» o «Tizimín» no
  // caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Linares» no (apellido común: «Plaza Linares»), ni «Martínez de la
  // Torre» («Torre»/«La Torre» solos caerían ahí por nombre parcial).
  MONTEMORELOS: { lat: 25.19, lon: -99.83, estado: 'NUEVO LEON' },
  CANANEA: { lat: 30.99, lon: -110.29, estado: 'SONORA' },
  'PUERTO PENASCO': { lat: 31.32, lon: -113.54, estado: 'SONORA' },
  HUEJUTLA: { lat: 21.14, lon: -98.42, estado: 'HIDALGO' },
  IXMIQUILPAN: { lat: 20.48, lon: -99.22, estado: 'HIDALGO' },
  TIZIMIN: { lat: 21.14, lon: -88.15, estado: 'YUCATAN' },
  // 4.19.42: más ciudades con tiendas (antes «Ojinaga», «Nuevo Casas Grandes», «Guamúchil», «Escuinapa», «Huauchinango»,
  // «Palenque», «Escárcega», «Tenosique» o «Ameca» no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`.
  // «Ciudad Constitución» no («Constitución» sola, calle común, caería ahí por nombre parcial) ni «Valle de Bravo» («Valle» solo).
  OJINAGA: { lat: 29.56, lon: -104.41, estado: 'CHIHUAHUA' },
  'NUEVO CASAS GRANDES': { lat: 30.42, lon: -107.91, estado: 'CHIHUAHUA' },
  GUAMUCHIL: { lat: 25.46, lon: -108.08, estado: 'SINALOA' },
  ESCUINAPA: { lat: 22.83, lon: -105.78, estado: 'SINALOA' },
  HUAUCHINANGO: { lat: 20.18, lon: -98.05, estado: 'PUEBLA' },
  PALENQUE: { lat: 17.51, lon: -91.98, estado: 'CHIAPAS' },
  ESCARCEGA: { lat: 18.61, lon: -90.74, estado: 'CAMPECHE' },
  TENOSIQUE: { lat: 17.47, lon: -91.42, estado: 'TABASCO' },
  AMECA: { lat: 20.55, lon: -104.05, estado: 'JALISCO' },
  // 4.19.43: más ciudades con tiendas (antes «Navolato», «Pátzcuaro», «Zacapu», «Huamantla», «Apizaco», «Cosamaloapan» o «Perote»
  // no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Santiago Ixcuintla» no («Santiago» solo, como en «Santiago de
  // Querétaro», caería ahí por nombre parcial) ni «Tierra Blanca» («Blanca» sola).
  NAVOLATO: { lat: 24.77, lon: -107.70, estado: 'SINALOA' },
  PATZCUARO: { lat: 19.52, lon: -101.61, estado: 'MICHOACAN' },
  ZACAPU: { lat: 19.81, lon: -101.79, estado: 'MICHOACAN' },
  HUAMANTLA: { lat: 19.31, lon: -97.92, estado: 'TLAXCALA' },
  APIZACO: { lat: 19.42, lon: -98.14, estado: 'TLAXCALA' },
  COSAMALOAPAN: { lat: 18.37, lon: -95.80, estado: 'VERACRUZ' },
  PEROTE: { lat: 19.56, lon: -97.24, estado: 'VERACRUZ' },
  // 4.19.44: más ciudades con tiendas (antes «Tehuantepec», «Taxco», «Tlapa», «Tlaxiaco», «Ocosingo», «Jiquilpan» o «Tepeji»
  // no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Arandas» no («ARANDA» solo, apellido común, caería ahí por
  // nombre parcial) ni «Ciudad Hidalgo» («Hidalgo» solo).
  TEHUANTEPEC: { lat: 16.32, lon: -95.24, estado: 'OAXACA' },
  TAXCO: { lat: 18.56, lon: -99.60, estado: 'GUERRERO' },
  TLAPA: { lat: 17.55, lon: -98.58, estado: 'GUERRERO' },
  TLAXIACO: { lat: 17.27, lon: -97.68, estado: 'OAXACA' },
  OCOSINGO: { lat: 16.91, lon: -92.10, estado: 'CHIAPAS' },
  JIQUILPAN: { lat: 19.99, lon: -102.72, estado: 'MICHOACAN' },
  TEPEJI: { lat: 19.90, lon: -99.34, estado: 'HIDALGO' },
  // 4.19.45: más ciudades con tiendas (antes «Zacatlán», «Tecamachalco», «Chilapa», «Coatepec», «Sombrerete», «Compostela» o
  // «Xicotepec» no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «San Andrés Tuxtla» y «Martínez de la Torre» no
  // («San Andrés» de Cholula, «Martínez» apellido: caerían ahí por nombre parcial) ni «San Cristóbal» (también Ecatepec).
  ZACATLAN: { lat: 19.93, lon: -97.96, estado: 'PUEBLA' },
  TECAMACHALCO: { lat: 18.88, lon: -97.73, estado: 'PUEBLA' },
  CHILAPA: { lat: 17.59, lon: -99.18, estado: 'GUERRERO' },
  COATEPEC: { lat: 19.45, lon: -96.96, estado: 'VERACRUZ' },
  SOMBRERETE: { lat: 23.64, lon: -103.64, estado: 'ZACATECAS' },
  COMPOSTELA: { lat: 21.24, lon: -104.90, estado: 'NAYARIT' },
  XICOTEPEC: { lat: 20.27, lon: -97.96, estado: 'PUEBLA' },
  // 4.19.46: más ciudades con tiendas (antes «Jojutla», «Atlacomulco», «Ixtlahuaca», «Tepeaca», «Izúcar», «Comalcalco», «Macuspana»
  // o «Huixtla» no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Tenancingo» no (hay en Edomex y en Tlaxcala) ni
  // «Valle de Bravo» («VALLE» solo caería ahí por nombre parcial).
  JOJUTLA: { lat: 18.61, lon: -99.18, estado: 'MORELOS' },
  ATLACOMULCO: { lat: 19.80, lon: -99.88, estado: 'ESTADO DE MEXICO' },
  IXTLAHUACA: { lat: 19.57, lon: -99.77, estado: 'ESTADO DE MEXICO' },
  TEPEACA: { lat: 18.97, lon: -97.90, estado: 'PUEBLA' },
  IZUCAR: { lat: 18.60, lon: -98.46, estado: 'PUEBLA' },
  COMALCALCO: { lat: 18.26, lon: -93.22, estado: 'TABASCO' },
  MACUSPANA: { lat: 17.76, lon: -92.60, estado: 'TABASCO' },
  HUIXTLA: { lat: 15.14, lon: -92.47, estado: 'CHIAPAS' },
  // 4.19.47: más ciudades con tiendas (antes «Delicias», «Tulum», «Ocotlán», «Chapala», «Jerez», «Huatabampo» o «Tula» no caían
  // en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Lázaro Cárdenas» no (avenida en casi toda ciudad), ni «Tuxpan»
  // (Veracruz, Nayarit y Jalisco), «Sabinas» (Coahuila y Sabinas Hidalgo), «Lerdo» («Lerdo de Tejada») o «San Juan de los Lagos» (21 letras).
  DELICIAS: { lat: 28.19, lon: -105.47, estado: 'CHIHUAHUA' },
  TULUM: { lat: 20.21, lon: -87.46, estado: 'QUINTANA ROO' },
  OCOTLAN: { lat: 20.35, lon: -102.77, estado: 'JALISCO' },
  CHAPALA: { lat: 20.30, lon: -103.19, estado: 'JALISCO' },
  JEREZ: { lat: 22.65, lon: -102.99, estado: 'ZACATECAS' },
  HUATABAMPO: { lat: 26.83, lon: -109.64, estado: 'SONORA' },
  TULA: { lat: 20.05, lon: -99.34, estado: 'HIDALGO' },
  // 4.19.48: más ciudades con tiendas (antes «Teapa», «Cunduacán», «Pánuco», «Tantoyuca», «Motul», «Ticul» o «Huetamo» no caían
  // en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Martínez de la Torre» no («Martínez» solo es apellido y caería ahí por
  // nombre parcial), ni «Guerrero Negro» («Guerrero» es estado) o «San Quintín» («San» solo).
  TEAPA: { lat: 17.55, lon: -92.95, estado: 'TABASCO' },
  CUNDUACAN: { lat: 18.07, lon: -93.17, estado: 'TABASCO' },
  PANUCO: { lat: 22.05, lon: -98.18, estado: 'VERACRUZ' },
  TANTOYUCA: { lat: 21.35, lon: -98.23, estado: 'VERACRUZ' },
  MOTUL: { lat: 21.10, lon: -89.28, estado: 'YUCATAN' },
  TICUL: { lat: 20.40, lon: -89.53, estado: 'YUCATAN' },
  HUETAMO: { lat: 18.63, lon: -100.90, estado: 'MICHOACAN' },
  // 4.19.49: más ciudades con tiendas (antes «Champotón», «Calkiní», «Las Choapas», «Acaponeta», «Tamazunchale», «Amecameca» o
  // «Huejotzingo» no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Valle Hermoso» no («Valle» solo caería ahí por
  // nombre parcial), ni «Río Bravo» («Bravo» solo) o «Agua Dulce» («Agua» ya es de Agua Prieta).
  CHAMPOTON: { lat: 19.35, lon: -90.72, estado: 'CAMPECHE' },
  CALKINI: { lat: 20.37, lon: -90.05, estado: 'CAMPECHE' },
  'LAS CHOAPAS': { lat: 17.91, lon: -94.10, estado: 'VERACRUZ' },
  ACAPONETA: { lat: 22.50, lon: -105.36, estado: 'NAYARIT' },
  TAMAZUNCHALE: { lat: 21.26, lon: -98.79, estado: 'SAN LUIS POTOSI' },
  AMECAMECA: { lat: 19.12, lon: -98.77, estado: 'ESTADO DE MEXICO' },
  HUEJOTZINGO: { lat: 19.16, lon: -98.41, estado: 'PUEBLA' },
  // 4.19.50: más ciudades con tiendas (antes «Tekax», «Oxkutzcab», «Izamal», «Hecelchakán», «Tamuín», «Tlaltenango» o «Nochistlán»
  // no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Felipe Carrillo Puerto» no («Puerto» solo es de Puerto
  // Vallarta), ni «Progreso» (colonia común) o «Ébano»/«Cárdenas» (ambiguos).
  TEKAX: { lat: 20.20, lon: -89.29, estado: 'YUCATAN' },
  OXKUTZCAB: { lat: 20.30, lon: -89.42, estado: 'YUCATAN' },
  IZAMAL: { lat: 20.93, lon: -89.02, estado: 'YUCATAN' },
  HECELCHAKAN: { lat: 20.18, lon: -90.13, estado: 'CAMPECHE' },
  TAMUIN: { lat: 22.00, lon: -98.78, estado: 'SAN LUIS POTOSI' },
  TLALTENANGO: { lat: 21.78, lon: -103.31, estado: 'ZACATECAS' },
  NOCHISTLAN: { lat: 21.36, lon: -102.85, estado: 'ZACATECAS' },
  // 4.19.51: municipios de Jalisco con tiendas (antes «Sayula», «Teocaltiche», «Yahualica», «Cihuatlán», «Mascota» o «Zacoalco» no
  // caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Atotonilco» (Jal. e Hgo.) y «Tamazula» (Jal. y Dgo.) no, por ambiguos.
  SAYULA: { lat: 19.88, lon: -103.60, estado: 'JALISCO' },
  TEOCALTICHE: { lat: 21.43, lon: -102.57, estado: 'JALISCO' },
  YAHUALICA: { lat: 21.18, lon: -102.89, estado: 'JALISCO' },
  CIHUATLAN: { lat: 19.24, lon: -104.57, estado: 'JALISCO' },
  MASCOTA: { lat: 20.52, lon: -104.79, estado: 'JALISCO' },
  ZACOALCO: { lat: 20.23, lon: -103.57, estado: 'JALISCO' },
  // 4.19.52: municipios con tiendas (antes «Salvatierra», «Cortázar», «Puruándiro», «Parras», «Huichapan», «Zacatepec» o «Tlapacoyan»
  // no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «Valle de Santiago» («Valle» solo), «Empalme» (también Empalme Escobedo, Gto.)
  // y «Sabinas» (Coah. y Sabinas Hidalgo, NL) no, por ambiguos.
  SALVATIERRA: { lat: 20.21, lon: -100.88, estado: 'GUANAJUATO' },
  CORTAZAR: { lat: 20.48, lon: -100.96, estado: 'GUANAJUATO' },
  PURUANDIRO: { lat: 20.09, lon: -101.51, estado: 'MICHOACAN' },
  PARRAS: { lat: 25.44, lon: -102.18, estado: 'COAHUILA' },
  HUICHAPAN: { lat: 20.38, lon: -99.65, estado: 'HIDALGO' },
  ZACATEPEC: { lat: 18.65, lon: -99.19, estado: 'MORELOS' },
  TLAPACOYAN: { lat: 19.96, lon: -97.21, estado: 'VERACRUZ' },
  // 4.19.53: municipios de Oaxaca y Guerrero con tiendas (antes «Pinotepa», «Miahuatlán», «Tlacolula» —que caía en Matamoros por
  // «Tlacolula de Matamoros»—, «Ometepec», «Petatlán» o «Tecpan» no caían en su ciudad). Al final, por `CIUDAD_POR_ESTADO`.
  PINOTEPA: { lat: 16.34, lon: -98.05, estado: 'OAXACA' },
  MIAHUATLAN: { lat: 16.33, lon: -96.60, estado: 'OAXACA' },
  TLACOLULA: { lat: 16.95, lon: -96.48, estado: 'OAXACA' },
  OMETEPEC: { lat: 16.69, lon: -98.41, estado: 'GUERRERO' },
  PETATLAN: { lat: 17.54, lon: -101.27, estado: 'GUERRERO' },
  TECPAN: { lat: 17.22, lon: -100.63, estado: 'GUERRERO' },
  // 4.19.54: municipios de Chiapas con tiendas (antes «Cintalapa», «Villaflores», «Pichucalco», «Motozintla», «Ocozocoautla» o
  // «Chiapa de Corzo» no caían en ninguna ciudad). Al final, por `CIUDAD_POR_ESTADO`. «San Cristóbal» sigue fuera (también Ecatepec)
  // y «Tonalá Chis.» también (el alias «TONALA» es de Guadalajara).
  CINTALAPA: { lat: 16.69, lon: -93.72, estado: 'CHIAPAS' },
  VILLAFLORES: { lat: 16.23, lon: -93.27, estado: 'CHIAPAS' },
  PICHUCALCO: { lat: 17.51, lon: -93.12, estado: 'CHIAPAS' },
  MOTOZINTLA: { lat: 15.37, lon: -92.25, estado: 'CHIAPAS' },
  OCOZOCOAUTLA: { lat: 16.76, lon: -93.37, estado: 'CHIAPAS' },
  'CHIAPA DE CORZO': { lat: 16.71, lon: -93.01, estado: 'CHIAPAS' },
  // 4.19.55: municipios de Michoacán, Hidalgo, Puebla y Veracruz con tiendas (antes «Tacámbaro», «Maravatío», «Yurécuaro», «Paracho»,
  // «Apan», «Tizayuca», «Chignahuapan» o «Huatusco» no caían en ninguna ciudad y «Mixquiahuala de Juárez» caía en Ciudad Juárez).
  // Al final, por `CIUDAD_POR_ESTADO`. «Jacona» es alias de Zamora (conurbada).
  TACAMBARO: { lat: 19.24, lon: -101.46, estado: 'MICHOACAN' },
  MARAVATIO: { lat: 19.89, lon: -100.44, estado: 'MICHOACAN' },
  YURECUARO: { lat: 20.34, lon: -102.28, estado: 'MICHOACAN' },
  PARACHO: { lat: 19.65, lon: -102.05, estado: 'MICHOACAN' },
  APAN: { lat: 19.71, lon: -98.45, estado: 'HIDALGO' },
  TIZAYUCA: { lat: 19.84, lon: -98.98, estado: 'HIDALGO' },
  MIXQUIAHUALA: { lat: 20.23, lon: -99.21, estado: 'HIDALGO' },
  CHIGNAHUAPAN: { lat: 19.84, lon: -98.03, estado: 'PUEBLA' },
  HUATUSCO: { lat: 19.15, lon: -96.97, estado: 'VERACRUZ' },
  // 4.19.56: municipios del Estado de México, Querétaro y Guanajuato con tiendas (antes «Valle de Bravo», «Tenancingo», «Tejupilco»,
  // «Ixtapan de la Sal», «Tequisquiapan», «San José Iturbide», «Valle de Santiago» o «Yuriria» no caían en ninguna ciudad y
  // «Dolores Hidalgo» podía caer en el estado). Al final, por `CIUDAD_POR_ESTADO`.
  'VALLE DE BRAVO': { lat: 19.19, lon: -100.13, estado: 'ESTADO DE MEXICO' },
  TENANCINGO: { lat: 18.96, lon: -99.59, estado: 'ESTADO DE MEXICO' },
  TEJUPILCO: { lat: 18.91, lon: -100.15, estado: 'ESTADO DE MEXICO' },
  'IXTAPAN DE LA SAL': { lat: 18.84, lon: -99.68, estado: 'ESTADO DE MEXICO' },
  TEQUISQUIAPAN: { lat: 20.52, lon: -99.89, estado: 'QUERETARO' },
  'DOLORES HIDALGO': { lat: 21.16, lon: -100.93, estado: 'GUANAJUATO' },
  'SAN JOSE ITURBIDE': { lat: 21.00, lon: -100.39, estado: 'GUANAJUATO' },
  'VALLE DE SANTIAGO': { lat: 20.39, lon: -101.19, estado: 'GUANAJUATO' },
  YURIRIA: { lat: 20.21, lon: -101.13, estado: 'GUANAJUATO' },
  // 4.19.57: municipios con tiendas que no caían en ninguna ciudad (Tabasco, Veracruz, Q. Roo, Tlaxcala, Morelos, Hidalgo, Chiapas,
  // Michoacán). Al final, por `CIUDAD_POR_ESTADO`. «Chiautempan» y «Umán» son alias de Tlaxcala y Mérida (conurbadas).
  HUIMANGUILLO: { lat: 17.83, lon: -93.39, estado: 'TABASCO' },
  CATEMACO: { lat: 18.42, lon: -95.11, estado: 'VERACRUZ' },
  BACALAR: { lat: 18.68, lon: -88.39, estado: 'QUINTANA ROO' },
  CALPULALPAN: { lat: 19.59, lon: -98.57, estado: 'TLAXCALA' },
  YAUTEPEC: { lat: 18.88, lon: -99.07, estado: 'MORELOS' },
  ZIMAPAN: { lat: 20.74, lon: -99.38, estado: 'HIDALGO' },
  PIJIJIAPAN: { lat: 15.69, lon: -93.21, estado: 'CHIAPAS' },
  ZINAPECUARO: { lat: 19.86, lon: -100.83, estado: 'MICHOACAN' },
  // 4.19.58: municipios con tiendas que no caían en ninguna ciudad (Q. Roo, BCS, Jalisco, Colima, Campeche). Al final, por
  // `CIUDAD_POR_ESTADO`. «Isla», «Santa» y «Zapotlán» sueltos no caen aquí por nombre parcial (PARCIAL_GENERICO).
  'ISLA MUJERES': { lat: 21.23, lon: -86.73, estado: 'QUINTANA ROO' },
  'SANTA ROSALIA': { lat: 27.34, lon: -112.27, estado: 'BAJA CALIFORNIA SUR' },
  ZAPOTLANEJO: { lat: 20.62, lon: -103.07, estado: 'JALISCO' },
  ARMERIA: { lat: 18.94, lon: -103.96, estado: 'COLIMA' },
  ETZATLAN: { lat: 20.77, lon: -104.08, estado: 'JALISCO' },
  HOPELCHEN: { lat: 19.75, lon: -89.85, estado: 'CAMPECHE' },
  TALPA: { lat: 20.38, lon: -104.82, estado: 'JALISCO' },
  'EL GRULLO': { lat: 19.81, lon: -104.21, estado: 'JALISCO' },
  // 4.19.59: municipios con tiendas que no caían en ninguna ciudad (Jalisco, Oaxaca, Guerrero, Michoacán). Al final, por `CIUDAD_POR_ESTADO`.
  'LA BARCA': { lat: 20.28, lon: -102.55, estado: 'JALISCO' },
  JOCOTEPEC: { lat: 20.29, lon: -103.43, estado: 'JALISCO' },
  ZAPOTILTIC: { lat: 19.63, lon: -103.42, estado: 'JALISCO' },
  TECALITLAN: { lat: 19.47, lon: -103.31, estado: 'JALISCO' },
  POCHUTLA: { lat: 15.74, lon: -96.47, estado: 'OAXACA' },
  NOCHIXTLAN: { lat: 17.46, lon: -97.22, estado: 'OAXACA' },
  TELOLOAPAN: { lat: 18.35, lon: -99.87, estado: 'GUERRERO' },
  COTIJA: { lat: 19.81, lon: -102.70, estado: 'MICHOACAN' },
  TEPALCATEPEC: { lat: 19.19, lon: -102.85, estado: 'MICHOACAN' },
  // 4.19.60: municipios con tiendas que no caían en ninguna ciudad (Jalisco, Guanajuato, Guerrero, Nayarit). Al final, por `CIUDAD_POR_ESTADO`.
  TEQUILA: { lat: 20.88, lon: -103.84, estado: 'JALISCO' },
  JALOSTOTITLAN: { lat: 21.17, lon: -102.46, estado: 'JALISCO' },
  PONCITLAN: { lat: 20.38, lon: -102.92, estado: 'JALISCO' },
  TAPALPA: { lat: 19.95, lon: -103.76, estado: 'JALISCO' },
  MAZAMITLA: { lat: 19.92, lon: -103.02, estado: 'JALISCO' },
  ROMITA: { lat: 20.87, lon: -101.52, estado: 'GUANAJUATO' },
  ARCELIA: { lat: 18.32, lon: -100.28, estado: 'GUERRERO' },
  TECUALA: { lat: 22.40, lon: -105.46, estado: 'NAYARIT' },
  // 4.19.61: municipios con tiendas que no caían en ninguna ciudad (Aguascalientes, Zacatecas, SLP, Nayarit). Al final, por `CIUDAD_POR_ESTADO`.
  // «San Francisco del Rincón» no (24 letras, el tope es 20).
  CALVILLO: { lat: 21.85, lon: -102.72, estado: 'AGUASCALIENTES' },
  'RINCON DE ROMOS': { lat: 22.23, lon: -102.32, estado: 'AGUASCALIENTES' },
  'PABELLON DE ARTEAGA': { lat: 22.15, lon: -102.28, estado: 'AGUASCALIENTES' },
  TEPEZALA: { lat: 22.22, lon: -102.17, estado: 'AGUASCALIENTES' },
  JUCHIPILA: { lat: 21.41, lon: -103.12, estado: 'ZACATECAS' },
  VALPARAISO: { lat: 22.77, lon: -103.57, estado: 'ZACATECAS' },
  XILITLA: { lat: 21.39, lon: -98.99, estado: 'SAN LUIS POTOSI' },
  'IXTLAN DEL RIO': { lat: 21.04, lon: -104.37, estado: 'NAYARIT' },
  // 4.19.62: municipios con tiendas que no caían en ninguna ciudad (Hidalgo, Veracruz, Morelos, Coahuila, Edomex, Durango). Al final, por `CIUDAD_POR_ESTADO`.
  ACTOPAN: { lat: 20.27, lon: -98.94, estado: 'HIDALGO' },
  ZACUALTIPAN: { lat: 20.65, lon: -98.65, estado: 'HIDALGO' },
  JALTIPAN: { lat: 17.97, lon: -94.71, estado: 'VERACRUZ' },
  'CERRO AZUL': { lat: 21.19, lon: -97.74, estado: 'VERACRUZ' },
  TEPOZTLAN: { lat: 18.99, lon: -99.10, estado: 'MORELOS' },
  XOCHITEPEC: { lat: 18.78, lon: -99.23, estado: 'MORELOS' },
  MUZQUIZ: { lat: 27.88, lon: -101.52, estado: 'COAHUILA' },
  JILOTEPEC: { lat: 19.95, lon: -99.53, estado: 'ESTADO DE MEXICO' },
  'SANTIAGO PAPASQUIARO': { lat: 25.04, lon: -105.42, estado: 'DURANGO' },
  CANATLAN: { lat: 24.52, lon: -104.78, estado: 'DURANGO' },
  // 4.19.63: municipios con tiendas que no caían en ninguna ciudad (Edomex, Michoacán, Durango, SLP, Sinaloa). Al final, por `CIUDAD_POR_ESTADO`.
  // «Xicoténcatl» no (también avenida común en Tlaxcala).
  TEPOTZOTLAN: { lat: 19.71, lon: -99.22, estado: 'ESTADO DE MEXICO' },
  ACAMBAY: { lat: 19.95, lon: -99.84, estado: 'ESTADO DE MEXICO' },
  TEMASCALCINGO: { lat: 19.92, lon: -100.00, estado: 'ESTADO DE MEXICO' },
  TANGANCICUARO: { lat: 19.89, lon: -102.20, estado: 'MICHOACAN' },
  TLAHUALILO: { lat: 26.11, lon: -103.44, estado: 'DURANGO' },
  MAPIMI: { lat: 25.83, lon: -103.85, estado: 'DURANGO' },
  CHARCAS: { lat: 23.13, lon: -101.11, estado: 'SAN LUIS POTOSI' },
  CEDRAL: { lat: 23.82, lon: -100.73, estado: 'SAN LUIS POTOSI' },
  ELOTA: { lat: 23.92, lon: -106.89, estado: 'SINALOA' },
  // 4.19.64: municipios del norte con tiendas que no caían en ninguna ciudad (NL, Coahuila, Sinaloa, Jalisco, Durango). Al final, por `CIUDAD_POR_ESTADO`.
  // «Frontera» (Coah./Tab.), «Empalme» («Empalme Escobedo», Gto.) y «Cadereyta» (NL/Qro.) no, por ambiguos; «San Luis Río Colorado» tampoco (pasa de 20 letras en la etiqueta); «Linares» sigue fuera (4.19.41).
  'SABINAS HIDALGO': { lat: 26.51, lon: -100.18, estado: 'NUEVO LEON' },
  SABINAS: { lat: 27.85, lon: -101.12, estado: 'COAHUILA' },
  'NUEVA ROSITA': { lat: 27.94, lon: -101.22, estado: 'COAHUILA' },
  'CUATRO CIENEGAS': { lat: 26.99, lon: -102.07, estado: 'COAHUILA' },
  'EL FUERTE': { lat: 26.42, lon: -108.62, estado: 'SINALOA' },
  ARANDAS: { lat: 20.71, lon: -102.35, estado: 'JALISCO' },
  COLOTLAN: { lat: 22.11, lon: -103.27, estado: 'JALISCO' },
  CUENCAME: { lat: 24.87, lon: -103.70, estado: 'DURANGO' },
  // 4.19.65: municipios con tiendas que no caían en ninguna ciudad (Puebla, Jalisco, Edomex, Chihuahua, Chiapas). Al final, por `CIUDAD_POR_ESTADO`.
  // «Ciudad Hidalgo» (Mich./Chis.), «Loreto» (BCS/Zac.), «Lerma» (Edomex/Camp.) y «Cuauhtémoc» (Chih./CDMX) no, por ambiguos.
  ZACAPOAXTLA: { lat: 19.88, lon: -97.59, estado: 'PUEBLA' },
  TLATLAUQUITEPEC: { lat: 19.85, lon: -97.50, estado: 'PUEBLA' },
  TOTOTLAN: { lat: 20.54, lon: -102.79, estado: 'JALISCO' },
  'SAN MIGUEL EL ALTO': { lat: 21.03, lon: -102.40, estado: 'JALISCO' },
  OJUELOS: { lat: 21.86, lon: -101.59, estado: 'JALISCO' },
  JOCOTITLAN: { lat: 19.71, lon: -99.79, estado: 'ESTADO DE MEXICO' },
  TEMOAYA: { lat: 19.47, lon: -99.59, estado: 'ESTADO DE MEXICO' },
  GUACHOCHI: { lat: 26.82, lon: -107.07, estado: 'CHIHUAHUA' },
  ARRIAGA: { lat: 16.24, lon: -93.90, estado: 'CHIAPAS' },
  // 4.19.66: municipios con tiendas que no caían en ninguna ciudad (Veracruz, Oaxaca, Sinaloa, Tlaxcala, Puebla, Michoacán, Hidalgo). Al final, por `CIUDAD_POR_ESTADO`.
  // «Ciudad Serdán» no («Serdán» solo es calle común: Aquiles Serdán).
  TLACOTALPAN: { lat: 18.61, lon: -95.66, estado: 'VERACRUZ' },
  TEZONAPA: { lat: 18.61, lon: -96.69, estado: 'VERACRUZ' },
  IXTEPEC: { lat: 16.56, lon: -95.10, estado: 'OAXACA' },
  MOCORITO: { lat: 25.48, lon: -107.92, estado: 'SINALOA' },
  ZACATELCO: { lat: 19.22, lon: -98.24, estado: 'TLAXCALA' },
  ACATZINGO: { lat: 18.98, lon: -97.78, estado: 'PUEBLA' },
  CUITZEO: { lat: 19.97, lon: -101.14, estado: 'MICHOACAN' },
  TLAXCOAPAN: { lat: 20.09, lon: -99.22, estado: 'HIDALGO' },
  // 4.19.67: más municipios sin ciudad (Jalisco, Zacatecas, Hidalgo, Veracruz, Puebla). «Xico» no (muy corto, cae dentro de otros nombres).
  JAMAY: { lat: 20.29, lon: -102.71, estado: 'JALISCO' },
  CHALCHIHUITES: { lat: 23.48, lon: -103.88, estado: 'ZACATECAS' },
  TECOZAUTLA: { lat: 20.53, lon: -99.63, estado: 'HIDALGO' },
  ALTOTONGA: { lat: 19.76, lon: -97.24, estado: 'VERACRUZ' },
  NAOLINCO: { lat: 19.65, lon: -96.87, estado: 'VERACRUZ' },
  ZONGOLICA: { lat: 18.66, lon: -97.00, estado: 'VERACRUZ' },
  CUETZALAN: { lat: 20.02, lon: -97.52, estado: 'PUEBLA' },
  // 4.19.68: más municipios sin ciudad (Veracruz y Oaxaca). «Acatlán» no (Pue./Jal./Ver., ambiguo); «Metepec» = Toluca (conurbada).
  MISANTLA: { lat: 19.93, lon: -96.85, estado: 'VERACRUZ' },
  'TIERRA BLANCA': { lat: 18.45, lon: -96.35, estado: 'VERACRUZ' },
  'SAN ANDRES TUXTLA': { lat: 18.45, lon: -95.21, estado: 'VERACRUZ' },
  'LOMA BONITA': { lat: 18.11, lon: -95.88, estado: 'OAXACA' },
  'MATIAS ROMERO': { lat: 16.88, lon: -95.04, estado: 'OAXACA' },
  ZAACHILA: { lat: 16.95, lon: -96.75, estado: 'OAXACA' },
  EJUTLA: { lat: 16.57, lon: -96.73, estado: 'OAXACA' },
  PUTLA: { lat: 17.03, lon: -97.93, estado: 'OAXACA' },
  // 4.19.69: más municipios sin ciudad (Morelos, Tlaxcala, Hidalgo, Veracruz, Chiapas, Guerrero). «Tlaxco» antes caía en Tlaxcoapan
  // (nombre parcial); «Las Margaritas» no (colonia común); «Chalco» = Ciudad de México (conurbada, como Valle de Chalco).
  AXOCHIAPAN: { lat: 18.50, lon: -98.75, estado: 'MORELOS' },
  TLALTIZAPAN: { lat: 18.69, lon: -99.12, estado: 'MORELOS' },
  'PUENTE DE IXTLA': { lat: 18.62, lon: -99.32, estado: 'MORELOS' },
  TLAXCO: { lat: 19.61, lon: -98.12, estado: 'TLAXCALA' },
  TEPEAPULCO: { lat: 19.79, lon: -98.55, estado: 'HIDALGO' },
  TEOCELO: { lat: 19.38, lon: -96.97, estado: 'VERACRUZ' },
  MAPASTEPEC: { lat: 15.44, lon: -92.90, estado: 'CHIAPAS' },
  ESCUINTLA: { lat: 15.32, lon: -92.66, estado: 'CHIAPAS' },
  'FRONTERA COMALAPA': { lat: 15.66, lon: -92.14, estado: 'CHIAPAS' },
  OLINALA: { lat: 17.78, lon: -98.74, estado: 'GUERRERO' },
  // 4.19.70: más municipios sin ciudad (Guerrero, Puebla, Michoacán). «Atoyac», «Coyuca» y «Altamirano» sueltos no (hay varios:
  // Atoyac Jal./Ver., Coyuca de Catalán, Altamirano Chis.); «San Juan de los Lagos» no (pasa de 20 letras en la etiqueta).
  HUAMUXTITLAN: { lat: 17.81, lon: -98.56, estado: 'GUERRERO' },
  'COYUCA DE BENITEZ': { lat: 17.01, lon: -100.09, estado: 'GUERRERO' },
  'ATOYAC DE ALVAREZ': { lat: 17.21, lon: -100.43, estado: 'GUERRERO' },
  TIXTLA: { lat: 17.57, lon: -99.40, estado: 'GUERRERO' },
  'CIUDAD ALTAMIRANO': { lat: 18.36, lon: -100.67, estado: 'GUERRERO' },
  CHIETLA: { lat: 18.52, lon: -98.58, estado: 'PUEBLA' },
  AJALPAN: { lat: 18.37, lon: -97.26, estado: 'PUEBLA' },
  COALCOMAN: { lat: 18.78, lon: -103.16, estado: 'MICHOACAN' },
  TLALPUJAHUA: { lat: 19.80, lon: -100.17, estado: 'MICHOACAN' },
  // 4.19.71: más municipios sin ciudad (Huasteca veracruzana, Sotavento, Sinaloa, Sonora y Michoacán).
  OZULUAMA: { lat: 21.66, lon: -97.85, estado: 'VERACRUZ' },
  TAMIAHUA: { lat: 21.28, lon: -97.45, estado: 'VERACRUZ' },
  TEMPOAL: { lat: 21.52, lon: -98.39, estado: 'VERACRUZ' },
  CHICONTEPEC: { lat: 20.97, lon: -98.17, estado: 'VERACRUZ' },
  TLALIXCOYAN: { lat: 18.80, lon: -96.06, estado: 'VERACRUZ' },
  BADIRAGUATO: { lat: 25.36, lon: -107.55, estado: 'SINALOA' },
  CHOIX: { lat: 26.71, lon: -108.32, estado: 'SINALOA' },
  ETCHOJOA: { lat: 26.91, lon: -109.63, estado: 'SONORA' },
  TANCITARO: { lat: 19.34, lon: -102.36, estado: 'MICHOACAN' },
  // 4.19.72: más municipios sin ciudad (Michoacán, Morelos, Guerrero, Edomex, Hidalgo y Quintana Roo). «Tingüindín» no
  // (a 6 km de Tocumbo), «Axapusco» no (pegado a Otumba).
  PERIBAN: { lat: 19.52, lon: -102.42, estado: 'MICHOACAN' },
  TOCUMBO: { lat: 19.70, lon: -102.53, estado: 'MICHOACAN' },
  TEPALCINGO: { lat: 18.60, lon: -98.85, estado: 'MORELOS' },
  JONACATEPEC: { lat: 18.68, lon: -98.80, estado: 'MORELOS' },
  HUITZUCO: { lat: 18.30, lon: -99.34, estado: 'GUERRERO' },
  OTUMBA: { lat: 19.70, lon: -98.76, estado: 'ESTADO DE MEXICO' },
  METZTITLAN: { lat: 20.60, lon: -98.76, estado: 'HIDALGO' },
  MOLANGO: { lat: 20.79, lon: -98.73, estado: 'HIDALGO' },
  KANTUNILKIN: { lat: 21.10, lon: -87.49, estado: 'QUINTANA ROO' },
  // 4.19.73: municipios de Jalisco y Guanajuato sin ciudad (los acentos ya estaban en ACENTOS). «Cocula», «Tamazula» y «Abasolo»
  // no (hay homónimos en otros estados), «Comonfort» no (calle común).
  TECOLOTLAN: { lat: 20.20, lon: -104.05, estado: 'JALISCO' },
  TOMATLAN: { lat: 19.93, lon: -105.25, estado: 'JALISCO' },
  PIHUAMO: { lat: 19.25, lon: -103.38, estado: 'JALISCO' },
  ACATIC: { lat: 20.78, lon: -102.91, estado: 'JALISCO' },
  TEUCHITLAN: { lat: 20.68, lon: -103.85, estado: 'JALISCO' },
  TARIMORO: { lat: 20.29, lon: -100.76, estado: 'GUANAJUATO' },
  CUERAMARO: { lat: 20.63, lon: -101.67, estado: 'GUANAJUATO' },
  HUANIMARO: { lat: 20.37, lon: -101.50, estado: 'GUANAJUATO' },
  // 4.19.74: Bajío y Jalisco/Nayarit. Sólo con nombre completo para «Atotonilco» (también Hgo.), y «Apaseo» suelto → el Grande.
  'APASEO EL GRANDE': { lat: 20.55, lon: -100.69, estado: 'GUANAJUATO' },
  'APASEO EL ALTO': { lat: 20.46, lon: -100.62, estado: 'GUANAJUATO' },
  CORONEO: { lat: 20.20, lon: -100.37, estado: 'GUANAJUATO' },
  'SANTIAGO IXCUINTLA': { lat: 21.81, lon: -105.21, estado: 'NAYARIT' },
  TUXCUECA: { lat: 20.15, lon: -103.18, estado: 'JALISCO' },
  TONILA: { lat: 19.43, lon: -103.53, estado: 'JALISCO' },
  'ATOTONILCO EL ALTO': { lat: 20.55, lon: -102.51, estado: 'JALISCO' },
  'SAN JULIAN': { lat: 21.01, lon: -102.17, estado: 'JALISCO' },
  // 4.19.75: Jalisco, Guanajuato y SLP. «Tizapán» suelto no (colonia de CDMX), «Villagrán» no (también Tamps.);
  // «Díaz», «Manuel», «Rosas», «Reyes», «Villa» sueltos no caen por nombre parcial.
  TALA: { lat: 20.65, lon: -103.70, estado: 'JALISCO' },
  'ENCARNACION DE DIAZ': { lat: 21.52, lon: -102.24, estado: 'JALISCO' },
  'TIZAPAN EL ALTO': { lat: 20.16, lon: -103.04, estado: 'JALISCO' },
  'HUEJUQUILLA EL ALTO': { lat: 22.63, lon: -103.90, estado: 'JALISCO' },
  CUQUIO: { lat: 20.93, lon: -103.02, estado: 'JALISCO' },
  JERECUARO: { lat: 20.15, lon: -100.51, estado: 'GUANAJUATO' },
  TARANDACUAO: { lat: 20.00, lon: -100.52, estado: 'GUANAJUATO' },
  'MANUEL DOBLADO': { lat: 20.73, lon: -101.95, estado: 'GUANAJUATO' },
  'PURISIMA DEL RINCON': { lat: 21.03, lon: -101.88, estado: 'GUANAJUATO' },
  'JUVENTINO ROSAS': { lat: 20.64, lon: -100.99, estado: 'GUANAJUATO' },
  'VILLA DE REYES': { lat: 21.80, lon: -100.93, estado: 'SAN LUIS POTOSI' },
  // 4.19.76: Jalisco (Valles, Ciénega, Sierra de Amula) y sur de Zacatecas. «Acatlán», «Unión», «San Martín» y «Corona» sueltos
  // no (homónimo en Puebla o genéricos); Ixtlahuacán de los Membrillos va corto (≤ 20 letras; el de Colima es mucho menor); «Degollado» no (calle común), «Magdalena» y «Jalpa» no (Sonora, Tabasco).
  AMATITAN: { lat: 20.84, lon: -103.72, estado: 'JALISCO' },
  HOSTOTIPAQUILLO: { lat: 21.06, lon: -104.05, estado: 'JALISCO' },
  'ACATLAN DE JUAREZ': { lat: 20.42, lon: -103.59, estado: 'JALISCO' },
  'VILLA CORONA': { lat: 20.40, lon: -103.69, estado: 'JALISCO' },
  'SAN MARTIN HIDALGO': { lat: 20.43, lon: -103.93, estado: 'JALISCO' },
  'UNION DE TULA': { lat: 19.96, lon: -104.27, estado: 'JALISCO' },
  TENAMAXTLAN: { lat: 20.21, lon: -104.17, estado: 'JALISCO' },
  IXTLAHUACAN: { lat: 20.35, lon: -103.19, estado: 'JALISCO' },
  JUANACATLAN: { lat: 20.51, lon: -103.17, estado: 'JALISCO' },
  AYOTLAN: { lat: 20.53, lon: -102.33, estado: 'JALISCO' },
  OJOCALIENTE: { lat: 22.57, lon: -102.26, estado: 'ZACATECAS' },
  MOYAHUA: { lat: 21.27, lon: -103.16, estado: 'ZACATECAS' },
  // 4.19.77: Jalisco (Altos, Sur, Norte y Sureste). «Atemajac» no (colonia de Zapopan), «Bolaños» y «Villa Guerrero» no (calles
  // comunes), «Valle» y «Dolores» sueltos siguen genéricos; «El Salto» sólo con «Jal.» (también hay uno en Durango) y es conurbado de GDL.
  MEXTICACAN: { lat: 21.27, lon: -102.78, estado: 'JALISCO' },
  TECHALUTA: { lat: 20.08, lon: -103.54, estado: 'JALISCO' },
  AMACUECA: { lat: 20.01, lon: -103.60, estado: 'JALISCO' },
  CHIQUILISTLAN: { lat: 20.09, lon: -103.86, estado: 'JALISCO' },
  MEZQUITIC: { lat: 22.39, lon: -103.72, estado: 'JALISCO' },
  TOTATICHE: { lat: 21.93, lon: -103.44, estado: 'JALISCO' },
  QUITUPAN: { lat: 19.92, lon: -102.87, estado: 'JALISCO' },
  'VALLE DE JUAREZ': { lat: 19.81, lon: -102.94, estado: 'JALISCO' },
  JILOTLAN: { lat: 19.37, lon: -103.02, estado: 'JALISCO' },
  // 4.19.78: Jalisco (Costa Sur, Sierra de Amula, Altos). «Tolimán», «Zapotitlán», «Ahualulco», «Villa Hidalgo», «Jesús María» y «El Arenal»
  // no (homónimos en Qro., Pue., SLP, Nay., Ags., Hgo.); «Ixtlahuacán del Río» no (choca con el alias de Ixtlahuacán de los Membrillos).
  TONAYA: { lat: 19.79, lon: -103.97, estado: 'JALISCO' },
  TUXCACUESCO: { lat: 19.70, lon: -103.98, estado: 'JALISCO' },
  ATENGUILLO: { lat: 20.42, lon: -104.49, estado: 'JALISCO' },
  'ZAPOTLAN DEL REY': { lat: 20.47, lon: -102.92, estado: 'JALISCO' },
  'UNION DE SAN ANTONIO': { lat: 21.13, lon: -102.00, estado: 'JALISCO' },
  'CANADAS DE OBREGON': { lat: 21.15, lon: -102.69, estado: 'JALISCO' },
  'VALLE DE GUADALUPE': { lat: 21.00, lon: -102.62, estado: 'JALISCO' },
  'CASIMIRO CASTILLO': { lat: 19.60, lon: -104.43, estado: 'JALISCO' },
  'VILLA PURIFICACION': { lat: 19.72, lon: -104.60, estado: 'JALISCO' },
  // 4.19.79: Jalisco (Norte, Sierra Occidental, Costa Norte, Sur). «San Sebastián del Oeste», «Concepción de Buenos Aires» y
  // «San Diego de Alejandría» no (pasan de 20 letras), «Cuautla», «Ayutla», «Tuxpan», «Degollado» y «La Huerta» no (homónimos o calles comunes).
  HUEJUCAR: { lat: 22.36, lon: -103.21, estado: 'JALISCO' },
  CHIMALTITAN: { lat: 21.78, lon: -103.79, estado: 'JALISCO' },
  MIXTLAN: { lat: 20.44, lon: -104.41, estado: 'JALISCO' },
  GUACHINANGO: { lat: 20.66, lon: -104.37, estado: 'JALISCO' },
  'CABO CORRIENTES': { lat: 20.32, lon: -105.32, estado: 'JALISCO' },
  'ATEMAJAC DE BRIZUELA': { lat: 20.14, lon: -103.73, estado: 'JALISCO' },
  JUCHITLAN: { lat: 20.08, lon: -104.11, estado: 'JALISCO' },
  ATENGO: { lat: 20.27, lon: -104.24, estado: 'JALISCO' },
  // 4.19.80: Jalisco (Centro, Valles, Norte, Sur). Antes «Ixtlahuacán del Río» caía en Ixtlahuacán de los Membrillos. «Villa Guerrero»,
  // «San Gabriel», «El Arenal», «Villa Hidalgo», «Gómez Farías», «Zapotitlán» y «San Marcos» no (homónimos o colonias comunes).
  'IXTLAHUACAN DEL RIO': { lat: 20.86, lon: -103.24, estado: 'JALISCO' },
  'AHUALULCO DE MERCADO': { lat: 20.70, lon: -103.97, estado: 'JALISCO' },
  BOLANOS: { lat: 21.83, lon: -103.78, estado: 'JALISCO' },
  TEOCUITATLAN: { lat: 20.09, lon: -103.38, estado: 'JALISCO' },
  // 4.19.83: Tamazula de Gordiano (Jal., cabe justo en 20 letras); «Tamazula» suelto no cae aquí (también hay uno en Durango).
  'TAMAZULA DE GORDIANO': { lat: 19.68, lon: -103.25, estado: 'JALISCO' },
  // 4.19.86: Querétaro (Sierra Gorda y sur), sin cambiar `CIUDAD_POR_ESTADO`. «Jalpan» suelto no cae aquí (también hay uno en Puebla).
  'JALPAN DE SERRA': { lat: 21.22, lon: -99.47, estado: 'QUERETARO' },
  AMEALCO: { lat: 20.19, lon: -100.14, estado: 'QUERETARO' },
  // 4.19.87: Zacatecas (norte), sin cambiar `CIUDAD_POR_ESTADO`.
  'RIO GRANDE': { lat: 23.83, lon: -103.03, estado: 'ZACATECAS' },
  // 4.19.98: Chihuahua (sierra), sin cambiar `CIUDAD_POR_ESTADO`. «Cuauhtémoc» suelto no cae aquí (alcaldía de CDMX, Col.); hay otra
  // Ciudad Cuauhtémoc en Chiapas («… Chis.» → Frontera Comalapa).
  'CIUDAD CUAUHTEMOC': { lat: 28.41, lon: -106.86, estado: 'CHIHUAHUA' },
  // 4.19.99: Baja California (San Quintín, municipio desde 2020) y BCS (Ciudad Constitución, cabecera de Comondú), sin cambiar
  // `CIUDAD_POR_ESTADO`. Entre Ensenada y Santa Rosalía (~700 km) y entre Santa Rosalía y La Paz no había ninguna.
  'SAN QUINTIN': { lat: 30.56, lon: -115.94, estado: 'BAJA CALIFORNIA' },
  'CIUDAD CONSTITUCION': { lat: 25.03, lon: -111.66, estado: 'BAJA CALIFORNIA SUR' },
  // 4.19.104: Heroica Cárdenas, Tab. (~100 mil hab., antes no caía en ninguna), sin cambiar `CIUDAD_POR_ESTADO`. «Cárdenas» suelto
  // no entra (homónimo en SLP y Lázaro Cárdenas en varios estados): sólo con «Tab.»/«Tabasco» o «Heroica»/«H.».
  'HEROICA CARDENAS': { lat: 17.99, lon: -93.37, estado: 'TABASCO' },
  // 4.19.105: Valladolid, Yuc. (~55 mil hab.; el oriente de Yucatán sólo tenía Tizimín) y Felipe Carrillo Puerto, Q. Roo (entre Tulum
  // y Bacalar, ~200 km sin ninguna), sin cambiar `CIUDAD_POR_ESTADO`. Va como «Carrillo Puerto» (así le dicen allá; el nombre
  // completo pasa de 20 letras) y el completo entra por alias.
  VALLADOLID: { lat: 20.69, lon: -88.20, estado: 'YUCATAN' },
  'CARRILLO PUERTO': { lat: 19.58, lon: -88.05, estado: 'QUINTANA ROO' },
  // 4.19.106: San Cristóbal de las Casas, Chis. (~215 mil hab., la tercera del estado; antes no caía en ninguna), sin cambiar
  // `CIUDAD_POR_ESTADO`. Va como «San Cristóbal» (el nombre completo pasa de 20 letras y entra por alias); «San Cristóbal Ecatepec»
  // sigue en CDMX (el alias «ECATEPEC» es más largo) y «San Cristóbal de la Barranca» en Jalisco.
  'SAN CRISTOBAL': { lat: 16.74, lon: -92.64, estado: 'CHIAPAS' },
  // 4.19.109: Tuxpan, Ver. (~150 mil hab.) y Martínez de la Torre, Ver. (~100 mil, justo 20 letras), antes sin ciudad; al final,
  // sin cambiar `CIUDAD_POR_ESTADO`. «Tuxpan» suelto sigue sin ciudad (también hay en Jal., Nay. y Mich.): sólo con «Ver.»/«Veracruz»
  // o «de Rodríguez Cano» (ver `SOLO_CON_ESTADO`).
  TUXPAN: { lat: 20.95, lon: -97.40, estado: 'VERACRUZ' },
  'MARTINEZ DE LA TORRE': { lat: 20.07, lon: -97.06, estado: 'VERACRUZ' },
};
// Nivel de detalle por zoom (escena/detalle.js): con la cámara más lejos que esto (zoom = media altura visible) se ocultan
// la gente y lo fino (ventanas, letreros, vitrinas, puertas). Lejos sólo quedan volúmenes y etiquetas de ciudad.
// `mapa` (3.90.12) es al revés: lo que cae dentro del campus (León, Querétaro, Morelia… quedan encima del CEDIS y el patio
// en la Vista Base) sólo se ve de lejos, con el zoom por arriba de DETALLE.mapa; su posición en el mapa no cambia.
// `pin` (Vista Mapa): más lejos que esto la etiqueta de cada ciudad cambia por su pin con tiendas activas y camiones llegando,
// y se oculta la capa `cerca` (3.90.17): lo que de tan lejos no se distingue (casitas de clientes finales, calle del distrito).
export const DETALLE = { gente: 50, fino: 65, mapa: 45, pin: 90 };
export const capasVisibles = (zoom) => ({ gente: !(zoom > DETALLE.gente), fino: !(zoom > DETALLE.fino), mapa: !(zoom <= DETALLE.mapa), cerca: !(zoom > DETALLE.pin) });
// Una pieza puede ir en varias capas ('fino+mapa'): se ve sólo si todas están visibles.
// Capas de un objeto ('fino+mapa'): sólo texto, cada nombre sin espacios; objetos, listas, números y booleanos no son capa
// (antes un objeto daba la capa «[object Object]» y ' mapa ' no empataba con 'mapa': el objeto se veía de cerca).
const nombresCapa = (c) => (typeof c === 'string' ? c.split('+').map((k) => k.trim()).filter(Boolean) : []);
export const juntarCapas = (...cs) => [...new Set(cs.flatMap(nombresCapa))].sort().join('+') || undefined;
export const capaVisible = (capas, detalle) => nombresCapa(detalle).every((k) => capas?.[k] !== false);
// Árbol chico (escala menor a 1): adorno que va en la capa fina y se oculta de lejos (3.90.7).
// (4.12.7) Número legible para escala/zoom: número finito o texto numérico (« 0.8 »); null, '', booleanos y basura → NaN.
const numLegible = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v.trim()) : NaN);
export const esChico = (s) => { const n = numLegible(s); return Number.isFinite(n) && n < 1; };

// Etiquetas sin encimarse: cajas en pixeles de pantalla { x, y (centro), w, h, prioridad }; se quedan las de mayor prioridad
// (empate: la primera) y se esconden las que chocan con una ya puesta. Regresa un arreglo de booleanos en el orden recibido.
// Texto de la etiqueta flotante (4.15.4): limpia espacios, null/undefined → '' y recorta a `max` caracteres visibles
// (emojis cuentan como uno) con «…», cortando en el último espacio si queda cerca; antes una marca o ciudad larga
// salía como un letrero enorme que tapaba la escena y chocaba con todo en `etiquetasSinEncimar()`.
const SEG_GRAFEMAS = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('es', { granularity: 'grapheme' }) : null;
function grafemas(t) { t = t.normalize('NFC'); return SEG_GRAFEMAS ? Array.from(SEG_GRAFEMAS.segment(t), (x) => x.segment) : Array.from(t); }
export function textoEtiqueta(texto, max = 24) {
  // 4.15.5: sólo texto o número finito; objeto, lista, NaN/Infinity o «null»/«undefined»/«NaN» escritos → '' (antes «[object Object]»).
  if (typeof texto === 'number' ? !Number.isFinite(texto) : typeof texto !== 'string') return '';
  // 4.15.7: caracteres de control e invisibles (BOM, espacio de ancho cero, guion suave, marcas de dirección) fuera; antes salían
  // como cuadritos en el letrero, contaban para el recorte y «\uFEFFnull» no se reconocía como vacío. El ZWJ de los emojis se queda.
  const t = String(texto).replace(/[\u0000-\u0008\u000E-\u001F\u007F-\u009F\u00AD\u200B\u200C\u200E\u200F\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').trim(); if (/^(?:null|undefined|nan|-?infinity)$/i.test(t)) return '';
  max = Math.floor(Number(max)); if (!Number.isFinite(max) || max < 4) max = 24;
  // 4.15.8: acentos descompuestos (e + ◌́) se juntan y se cuenta por grafema (👨‍💻, banderas, tono de piel = uno); antes contaban
  // doble, recortaban antes de tiempo y el corte podía partir un emoji o dejar un acento suelto.
  const g = grafemas(t); if (g.length <= max) return g.join('');
  let corte = g.slice(0, max - 1).join(''); const esp = corte.lastIndexOf(' ');
  if (esp >= Math.floor(max * 0.6)) corte = corte.slice(0, esp);
  // 4.15.10: el recorte no deja un paréntesis, corchete o comilla abierta sin cerrar («Plaza (Andares Zapopan…» → «Plaza…»;
  // si antes del signo quedan menos de 3 caracteres sólo se quita el signo) ni un signo de apertura o diagonal colgando al final.
  // 4.15.12: también comillas simples tipográficas ‘…’ y ‹…›; un «…» o «...» que ya traía el texto ya no se duplica («Andares……»).
  const ABRE = { '(': ')', '[': ']', '{': '}', '«': '»', '“': '”', '‘': '’', '‹': '›', '¿': '?', '¡': '!' };
  const pila = []; for (let i = 0; i < corte.length; i++) { const c = corte[i]; if (ABRE[c]) pila.push(i); else if (pila.length && ABRE[corte[pila[pila.length - 1]]] === c) pila.pop(); }
  if (pila.length) { const i = pila[0]; corte = corte.slice(0, i).trim().length >= 3 ? corte.slice(0, i) : corte.slice(0, i) + corte.slice(i + 1).replace(/[()[\]{}«»“”‘’‹›¿?¡!]/g, ''); }
  return corte.replace(/[\s.,;:·…\-–—/\\(\[{«“‘‹„¿¡'"]+$/u, '') + '…';
}

// 4.19.116: `pantalla` opcional { w, h } (caja centrada en 0, como la manda escena/etiquetas.js): lo que queda entero fuera
// de ella se esconde sin competir (antes una etiqueta fuera de cuadro podía tapar a otra que sí se veía) y las cajas de
// medida ≤ 0 tampoco ocupan lugar. Los choques se buscan en una rejilla (antes todas contra todas en cada cuadro).
export function etiquetasSinEncimar(cajas, margen = 4, pantalla = null) {
  cajas = Array.isArray(cajas) ? cajas : [];
  margen = Number(margen); if (!Number.isFinite(margen) || margen < 0) margen = 4; // margen inválido ya no deja todas encimadas
  const pw = Number(pantalla?.w), ph = Number(pantalla?.h); const recorta = pw > 0 && ph > 0 && Number.isFinite(pw) && Number.isFinite(ph);
  const pri = (c) => { const n = Number(c?.prioridad); return Number.isFinite(n) ? n : 0; }; // «alta»/NaN no desordenan el sort
  const orden = cajas.map((c, i) => i).sort((a, b) => pri(cajas[b]) - pri(cajas[a]) || a - b);
  const vis = cajas.map(() => false);
  const ok = (c) => c && [c.x, c.y, c.w, c.h].every(Number.isFinite) && c.w > 0 && c.h > 0 && (!recorta || (Math.abs(c.x) * 2 < pw + c.w && Math.abs(c.y) * 2 < ph + c.h));
  let celda = 0; for (const c of cajas) if (ok(c)) celda = Math.max(celda, c.w, c.h); celda = Math.max(16, celda + margen * 2);
  const rejilla = new Map(); const clave = (i, j) => i * 100003 + j;
  for (const i of orden) {
    const c = cajas[i]; if (!ok(c)) continue;
    const i0 = Math.floor((c.x - c.w / 2 - margen) / celda), i1 = Math.floor((c.x + c.w / 2 + margen) / celda);
    const j0 = Math.floor((c.y - c.h / 2 - margen) / celda), j1 = Math.floor((c.y + c.h / 2 + margen) / celda);
    let choca = false;
    for (let a = i0 - 1; a <= i1 + 1 && !choca; a++) for (let b = j0 - 1; b <= j1 + 1 && !choca; b++) {
      const l = rejilla.get(clave(a, b)); if (l) choca = l.some((p) => Math.abs(p.x - c.x) * 2 < p.w + c.w + margen * 2 && Math.abs(p.y - c.y) * 2 < p.h + c.h + margen * 2);
    }
    if (choca) continue; vis[i] = true;
    const k = clave(Math.floor(c.x / celda), Math.floor(c.y / celda)); const l = rejilla.get(k); if (l) l.push(c); else rejilla.set(k, [c]);
  }
  return vis;
}

// Vista Base (etapa 2): encuadrar varios puntos del suelo { x, z, r } con la cámara isométrica ortográfica. La cámara mira
// desde (cos ang, sin ang)·300 a 240 de altura (escena/camara.js); el ancho visible es 2·zoom·aspecto y el alto 2·zoom.
// Regresa { cx, cz, zoom } (zoom = media altura visible, con margen y dentro de [min, max]) o null si no hay puntos válidos.
export const ELEV_CAM = Math.atan2(240, 300);
// Límites del zoom (media altura visible). El máximo deja ver México completo aun en pantallas angostas (Vista Mapa, 3.90.x).
export const ZOOM_MIN = 8, ZOOM_MAX = 180;
// (4.12.7) Zoom en texto («50») se lee; -Infinity (rueda sin fin hacia adentro) va al mínimo; ilegible sigue al máximo.
export const zoomEnRango = (z) => { const n = numLegible(z); return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, n === -Infinity ? ZOOM_MIN : Number.isFinite(n) ? n : ZOOM_MAX)); };
export function encuadre(puntos, op) {
  let { ang = Math.PI / 4, aspecto = 1.6, margen = 1.15, alto = 12, min = 8, max = 120 } = op && typeof op === 'object' ? op : {}; // (4.3.19) opciones null → omisión
  const ok = (Array.isArray(puntos) ? puntos : []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z));
  if (!ok.length) return null;
  const pos = (v, def) => (Number.isFinite(v) && v > 0 ? v : def);
  const asp = pos(aspecto, 1.6); margen = pos(margen, 1.15); alto = pos(alto, 12); min = pos(min, 8); max = pos(max, 120);
  if (max < min) max = min; if (!Number.isFinite(ang)) ang = Math.PI / 4;
  const der = { x: Math.sin(ang), z: -Math.cos(ang) }; const fondo = { x: -Math.cos(ang), z: -Math.sin(ang) };
  let h0 = Infinity, h1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const p of ok) {
    const r = Number.isFinite(p.r) && p.r > 0 ? p.r : 0; const h = p.x * der.x + p.z * der.z; const v = p.x * fondo.x + p.z * fondo.z;
    h0 = Math.min(h0, h - r); h1 = Math.max(h1, h + r); v0 = Math.min(v0, v - r); v1 = Math.max(v1, v + r);
  }
  const hc = (h0 + h1) / 2, vc = (v0 + v1) / 2;
  const medioAlto = ((v1 - v0) / 2) * Math.sin(ELEV_CAM) + (alto * Math.cos(ELEV_CAM)) / 2; const medioAncho = (h1 - h0) / 2;
  const zoom = Math.max(min, Math.min(max, Math.max(medioAlto, medioAncho / asp) * margen));
  return { cx: hc * der.x + vc * fondo.x, cz: hc * der.z + vc * fondo.z, zoom };
}

// 4.12.75: medida de una caja (ancho/largo de un distrito) legible y ≥ 0; negativa, Infinity, texto, objeto o lista → 0.
// Antes un ancho negativo volteaba la caja y el distrito se dibujaba encima de la base, e Infinity mandaba el distrito GDL al infinito.
function medidaCaja(v) { if (typeof v !== 'number' && (typeof v !== 'string' || v.trim() === '')) return 0; const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; }
// Campus de la Vista Base (etapa 2): oficina y CEDIS separados por una calle interior, una avenida al frente que los une,
// el patio de maniobras con andenes al oriente del CEDIS y el distrito «Guadalajara» debajo de la avenida, lejos del puerto
// (antes se enciman). Todo relativo a `esc` (Guadalajara en la escena). Calles: { a, b, ancho } en línea recta.
export function campus(esc = { x: 0, z: 0 }) {
  const x = Number.isFinite(esc?.x) ? esc.x : 0, z = Number.isFinite(esc?.z) ? esc.z : 0;
  const avenidaZ = z + 10.5;
  return {
    oficina: { x: x - 9, z: z + 2 }, // base 14 × 14 → x −16…−2
    cedis: { x: x + 11, z: z - 2 }, // base 22 × 16 → x 0…22
    patio: { x: x + 27, z: z - .25, ancho: 10, largo: 19.5, andenes: [-6, -2, 2] }, // x 22…32, z −10…9.5; andenes en z relativas al CEDIS
    calles: [
      { nombre: 'avenida', a: { x: x - 18, z: avenidaZ }, b: { x: x + 33, z: avenidaZ }, ancho: 2 },
      { nombre: 'interior', a: { x: x - 1, z: z - 10 }, b: { x: x - 1, z: avenidaZ - 1 }, ancho: 1.6 },
    ],
    // detalle (3.90.11): estacionamiento al norte de la oficina pegado a la calle interior, barda al norte y oriente del
    // CEDIS + patio, jardín al poniente de la oficina y faroles sobre la banqueta sur de la avenida (sin el cruce interior)
    estacionamiento: { x: x - 9, z: z - 10, ancho: 12, largo: 7, cajones: 10 }, // x −15…−3, z −13.5…−6.5
    banco: { x: x - 9, z: z - 18.5, ancho: 11, largo: 7 }, // tesorería (3.90.28): al norte del estacionamiento · x −14.5…−3.5, z −22…−15
    torre: { x: x + 4, z: z - 16.5, ancho: 6, largo: 6 }, // torre de pronóstico (3.90.29): al norte de la barda del CEDIS · x 1…7, z −19.5…−13.5
    bardas: [{ a: { x: x - .4, z: z - 10.7 }, b: { x: x + 32.7, z: z - 10.7 } }, { a: { x: x + 32.7, z: z - 10.7 }, b: { x: x + 32.7, z: avenidaZ - 1.8 } }],
    jardin: { x: x - 18.3, z: z + 1.5, ancho: 3.2, largo: 14 }, // x −19.9…−16.7
    faroles: Array.from({ length: 9 }, (_, i) => ({ x: x - 16 + i * 6, z: avenidaZ + 1.5 })).filter((f) => Math.abs(f.x - (x - 1)) > 1.5),
    // distrito GDL: su borde de arriba sobre la avenida y su borde izquierdo (con casitas, ~2.8 más) a la derecha de x + 2
    distritoGDL: (ancho = 0, largo = 0) => ({ x: x + 5 + medidaCaja(ancho) / 2, z: avenidaZ + 2 + medidaCaja(largo) / 2 }),
    // terreno del campus (oficina, estacionamiento, jardín, CEDIS, patio, bardas y la banqueta de los faroles) para saber qué
    // distritos reales le caen encima (3.90.12)
    caja: { x0: x - 20, x1: x + 33, z0: z - 23, z1: avenidaZ + 2 }, // z0 −23: incluye el banco
  };
}

// ¿El distrito { x, z } de ancho × largo (más las casitas, ~2.8 a la izquierda) cae sobre el campus o sobre el distrito GDL
// (otra caja { x0, x1, z0, z1 })? Esos van en la capa `mapa`: de cerca no se dibujan encima de la base.
export function encimaDelCampus(c, d, ancho = 0, largo = 0, gdl = null, margen = 1) {
  if (!c?.caja || !d || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return false;
  const w = medidaCaja(ancho), l = medidaCaja(largo);
  margen = Number.isFinite(Number(margen)) && Number(margen) >= 0 && margen !== null && margen !== '' ? Number(margen) : 1;
  const r = { x0: d.x - w / 2 - 2.8 - margen, x1: d.x + w / 2 + margen, z0: d.z - l / 2 - margen, z1: d.z + l / 2 + margen };
  const choca = (b) => !!b && r.x0 < b.x1 && b.x0 < r.x1 && r.z0 < b.z1 && b.z0 < r.z1;
  return choca(c.caja) || choca(gdl);
}

export const ESC = 11; // unidades de escena por grado de longitud (México ≈ 330 × 180 unidades; Fernando: «muy amontonado»)
export const ORIGEN = CIUDADES.GUADALAJARA;
// Proyección del mapa de Sell Out (sellout/mexico-estados.json, viewBox 1000 × 626.6), ajustada por mínimos cuadrados
// contra los centroides de 16 estados (error medio 9.5 px): X = 32.1003·lon + 3792.67 · Y = −33.3885·lat + 1099.92.
// La escena usa esos píxeles escalados (K unidades por px) con Guadalajara en el origen, así el terreno (contorno real
// de México) y las ciudades caen en el mismo sistema.
export const PX = { a: 32.1003, b: 3792.67, c: -33.3885, d: 1099.92 };
export const K = ESC / PX.a;
// Número legible (número o texto numérico finito) o `omision`: null, '', NaN, Infinity, objetos/listas o basura no pasan.
const numO = (v, omision) => { if ((typeof v !== 'number' && typeof v !== 'string') || v.trim?.() === '') return omision; const n = Number(v); return Number.isFinite(n) ? n : omision; };
// lon/lat (o X/Y) ilegibles caen en el origen (Guadalajara) en vez de dar NaN (terreno y objetos fuera de la escena).
export const aPx = (lon, lat) => ({ X: PX.a * numO(lon, ORIGEN.lon) + PX.b, Y: PX.c * numO(lat, ORIGEN.lat) + PX.d });
export const PX_ORIGEN = aPx(ORIGEN.lon, ORIGEN.lat);
export const pxAEscena = (X, Y) => ({ x: (numO(X, PX_ORIGEN.X) - PX_ORIGEN.X) * K, z: (numO(Y, PX_ORIGEN.Y) - PX_ORIGEN.Y) * K });
// Sin lon/lat legibles (null, texto, NaN) cae en el origen (Guadalajara) en vez de dar x/z NaN (objeto fuera de la escena).
export const posDe = (c) => { const lon = Number(c?.lon), lat = Number(c?.lat); if (c?.lon == null || c?.lat == null || c?.lon === '' || c?.lat === '' || !Number.isFinite(lon) || !Number.isFinite(lat)) return { x: 0, z: 0 }; const p = aPx(lon, lat); return pxAEscena(p.X, p.Y); };
// Vista Mapa de México (etapa 2): las puntas del país (Tijuana, Mexicali, Juárez, Piedras Negras, Matamoros, Cancún,
// Tapachula, Los Cabos) encuadradas según el giro y el lienzo, para ver el país completo con todas sus ciudades.
export const EXTREMOS_MEXICO = [[32.53, -117.12], [32.72, -114.72], [31.75, -106.48], [28.7, -100.52], [25.87, -97.5], [21.16, -86.85], [14.9, -92.26], [22.89, -109.91]].map(([lat, lon]) => ({ lat, lon }));
// Pin de cada ciudad en la Vista Mapa: tiendas activas (como su tarjeta) y camiones que van hacia ella.
// Nombre legible de una ciudad (pulido de etiquetas): las claves vienen sin acentos y en mayúsculas («SAN LUIS POTOSI»);
// se devuelven con acentos y conectores en minúscula («San Luis Potosí», «Lagos de Moreno»); CDMX abreviada.
const ACENTOS = { MERIDA: 'Mérida', ENRIQUEZ: 'Enríquez', JUAREZ: 'Juárez', CULIACAN: 'Culiacán', MAZATLAN: 'Mazatlán', TORREON: 'Torreón', POTOSI: 'Potosí', LEON: 'León', QUERETARO: 'Querétaro', GUTIERREZ: 'Gutiérrez', CANCUN: 'Cancún', MEXICO: 'México', OBREGON: 'Obregón', TEHUACAN: 'Tehuacán', CORDOBA: 'Córdoba', SAHAGUN: 'Sahagún', ATIZAPAN: 'Atizapán', TONALA: 'Tonalá', MINATITLAN: 'Minatitlán', LAZARO: 'Lázaro', CARDENAS: 'Cárdenas',
  // 4.12.51: más palabras de ciudades/estados/sucursales del ERP (antes «San Nicolás» salía «San Nicolas», «Ciudad Acuña» «Ciudad Acuna»).
  MICHOACAN: 'Michoacán', ROSALIA: 'Rosalía', YUCATAN: 'Yucatán', NICOLAS: 'Nicolás', GARCIA: 'García', JOSE: 'José', RIO: 'Río', GOMEZ: 'Gómez', MARTIN: 'Martín', ANDRES: 'Andrés', CRISTOBAL: 'Cristóbal', CUAUHTEMOC: 'Cuauhtémoc', COYOACAN: 'Coyoacán', ALVARO: 'Álvaro', NEZAHUALCOYOTL: 'Nezahualcóyotl', MARTINEZ: 'Martínez', TECAMAC: 'Tecámac', CUAUTITLAN: 'Cuautitlán', TULTITLAN: 'Tultitlán', TLAHUAC: 'Tláhuac', OCOTLAN: 'Ocotlán', TEPATITLAN: 'Tepatitlán', AUTLAN: 'Autlán', APATZINGAN: 'Apatzingán', ZITACUARO: 'Zitácuaro', PENJAMO: 'Pénjamo', ACAMBARO: 'Acámbaro', RINCON: 'Rincón', JUCHITAN: 'Juchitán', COMITAN: 'Comitán', PATZCUARO: 'Pátzcuaro', TECOMAN: 'Tecomán', QUINTIN: 'Quintín', ACUNA: 'Acuña', PENASCO: 'Peñasco',
  // 4.12.71: más municipios con acento o eñe (antes «Tlajomulco de Zuniga», «Ciudad Guzman», «Ciudad Lopez Mateos», «Chimalhuacan»).
  ZUNIGA: 'Zúñiga', LOPEZ: 'López', GUZMAN: 'Guzmán', CHIMALHUACAN: 'Chimalhuacán', TEZIUTLAN: 'Teziutlán', ZACATLAN: 'Zacatlán', TEOTIHUACAN: 'Teotihuacán', TEPOTZOTLAN: 'Tepotzotlán', ZAPOTLAN: 'Zapotlán', ACATLAN: 'Acatlán', IXTLAN: 'Ixtlán', TIZAPAN: 'Tizapán', MIAHUATLAN: 'Miahuatlán', JALOSTOTITLAN: 'Jalostotitlán', PANUCO: 'Pánuco', GUAMUCHIL: 'Guamúchil', ANAHUAC: 'Anáhuac', VALPARAISO: 'Valparaíso', ALAMOS: 'Álamos', JIMENEZ: 'Jiménez', ZINAPECUARO: 'Zinapécuaro', ENCARNACION: 'Encarnación', CONCEPCION: 'Concepción', ASUNCION: 'Asunción', JESUS: 'Jesús', MARIA: 'María', BAHIA: 'Bahía', CIENEGA: 'Ciénega', ESTACION: 'Estación', PURISIMA: 'Purísima', GONZALEZ: 'González', HERNANDEZ: 'Hernández', PEREZ: 'Pérez', RAMIREZ: 'Ramírez', SANCHEZ: 'Sánchez', DIAZ: 'Díaz', PENON: 'Peñón',
  // 4.12.103: palabras comunes de plazas y sucursales del ERP (antes «Galerias», «Aragon», «Malecon», «Almacen», «Satelite»).
  GALERIAS: 'Galerías', ARAGON: 'Aragón', MALECON: 'Malecón', ALMACEN: 'Almacén', SATELITE: 'Satélite', JARDIN: 'Jardín',
  // 4.12.105: más municipios con acento (antes «El Marques», «Paraiso», «Moroleon», «Tizimin», «Cuatro Cienegas», «Villa de Alvarez»).
  MARQUES: 'Marqués', PARAISO: 'Paraíso', MOROLEON: 'Moroleón', TIZIMIN: 'Tizimín', TACAMBARO: 'Tacámbaro', MULEGE: 'Mulegé', COMONDU: 'Comondú', MUZQUIZ: 'Múzquiz', CIENEGAS: 'Ciénegas', CIENEGA: 'Ciénega', BALANCAN: 'Balancán', CHAMPOTON: 'Champotón', ESCARCEGA: 'Escárcega', CALKINI: 'Calkiní', HECELCHAKAN: 'Hecelchakán', UMAN: 'Umán', KANASIN: 'Kanasín', TAMUIN: 'Tamuín', EBANO: 'Ébano', NOCHISTLAN: 'Nochistlán', CUENCAME: 'Cuencamé', JOCOTITLAN: 'Jocotitlán', CANATLAN: 'Canatlán', MAPIMI: 'Mapimí', ARMERIA: 'Armería', ALVAREZ: 'Álvarez', PURUANDIRO: 'Puruándiro', YURECUARO: 'Yurécuaro', TANGANCICUARO: 'Tangancícuaro', MARAVATIO: 'Maravatío', ZACUALTIPAN: 'Zacualtipán', IZUCAR: 'Izúcar', PESQUERIA: 'Pesquería', ANAHUAC: 'Anáhuac',
  // 4.12.157: más municipios y plazas con acento (antes «Colon, Qro.», «Villagran», «Pabellon de Arteaga», «Ciudad Constitucion», «Cihuatlan»).
  COLON: 'Colón', VILLAGRAN: 'Villagrán', HUANIMARO: 'Huanímaro', CUERAMARO: 'Cuerámaro', FORTIN: 'Fortín', PABELLON: 'Pabellón', TEPEZALA: 'Tepezalá', JALTIPAN: 'Jáltipan', CONSTITUCION: 'Constitución', ZIMAPAN: 'Zimapán', PERIFERICO: 'Periférico', PANTITLAN: 'Pantitlán', TECALITLAN: 'Tecalitlán', COLOTLAN: 'Colotlán', CIHUATLAN: 'Cihuatlán', TOMATLAN: 'Tomatlán', IXTLAHUACAN: 'Ixtlahuacán', JUANACATLAN: 'Juanacatlán', CUQUIO: 'Cuquío', ETZATLAN: 'Etzatlán', HOPELCHEN: 'Hopelchén', NOCHIXTLAN: 'Nochixtlán', CHERAN: 'Cherán', MATIAS: 'Matías', ALAMO: 'Álamo',
  // 4.12.158: más municipios de Jalisco y el Bajío (antes «Poncitlan», «Tototlan», «Cortazar», «Union de Tula», «Purificacion»).
  CORTAZAR: 'Cortázar', PETATLAN: 'Petatlán', PONCITLAN: 'Poncitlán', JILOTLAN: 'Jilotlán', COQUIMATLAN: 'Coquimatlán', TECOLOTLAN: 'Tecolotlán', ZAPOTITLAN: 'Zapotitlán', TOTOTLAN: 'Tototlán', OLINALA: 'Olinalá', TEOCUITATLAN: 'Teocuitatlán', AMATITAN: 'Amatitán', TENAMAXTLAN: 'Tenamaxtlán', UNION: 'Unión', TLALTIZAPAN: 'Tlaltizapán', TEPOZTLAN: 'Tepoztlán', HUEJUCAR: 'Huejúcar', BOLANOS: 'Bolaños', MIXTLAN: 'Mixtlán', JUCHITLAN: 'Juchitlán', CHIMALTITAN: 'Chimaltitán', FARIAS: 'Farías', TOLIMAN: 'Tolimán', LIMON: 'Limón', ALEJANDRIA: 'Alejandría', JULIAN: 'Julián', MEXTICACAN: 'Mexticacán', AYOTLAN: 'Ayotlán', TEUCHITLAN: 'Teuchitlán', SEBASTIAN: 'Sebastián', BARRAGAN: 'Barragán', PURIFICACION: 'Purificación',
  // 4.12.159: municipios del norte, sureste y Edomex (antes «Jalpa de Mendez», «General Teran», «Villa del Carbon», «Hunucma», «Cosala»).
  MENDEZ: 'Méndez', CUNDUACAN: 'Cunduacán', PANUCO: 'Pánuco', NUNEZ: 'Núñez', HUNUCMA: 'Hunucmá', HALACHO: 'Halachó', MAXCANU: 'Maxcanú', ZIMATLAN: 'Zimatlán', TARIMBARO: 'Tarímbaro', PERIBAN: 'Peribán',
  JERECUARO: 'Jerécuaro', XICHU: 'Xichú', PENAMILLER: 'Peñamiller', SERDAN: 'Serdán', XONACATLAN: 'Xonacatlán', ZUMPAHUACAN: 'Zumpahuacán', TOMAS: 'Tomás', SIMON: 'Simón',
  POLOTITLAN: 'Polotitlán', CARBON: 'Carbón', PIRAMIDES: 'Pirámides', COCOTITLAN: 'Cocotitlán', MARIN: 'Marín', TERAN: 'Terán', TREVINO: 'Treviño', CASTANOS: 'Castaños',
  COSALA: 'Cosalá', BACUM: 'Bácum', BENJAMIN: 'Benjamín', ELIAS: 'Elías', MAZATAN: 'Mazatán', YECORA: 'Yécora', HUEPAC: 'Huépac', BAVIACORA: 'Baviácora', BANAMICHI: 'Banámichi',
  // 4.12.161: palabras comunes de plazas, colonias y giros de sucursal (antes «Plaza Americas», «Centro Historico», «Plaza Pacifico»,
  // «San Angel», «Av. Revolucion», «Papeleria», «Optica»).
  AMERICAS: 'Américas', HISTORICO: 'Histórico', PACIFICO: 'Pacífico', ATLANTICO: 'Atlántico', PENINSULA: 'Península', OCEANO: 'Océano',
  PUBLICA: 'Pública', AVIACION: 'Aviación', REPUBLICA: 'República', REVOLUCION: 'Revolución', MARTIRES: 'Mártires', HEROES: 'Héroes',
  MINERIA: 'Minería', TECNOLOGICO: 'Tecnológico', POLITECNICO: 'Politécnico', AUTONOMA: 'Autónoma', ANGEL: 'Ángel', JERONIMO: 'Jerónimo',
  LINEA: 'Línea', ELECTRONICA: 'Electrónica', COMPUTACION: 'Computación', PAPELERIA: 'Papelería', TELEFONIA: 'Telefonía', OPTICA: 'Óptica',
  MUSICA: 'Música', CAFETERIA: 'Cafetería',
  // 4.19.70: municipios del catálogo nuevo.
  BENITEZ: 'Benítez', HUAMUXTITLAN: 'Huamuxtitlán', COALCOMAN: 'Coalcomán',
  // 4.19.71
  TANCITARO: 'Tancítaro',
  // 4.19.72
  METZTITLAN: 'Metztitlán', KANTUNILKIN: 'Kantunilkín',
  // 4.19.77
  MEXTICACAN: 'Mexticacán', CHIQUILISTLAN: 'Chiquilistlán',
  // 4.19.78
  CANADAS: 'Cañadas' };
const CONECTORES = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'Y', 'EL']);
const EDO_SIGLA = Object.fromEntries(['AGS', 'CAMP', 'CHIS', 'CHIH', 'COAH', 'COL', 'DGO', 'GTO', 'GRO', 'HGO', 'JAL', 'MEX', 'MICH', 'MOR', 'NAY', 'OAX', 'PUE', 'QRO', 'SIN', 'SON', 'TAB', 'TAMPS', 'TLAX', 'VER', 'YUC', 'ZAC']
  .map((s) => [s, `${s}.`]).concat([['NL', 'N.L.'], ['SLP', 'S.L.P.'], ['BC', 'B.C.'], ['BCS', 'B.C.S.'], ['QROO', 'Q. ROO']]));
const SIGLA_CIUDAD = { GDL: 'Guadalajara', MTY: 'Monterrey', EDOMEX: 'Estado de México', ZMG: 'Zona Metropolitana de Guadalajara' };
const ABREV_CIUDAD = { CD: 'Ciudad', GRAL: 'General', STA: 'Santa', STO: 'Santo', SN: 'San', PTO: 'Puerto', EDO: 'Estado', GTZ: 'Gutiérrez' }; // 4.12.99: «PTO. VALLARTA», «EDO. DE MEXICO»; 4.12.146: «TUXTLA GTZ»
const ESTADO_NOMBRE = new Set(['AGUASCALIENTES', 'BAJA CALIFORNIA', 'BAJA CALIFORNIA SUR', 'CAMPECHE', 'CHIAPAS', 'CHIHUAHUA', 'COAHUILA', 'COLIMA', 'DURANGO', 'GUANAJUATO', 'JALISCO', 'MICHOACAN', 'NAYARIT', 'NUEVO LEON', 'OAXACA', 'PUEBLA', 'QUERETARO', 'QUINTANA ROO', 'SAN LUIS POTOSI', 'SINALOA', 'SONORA', 'TABASCO', 'TAMAULIPAS', 'TLAXCALA', 'VERACRUZ', 'YUCATAN', 'ZACATECAS']);
const PREFIJO_LUGAR = new Set(['CIUDAD', 'CD', 'VILLA', 'PUERTO', 'PTO', 'HEROICA', 'NUEVO', 'NUEVA', 'SAN', 'SANTA', 'SN', 'STA']);
export function nombreCiudad(ciudad) {
  // 4.12.2: «CDMX» / «Cd. de México» ya no salen «Cdmx» / «Cd de México»; sin letras («123», «-», un número) no es ciudad → ''.
  const k = norm(ciudad); if (!k || !/\p{L}/u.test(k)) return '';
  // 4.15.16: texto de relleno del ERP/Sheets («null», «NULL», «undefined», «N/A», «S/N», «Sin ciudad», «Desconocida») no es
  // ciudad → '' (antes «va a Cliente (Null)», pines y tarjetas con «N/a»).
  if (typeof ciudad === 'string' && (!unirTexto(ciudad) || /^\s*(?:n\s*\/\s*a|s\s*\/\s*n|sin\s+(?:ciudad|dato|datos|info)|desconocid[ao]|ninguna?|-+)\s*\.?\s*$/i.test(ciudad))) return '';
  // 4.19.7: más relleno («TBD», «XXX», «Por definir», «Por asignar», «N.A.», «NA», «N/D», «No aplica», «No disponible»,
  // «Sin asignar», «Sin municipio», «[N/A]») tampoco es ciudad (antes pines y tarjetas con «Tbd», «Por Definir», «N/d»).
  if (typeof ciudad === 'string' && /^\s*[[(«"']?\s*(?:n\s*\/\s*[ad]|n\.?\s*[ad]\.?|s\s*\/\s*n|tbd|x{2,}|por\s+(?:definir|asignar|confirmar)|no\s+(?:aplica|disponible|asignad[ao]|definid[ao])|sin\s+(?:asignar|definir|municipio|localidad|plaza|estado|ubicaci[oó]n))\s*\.?\s*[\])»"']?\s*$/i.test(ciudad)) return '';
  // 4.12.144: «MEXICO D.F.», «MEXICO, DF», «CIUDAD DE MEXICO, CDMX», «CD. DE MEXICO D.F.» también son CDMX (antes «México D.F.»).
  if (/^(?:(?:(?:CIUDAD|CD\.?) DE )?MEXICO\s*,?\s*)?(?:CDMX|D\.?\s?F\.?)$|^(?:CIUDAD|CD\.?) DE MEXICO(?:\s*,?\s*(?:CDMX|D\.?\s?F\.?))?$/.test(k)) return 'CDMX';
  // 4.12.142: siglas de ciudad sueltas como las escriben en Sheets/ERP («GDL», «MTY», «EDOMEX») salen con su nombre
  // (antes «Gdl» / «Mty» / «Edomex») y un estado suelto con su sigla («SLP» → «S.L.P.», «NL» → «N.L.», «QRO» → «Qro.»).
  const sigla = SIGLA_CIUDAD[k.replace(/\.$/, '')]; if (sigla) return sigla;
  // 4.12.83: abreviaturas del ERP completas («CD. JUAREZ» → «Ciudad Juárez», «GRAL. ESCOBEDO» → «General Escobedo»,
  // «STA. CATARINA» → «Santa Catarina», «SN PEDRO» → «San Pedro»; antes «Cd. Juárez» / «Gral. Escobedo»). Sólo para mostrar.
  // 4.12.99: siglas con punto quedan en mayúsculas («S.L.P.», «N.L.», antes «S.l.p.») y la palabra con coma o punto al final
  // conserva su acento («MERIDA, YUC.» → «Mérida, Yuc.», antes «Merida, Yuc.»; «SAN LUIS POTOSI, S.L.P.»).
  // 4.12.103: las palabras se arman sobre el texto original en mayúsculas (con sus acentos y eñes) y sólo se buscan con `norm()`:
  // antes «CAÑADA» / «MONTAÑA» salían «Canada» / «Montana» porque `norm()` quita la tilde de la ñ.
  let o = typeof ciudad === 'string' ? ciudad.normalize('NFC').toLocaleUpperCase('es-MX').trim() : k;
  if (EDO_SIGLA[k.replace(/\.$/, '')]) o = EDO_SIGLA[k.replace(/\.$/, '')];
  // 4.12.143: coma pegada entre letras lleva espacio («MONTERREY,NL» → «Monterrey, N.L.», «LEON,GTO.» → «León, Gto.»; antes
  // «Monterrey,nl» / «Leon,gto.») y «EDO MEX» / «EDO. MEX.» al final es el Estado de México (antes «Edo, Mex.» / «Estado Mex.»).
  o = o.replace(/(\p{L}\.?)\s*,\s*(?=\p{L})/gu, '$1, ').replace(/(^|[\s,])EDO\.?\s+MEX(ICO)?\.?$/u, '$1ESTADO DE MÉXICO');
  // 4.12.139: estado abreviado al final sin coma («LEON GTO», «MONTERREY NL», «CANCUN QROO») sale como con coma
  // («León, Gto.», «Monterrey, N.L.», «Cancún, Q. Roo»; antes «León Gto» / «Monterrey Nl»). No si lo precede un conector
  // («EDO DE MEX» sigue «Estado de Mex») ni si la clave es sólo la sigla. 4.12.143: también con coma («MONTERREY, NL» → «Monterrey, N.L.»).
  // 4.12.145: también la sigla con puntos o espacios sin coma («ENSENADA B.C.» → «Ensenada, B.C.», «APODACA, N. L.» →
  // «Apodaca, N.L.», «CHETUMAL Q.ROO» → «Chetumal, Q. Roo»; antes sin coma, «N. L.» o «Q.roo») y Morelos/Sinaloa
  // («CUERNAVACA MOR» → «Cuernavaca, Mor.», «CULIACAN SIN» → «Culiacán, Sin.»; antes «Cuernavaca Mor»).
  const ed = /^(.*\p{L})(?:\s*,\s*|\s+)((?:\p{L}{1,4}\.\s?){1,3}\p{L}*\.?|\p{L}+\.?)$/u.exec(o);
  const edK = ed ? norm(ed[2]).replace(/[.\s]/g, '') : '';
  if (ed && EDO_SIGLA[edK] && !CONECTORES.has(norm(ed[1].split(/\s+/).pop()))) o = `${ed[1]}, ${EDO_SIGLA[edK]}`;
  // 4.12.146: estado escrito completo al final sin coma («ZAPOPAN JALISCO» → «Zapopan, Jalisco», «SAN NICOLAS NUEVO LEON» →
  // «San Nicolás, Nuevo León»; antes «Zapopan Jalisco»). No tras conector («VICTORIA DE DURANGO»), ni tras «Ciudad/Villa/Puerto»
  // («CIUDAD OBREGON», «PUERTO MORELOS»), ni Hidalgo/Guerrero/Morelos/México, que también son nombres de municipios.
  else {
    const ws = o.split(/\s+/);
    for (const n of [3, 2, 1]) {
      if (ws.length <= n) continue;
      const antes = ws[ws.length - n - 1], ak = norm(antes).replace(/\.$/, '');
      if (ESTADO_NOMBRE.has(norm(ws.slice(-n).join(' '))) && /\p{L}\.?$/u.test(antes) && !CONECTORES.has(ak) && !PREFIJO_LUGAR.has(ak)) { o = `${ws.slice(0, -n).join(' ')}, ${ws.slice(-n).join(' ')}`; break; }
    }
  }
  // 4.12.162: la alcaldía «GUSTAVO A MADERO» lleva el punto de la inicial («Gustavo A. Madero», antes «Gustavo A Madero»).
  o = o.replace(/(^|\s)GUSTAVO\s+A\.?\s+MADERO(?=$|[\s,.;)])/u, '$1GUSTAVO A. MADERO');
  return o.replace(/^(CD|GRAL|STA|STO|PTO|EDO)\.(?=\p{L})/u, '$1. ').split(/\s+/).map((w, i, ws) => {
    // 4.12.142: «MEX» tras «DE» es México («EDO. DE MEX» → «Estado de México», «NAUCALPAN, EDO DE MEX.»; antes «Estado de Mex»).
    if (i > 0 && norm(ws[i - 1]) === 'DE' && /^MEX\.?[,;)]?$/.test(norm(w))) return `México${w.replace(/^MEX\.?/i, '')}`;
    const ab = ABREV_CIUDAD[norm(w.replace(/\.$/, ''))]; if (ab) return ab;
    if (/^(\p{L}\.){2,}$/u.test(w.replace(/^[("«'“¿¡[]+|[,;:)"»'”\]]+$/gu, ''))) return w; // 4.12.102: «(S.A.» / «C.V.)» siguen siglas
    // 4.12.102: signos al inicio («(», comillas, «¿») se apartan como los del final («(PERISUR)» → «(Perisur)», antes «(perisur)»).
    const [, a, c, p] = /^([("«'“¿¡[]*)(.*?)([.,;:)"»'”\]]*)$/u.exec(w), n = norm(c);
    const cap = (x) => ACENTOS[norm(x)] || x.charAt(0) + x.slice(1).toLocaleLowerCase('es-MX');
    if (n === 'CDMX') return `${a}CDMX${p}`; // 4.12.163: «COYOACAN, CDMX» → «Coyoacán, CDMX» (antes «Coyoacán, Cdmx»)
    // 4.12.162: palabra con guion entre letras lleva mayúscula y acento en cada parte («XALAPA-ENRIQUEZ» → «Xalapa-Enríquez»,
    // antes «Xalapa-enriquez»).
    if (!ACENTOS[n] && /\p{L}-\p{L}/u.test(c)) return a + c.split('-').map(cap).join('-') + p;
    return a + (ACENTOS[n] || (i > 0 && CONECTORES.has(n) ? c.toLocaleLowerCase('es-MX') : cap(c))) + p;
  }).join(' ');
}
export function pinCiudad(distrito, camiones = []) {
  const nombre = nombreCiudad(distrito?.ciudad);
  // tiendas que no son lista ya no lanzan error; la ciudad empata con norm() (espacios/acentos/mayúsculas) y una ciudad vacía
  // no junta camiones (antes un camión sin ciudad contaba en un distrito sin ciudad: undefined === undefined)
  // 4.19.151: las activas se cuentan como la tarjeta (`tiendasCiudad`: sin las de reparto «Clientes en …»); antes el pin y el acceso rápido las sumaban.
  // 4.19.165: también la tienda «(en línea)» que vive en la sede de su cuenta, como la tarjeta, el globo, el buscador y el KPI
  // «Tiendas» (antes el pin la sacaba: Guadalajara con su tienda en línea vendiendo decía «🏬 2» y la tarjeta «3 activas»).
  const activas = tiendasCiudad(distrito?.tiendas).activas, k = norm(distrito?.ciudad);
  const llegando = k ? comoLista(camiones).filter((c) => c && norm(c.ciudad) === k).length : 0;
  // 4.7.63: conteos con miles es-MX («🏬 1,200», antes «🏬 1200») y `nombre` aparte (ciudad en blanco → '').
  const mil = (n) => n.toLocaleString('es-MX');
  return { nombre, activas, llegando, texto: [nombre, `🏬 ${mil(activas)}`, llegando ? `🚚 ${mil(llegando)}` : null].filter(Boolean).join(' · ') };
}
// Acceso rápido (minimapa, paso 1): las n ciudades con más actividad = tiendas activas + camiones llegando (empate: más tiendas).
export function ciudadesTop(modelo, n = 5) {
  n = Math.max(0, Math.floor(Number(n))); if (!Number.isFinite(n)) n = 5; // n en texto/decimal/basura (antes NaN → lista vacía)
  const ds = comoLista(modelo?.distritos).filter(Boolean); // distritos/tiendas que no son lista: vacío, no error ni NaN en el orden
  return ds.map((d) => { const p = pinCiudad(d, camionesEnRuta(modelo)); /* 4.19.135: todos los camiones */ const actividad = p.activas + p.llegando;
    // 4.7.67: `cifra` y `titulo` con miles es-MX y `plural()` («León 1,250», «1 tienda activa · 1 camión llegando»; antes «1200 tiendas» y plural a mano en Ciudad.jsx).
    const titulo = `Ir a ${p.nombre}: ${plural(p.activas, 'tienda activa', 'tiendas activas')}${p.llegando ? ` · ${plural(p.llegando, 'camión', 'camiones')} llegando` : ''}`;
    return { ciudad: d.ciudad, nombre: p.nombre, activas: p.activas, llegando: p.llegando, actividad, cifra: actividad.toLocaleString('es-MX'), titulo, tiendas: tiendasCiudad(d.tiendas).total /* 4.19.152: sin reparto, como la tarjeta */ }; })
    .filter((c) => c.nombre && c.actividad > 0).sort((x, y) => y.actividad - x.actividad || y.tiendas - x.tiendas).slice(0, n);
}
// Botón único Base/Mapa: estás «en la base» si la cámara está cerca del encuadre de la Vista Base (centro a menos de medio
// encuadre y zoom no más de 1.5× el de la base); si no, estás lejos y el botón ofrece volver. Sin datos cuenta como base.
export function enLaBase(v, b) { if (!v || !b || ![v.zoom, v.cx, v.cz, b.zoom, b.cx, b.cz].every(Number.isFinite)) return true; return Math.hypot(v.cx - b.cx, v.cz - b.cz) <= b.zoom * 0.5 && v.zoom <= b.zoom * 1.5; }
// Viajar (3.90.16): Vista Ciudad = encuadre de las manzanas de un distrito ({ x, z, ancho, largo }) con la calle de enfrente;
// el zoom no pasa de DETALLE.gente para que de cerca se vean la gente y las tiendas.
export function vistaCiudad(caja, op) {
  // 4.15.13: centro, medidas, ángulo y aspecto en texto («12») se leen; antes un centro en texto no viajaba (null) y
  // una medida en texto encuadraba como 8 aunque el distrito fuera grande. Medida negativa/ilegible → 8.
  const o = op && typeof op === 'object' ? op : {}; const ang = numO(o.ang, Math.PI / 4), aspecto = numO(o.aspecto, 1.6);
  if (!caja || typeof caja !== 'object') return null;
  const cx = numO(caja.x, NaN), cz = numO(caja.z, NaN); if (!Number.isFinite(cx) || !Number.isFinite(cz)) return null;
  const w = medidaCaja(caja.ancho) || 8, l = medidaCaja(caja.largo) || 8;
  const esq = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ x: cx + a * w / 2, z: cz + b * l / 2 + (b > 0 ? 2 : 0), r: 2 }));
  return encuadre(esq, { ang, aspecto, margen: 1.2, min: 14, max: DETALLE.gente - 5 });
}
// Nivel para el botón: 'base' (campus), 'ciudad' (cerca de la ciudad a la que viajaste) o 'lejos' (mapa o en medio).
export function nivelVista(v, base, ciudad = null) {
  if (enLaBase(v, base)) return 'base';
  // Ciudad con centro ilegible ya no cuenta (antes enLaBase() daba «true» sin datos y el botón decía «ciudad» siempre).
  if (ciudad && [ciudad.zoom, ciudad.cx, ciudad.cz].every(Number.isFinite) && v && [v.zoom, v.cx, v.cz].every(Number.isFinite) && enLaBase(v, ciudad)) return 'ciudad';
  return 'lejos';
}
// Minimapa (paso 2): plano chico norte arriba de ancho × alto px con el contorno EXTREMOS_MEXICO, un punto por ciudad y el
// paso escena ↔ plano. aSvg(x, z) → { u, v }; aEscena(u, v) → { x, z }; marco(vista) = { u, v, r } del marcador de la cámara;
// cercana(u, v, maxPx) = la ciudad más cerca del toque (o null si ninguna queda a menos de maxPx).
export function planoMini(distritos = [], op) {
  let { ancho = 150, alto = 96, margen = 6 } = op && typeof op === 'object' ? op : {};
  ancho = Number.isFinite(ancho) && ancho > 0 ? ancho : 150; alto = Number.isFinite(alto) && alto > 0 ? alto : 96;
  margen = Number.isFinite(margen) && margen >= 0 && margen * 2 < Math.min(ancho, alto) ? margen : Math.min(6, Math.min(ancho, alto) / 4);
  const pts = EXTREMOS_MEXICO.map(posDe);
  const x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x)), z0 = Math.min(...pts.map((p) => p.z)), z1 = Math.max(...pts.map((p) => p.z));
  const s = Math.min((ancho - 2 * margen) / (x1 - x0), (alto - 2 * margen) / (z1 - z0));
  const ox = (ancho - (x1 - x0) * s) / 2, oz = (alto - (z1 - z0) * s) / 2;
  const aSvg = (x, z) => ({ u: ox + (x - x0) * s, v: oz + (z - z0) * s });
  // 4.12.9: el toque en el borde del plano (fuera del contorno) ya no lleva la cámara al mar: se acota a las puntas de México;
  // u/v ilegibles (NaN, texto basura) → null (el minimapa no mueve la cámara) en vez de { x: NaN, z: NaN }.
  const aEscena = (u, v) => { u = numO(u, NaN); v = numO(v, NaN); if (!Number.isFinite(u) || !Number.isFinite(v)) return null; return { x: Math.max(x0, Math.min(x1, x0 + (u - ox) / s)), z: Math.max(z0, Math.min(z1, z0 + (v - oz) / s)) }; };
  const r1 = (n) => Math.round(n * 10) / 10;
  const contorno = pts.map((p) => { const q = aSvg(p.x, p.z); return `${r1(q.u)},${r1(q.v)}`; }).join(' ');
  const puntos = (Array.isArray(distritos) ? distritos : []).filter((d) => d?.ciudad && Number.isFinite(d?.pos?.x) && Number.isFinite(d?.pos?.z)).map((d) => { const q = aSvg(d.pos.x, d.pos.z); return { ciudad: d.ciudad, u: r1(q.u), v: r1(q.v) }; });
  const marco = (vista) => { if (!vista || !Number.isFinite(vista.cx) || !Number.isFinite(vista.cz)) return null; const q = aSvg(vista.cx, vista.cz); return { u: r1(Math.max(0, Math.min(ancho, q.u))), v: r1(Math.max(0, Math.min(alto, q.v))), r: r1(Math.max(3, Math.min(alto / 2, (Number.isFinite(vista.zoom) ? vista.zoom : 0) * s))) }; };
  const cercana = (u, v, maxPx = 8) => { let mejor = null, dm = maxPx; for (const p of puntos) { const dd = Math.hypot(p.u - u, p.v - v); if (dd <= dm) { dm = dd; mejor = p.ciudad; } } return mejor; };
  return { ancho, alto, contorno, puntos, aSvg, aEscena, marco, cercana };
}
// Última vista por usuario (localStorage): clave por user_id y lectura tolerante. leerVista(texto) → { cx, cz, zoom } o null si
// el texto no es JSON, faltan números o el centro cae fuera de México (con un margen); el zoom se acota a [ZOOM_MIN, ZOOM_MAX].
// 4.7.75: el user_id se limpia (espacios fuera); si llega como objeto, lista, booleano, NaN o en blanco usa «anon» (antes
// «acteck.ciudad.vista.[object Object]» y « u1 » guardaba otra vista que «u1»).
export const claveVista = (userId) => { const id = typeof userId === 'string' ? userId.trim() : typeof userId === 'number' && Number.isFinite(userId) ? String(userId) : ''; return `acteck.ciudad.vista.${id || 'anon'}`; };
export function leerVista(texto) {
  let v; try { v = JSON.parse(texto); } catch { return null; }
  if (!v || !Number.isFinite(v.cx) || !Number.isFinite(v.cz) || !Number.isFinite(v.zoom)) return null;
  const pts = EXTREMOS_MEXICO.map(posDe), m = 40;
  if (v.cx < Math.min(...pts.map((p) => p.x)) - m || v.cx > Math.max(...pts.map((p) => p.x)) + m || v.cz < Math.min(...pts.map((p) => p.z)) - m || v.cz > Math.max(...pts.map((p) => p.z)) + m) return null;
  return { cx: v.cx, cz: v.cz, zoom: zoomEnRango(v.zoom) };
}
/** Banco/tesorería (3.90.28): cartera vencida de los propios (`v_vision_cartera_consolidada`, la misma de la Matriz) y pagos
 *  abiertos de Pagos V3 que vencen en 7 días o ya vencieron, con las MISMAS reglas de la bandeja (`venceEn`/`estaVencido` de
 *  `comercial/pagosv3/estados.js`, que `datos.js` pasa en `reglas` para que este archivo siga sin imports); sin reglas, no cuenta pagos. */
// Fecha de «hoy» siempre válida: Date válido tal cual; 'AAAA-MM-DD' (a mediodía local) o número/ISO
// si se pueden leer; cualquier otra cosa (null, texto, fecha inválida) → ahora. Evita que una
// fecha mala tumbe el modelo o una capa de la Ciudad.
export function fechaHoy(h) {
  if (h instanceof Date) return Number.isNaN(h.getTime()) ? new Date() : h;
  // 4.12.86: 'AAAA-MM-DD' imposible ('2026-02-30', mes 13) cae en ahora (antes se recorría al 2 de marzo) y el texto que
  // `fechaIso()` entiende sin hora («26/11/2026», «26 nov 2026», «20261126») va a mediodía local de ese día.
  if (typeof h === 'string') {
    const s = h.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return fechaIso(s) ? new Date(`${s}T12:00:00`) : new Date();
    const t = new Date(s), vale = s !== '' && !Number.isNaN(t.getTime());
    if (vale && /\d:\d\d/.test(s)) return t; // con hora: se respeta
    const iso = fechaIso(s); // sólo el día: a mediodía, como 'AAAA-MM-DD'
    return iso ? new Date(`${iso}T12:00:00`) : vale ? t : new Date();
  }
  if (typeof h === 'number') { const t = new Date(h); if (!Number.isNaN(t.getTime())) return t; }
  return new Date();
}

export function resumenBanco(cartera = [], pagos = [], hoyIso = diaLocal().iso, reglas = null) {
  // Pulido (4.3.28): «hoy» inválido usa hoy (antes NaN: ningún pago contaba); fechas de pago con `fechaIso()` (« 2026-10-09»
  // con espacios o un Date ya cuentan; una programada ilegible cae a la de compromiso); estado con espacios/mayúsculas
  // («Rechazado », « pagado») se lee; reglas que no son función o que lanzan error con un pago no tiran el banco.
  hoyIso = fechaIso(hoyIso) ?? fechaIso(fechaHoy(hoyIso));
  const conVencido = comoLista(cartera).filter((c) => N(c?.vencido) > 0);
  const fn = (f) => (typeof f === 'function' ? f : null), vence = fn(reglas?.venceEn), vencido = fn(reglas?.estaVencido);
  const seguro = (f, ...a) => { try { return !!f(...a); } catch { return false; } };
  const limpio = (p) => { const est = typeof p.estado === 'string' ? p.estado.trim().toLowerCase() : p.estado; const fp = fechaIso(p.fecha_programada), fc = fechaIso(p.fecha_compromiso); return { ...p, estado: est, fecha_programada: fp ?? fc, fecha_compromiso: fc }; };
  const abiertos = vence && vencido ? comoLista(pagos).filter((p) => p && typeof p === 'object').map(limpio).filter((p) => p.estado !== 'rechazado') : [];
  const semana = abiertos.filter((p) => seguro(vence, p, 7, hoyIso)), vencidos = abiertos.filter((p) => seguro(vencido, p, hoyIso));
  // 4.7.81: saldo total, % vencido y DSO ponderado por saldo (sólo cuentas con saldo > 0 y DSO), igual que la cartera de Inicio
  // (`dsoPonderado(filas, { soloConSaldo: true })`, `pctDe(vencido, saldo)`), para que el banco cuadre con el dashboard.
  const filasC = comoLista(cartera).filter((c) => c && typeof c === 'object');
  const saldo = filasC.reduce((s, c) => s + N(c.saldo), 0), vencTotal = filasC.reduce((s, c) => s + N(c.vencido), 0);
  let num = 0, den = 0; for (const c of filasC) { if (c.dso == null || !(N(c.saldo) > 0)) continue; const k = leeNum(c.dso); if (k == null) continue; num += k * N(c.saldo); den += N(c.saldo); }
  // 4.12.27: cartera a más de 90 días (`aging_mas90`), como la frase de cartera de Inicio («$X con más de 90 días»).
  const mas90 = filasC.reduce((s, c) => s + Math.max(0, N(c.mas90)), 0);
  const dso = den > 0 ? Math.round(num / den) : null, pctVencido = saldo > 0 ? (vencTotal / saldo) * 100 : null;
  // 4.19.127: fecha del corte más reciente, como el encabezado de la cartera de Inicio («Cartera · corte 30 nov»); centinelas
  // de más de 20 años de hoy no cuentan.
  const anioHoy = Number(hoyIso.slice(0, 4)); let corte = null;
  for (const c of filasC) { const f = fechaIso(c.corte); if (f && Math.abs(Number(f.slice(0, 4)) - anioHoy) <= 20 && (!corte || f > corte)) corte = f; }
  return { saldo, pctVencido, dso, mas90, corte, carteraVencida: conVencido.reduce((s, c) => s + N(c.vencido), 0), cuentasVencidas: conVencido.length, pagosSemana: semana.length, montoSemana: semana.reduce((s, p) => s + N(p.monto), 0), pagosVencidos: vencidos.length, montoVencido: vencidos.reduce((s, p) => s + N(p.monto), 0) };
}

/** Torre de pronóstico (3.90.29): propuestas de forecast no borrador (`forecast_propuestas` + líneas, como Proyectos y forecast)
 *  y avisos de arribo (`forecast_avisos`) de ayer a 7 días. Un aviso con fecha ya pasada = atrasado. */
export function resumenTorre(propuestas = [], avisos = [], hoyIso = diaLocal().iso) {
  // Pulido (3.110.4): líneas nulas y una fecha inválida ya no tiran el modelo (la fecha mala usa hoy).
  // Pulido (4.3.27): fechas con `fechaIso()` — « 2026-10-08» (espacios) ya no sale atrasado, una fecha ilegible no cuenta
  // y un Date sí; hoy con espacios/Date se lee; líneas que no son lista (objeto, texto) ya no cuentan como línea.
  hoyIso = fechaIso(hoyIso) ?? fechaIso(fechaHoy(hoyIso)); const t0 = Date.parse(`${hoyIso}T00:00:00Z`);
  // Pulido (4.7.82): estatus con espacios/mayúsculas (« Borrador ») sigue siendo borrador; un cierre en blanco (« ») o
  // ilegible no cierra la propuesta; `confirmado` en texto ('false', '0', '') ya no cuenta como confirmada; un
  // `comprado_at` en blanco ya no cuenta como comprada; piezas negativas no restan; renglones que no son objeto se saltan.
  const esObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const si = (v) => (typeof v === 'string' ? ['true', 't', 'si', 'sí', '1'].includes(v.trim().toLowerCase()) : v === true || v === 1);
  const hay = (v) => (typeof v === 'string' ? !!v.trim() : v instanceof Date ? Number.isFinite(v.getTime()) : v != null && v !== false);
  // 4.19.28: estatus «cerrada» (el CHECK de `forecast_propuestas` lo permite) sin `cerrado_at` ya no cuenta como abierta; antes
  // sólo la fecha de cierre la cerraba y la torre decía «N abiertas» con propuestas ya cerradas.
  const est = (p) => (typeof p.estatus === 'string' ? p.estatus.trim().toLowerCase() : p.estatus);
  const ps = comoLista(propuestas).filter((p) => esObj(p) && est(p) !== 'borrador');
  const lineas = ps.flatMap((p) => comoLista(p.forecast_propuesta_lineas)).filter(esObj);
  const mas7 = new Date(t0 + 7 * 86400000).toISOString().slice(0, 10);
  // 4.19.126: cada línea tiene hasta dos avisos (tipo «3dias» y «dia», UNIQUE (linea_id, tipo)) con el mismo arribo; la torre los
  // contaba dos veces («2 arribos» y el doble de piezas por un solo SKU). Uno por `linea_id` (gana «dia», como Forecast); sin id, cada uno cuenta.
  const porLinea = new Map(); let sinId = 0;
  comoLista(avisos).filter(esObj).forEach((a) => {
    const k = a.linea_id == null || String(a.linea_id).trim() === '' ? `~${sinId++}` : String(a.linea_id).trim();
    if (!porLinea.has(k) || String(a.tipo ?? '').trim().toLowerCase() === 'dia') porLinea.set(k, a);
  });
  const av = [...porLinea.values()].map((a) => [a, fechaIso(a.fecha_arribo)]).filter(([, f]) => f && f <= mas7);
  const atrasados = av.filter(([, f]) => f < hoyIso);
  // 4.19.141: `confirmado` es numeric (piezas confirmadas), no sí/no: la torre sólo contaba la línea con exactamente 1 pieza. Como Forecast
  // (`estadoFila`), manda `estado` (confirmado, parcial, comprado, arribado, subido_crm); sin estado, piezas > 0 (o true) confirman.
  // Comprada: `comprado_at` o estado comprado/arribado.
  const estL = (l) => (typeof l.estado === 'string' ? l.estado.trim().toLowerCase() : '');
  const conf = (l) => (estL(l) ? ['confirmado', 'parcial', 'comprado', 'arribado', 'subido_crm'].includes(estL(l)) : si(l.confirmado) || N(l.confirmado) > 0);
  const comp = (l) => hay(l.comprado_at) || ['comprado', 'arribado'].includes(estL(l));
  return { abiertas: ps.filter((p) => !hay(p.cerrado_at) && est(p) !== 'cerrada').length, lineas: lineas.length, confirmadas: lineas.filter(conf).length, compradas: lineas.filter(comp).length, arribos7: av.length - atrasados.length, piezas7: av.reduce((s, [a]) => s + Math.max(0, N(a.piezas_a_reservar)), 0), atrasados: atrasados.length };
}

// Pulido (4.19.119): conteos del puerto sobre TODOS los contenedores, no sólo los dibujados (`puerto.barcos` se recorta a 12
// y `puerto.tarimas` a 8): con más contenedores la tarjeta decía «Navegando 12» / «Descargando 8» y el globo podía quedarse
// corto. Mismas reglas que tenían la tarjeta (llegan en 7 días, ETA vencida, sin ETA) y el globo (llegan en ≤ 3 días).
export function conteoPuerto(barcos = [], tarimas = []) {
  const bs = comoLista(barcos).filter((x) => x && typeof x === 'object');
  const d = (x) => (Number.isFinite(x.llegaEnDias) ? x.llegaEnDias : null);
  const enMar = bs.filter((x) => !x.arribo);
  return {
    navegando: bs.length,
    tarde: enMar.filter((x) => d(x) != null && d(x) < 0).length,
    pronto7: bs.filter((x) => d(x) != null && d(x) >= 0 && d(x) <= 7).length,
    pronto3: enMar.filter((x) => d(x) != null && d(x) >= 0 && d(x) <= 3).length,
    sinEta: bs.filter((x) => d(x) == null).length,
    descargando: comoLista(tarimas).filter(Boolean).length,
    // 4.19.133: lo que usa la cadena (`cadenaSuministro`/`cintasCadena`), con su regla (ETA ≤ 0 ya está en el puerto; texto «-2» cuenta).
    // 4.19.161: con `alPuerto` (días a la ETA del PUERTO) como `rumboBarcos()`: un contenedor con la ETA del puerto vencida y el arribo
    // al CEDIS en unos días (aduana) ya está atracado o en fila en la escena, pero `llegaEnDias` (días al CEDIS) lo dejaba «En el mar»,
    // en «Navegando» y en el KPI. «Más de 3 días de atraso» (rojo) no cuenta los que ya tienen arribo al CEDIS programado (como `tarde`).
    ...(() => { const e = (x) => (x.alPuerto !== undefined ? leeDias(x.alPuerto) : leeDias(x.llegaEnDias)), mar = bs.filter((x) => !(e(x) != null && e(x) <= 0)), pu = bs.filter((x) => e(x) != null && e(x) <= 0);
      return { mar: mar.length, piezasMar: mar.reduce((s, x) => s + numero(x.piezas), 0), vencidos: pu.filter((x) => e(x) < 0).length, programados: pu.filter((x) => e(x) < 0 && x.arribo).length, hoyPuerto: pu.filter((x) => e(x) === 0).length, muyTarde: pu.filter((x) => e(x) < -3 && !x.arribo).length }; })(),
  };
}
// El conteo guardado por `construirModelo` (lista completa) o, si no viene, el de las listas dibujadas (como antes).
const conteoDe = (p) => (p && typeof p.conteo === 'object' && p.conteo && Number.isFinite(p.conteo.navegando) ? p.conteo : conteoPuerto(p?.barcos, p?.tarimas));
// 4.19.154: subtítulo del puerto (globo y etiqueta) como su tarjeta: navegando sobre todos (`conteoDe`) y las piezas EN EL MAR
// (`conteo.piezasMar`, sin el contenedor que llega hoy, 4.19.145); antes sumaba `totalPiezas` y no cuadraba con «Piezas en el mar».
// 4.19.156: «navegando» = los que siguen en el mar (`conteo.mar`, como «En el mar» de la Cadena: ETA ≤ 0 ya está en el puerto);
// antes contaba también el que llega hoy y los de ETA vencida («3 navegando · 1,500 pz» mientras la Cadena decía 2 barcos).
const navegandoDe = (c) => (Number.isFinite(c?.mar) ? c.mar : numero(c?.navegando));
// Pulido · «Hoy en Acteck» (🚢): salían los 3 más próximos sin decir cuántos más hay en camino, mientras 👤 y 🚩 ya dicen «y N más»;
// con 20 contenedores el panel parecía decir que sólo venían 3. `resto` sobre TODOS (`conteoDe`: la lista dibujada se recorta a 12).
export function hoyBarcosFilas(p, max = 3) {
  const lim = Number.isFinite(numero(max)) && numero(max) >= 0 ? Math.floor(numero(max)) : 3;
  const filas = barcosProximos(p && typeof p === 'object' ? p.barcos : [], lim);
  const c = conteoDe(p && typeof p === 'object' ? p : null), total = Math.max(numero(c.navegando), filas.length);
  // Pulido: «y N contenedores más» no decía si entre ésos había ETA vencida (la Cadena los cuenta: `conteo.vencidos`, por `alPuerto`);
  // con los 3 renglones a tiempo parecía que nada venía atrasado. `restoVencidos` = vencidos de todos menos los ya listados.
  const e = (x) => (x.alPuerto !== undefined && x.alPuerto !== null ? leeDias(x.alPuerto) : leeDias(x.llegaEnDias));
  const venc = filas.filter((x) => { const d = e(x); return d != null && d < 0; }).length;
  const resto = Math.max(0, total - filas.length);
  return { filas, resto, restoVencidos: Math.min(resto, Math.max(0, (Number.isFinite(numero(c.vencidos)) ? numero(c.vencidos) : 0) - venc)) };
}
export function subPuerto(p) {
  const c = conteoDe(p && typeof p === 'object' ? p : null), pz = Number.isFinite(p?.conteo?.piezasMar) ? p.conteo.piezasMar : numero(p?.totalPiezas);
  return `${plural(navegandoDe(c), 'contenedor', 'contenedores')} navegando · ${piezasTexto(pz)}`;
}

// 4.19.155: «Hoy en Acteck» listaba los 3 primeros de `puerto.barcos`, ordenados por avance del viaje (para dibujar); un
// contenedor sin fecha de salida (avance 0.5) que llega mañana quedaba detrás de uno al 90 % que llega en 10 días. Ahora los
// que llegan antes primero (ETA vencida arriba; sin fecha al final; empate por id).
// 4.19.159: los envíos sin entregar (≤ 20 días) se dibujaban todos y, de noche, cada camión lleva su propia luz; con decenas de envíos
// abiertos la escena se volvía pesada. Se dibujan los `n` que salieron más recientemente (empate: orden original); los conteos siguen
// con `camionesTodos`. Basura fuera.
export function enviosDibujados(envios, n = 10) {
  const t = (e) => { const x = Date.parse(e?.fecha); return Number.isFinite(x) ? x : -Infinity; };
  return (Array.isArray(envios) ? envios : []).filter((e) => e && typeof e === 'object')
    .map((e, i) => [e, i]).sort(([a, i], [b, j]) => (t(b) - t(a)) || i - j).slice(0, Math.max(0, n)).map(([e]) => e);
}

// 4.19.162: ordena por los días al PUERTO (`alPuerto`, como `rumboBarcos()` y `conteoPuerto()`, 4.19.161) y desempata por los días al
// CEDIS. Antes sólo por `llegaEnDias` (días al CEDIS): un contenedor con la ETA del puerto vencida y el arribo al CEDIS en 10 días
// (aduana) quedaba fuera de los 12 dibujados mientras la Cadena y la tarjeta lo contaban en el puerto (el muelle salía vacío).
export function barcosProximos(barcos, n = 3) {
  const f = (v) => (Number.isFinite(v) ? v : Infinity);
  const c = (b) => f(b?.llegaEnDias), d = (b) => (b?.alPuerto !== undefined && b?.alPuerto !== null ? f(b.alPuerto) : c(b));
  return (Array.isArray(barcos) ? barcos : []).filter((b) => b && typeof b === 'object')
    .map((b, i) => [b, i]).sort(([a, i], [b, j]) => (d(a) === d(b) ? 0 : d(a) - d(b)) || (c(a) === c(b) ? 0 : c(a) - c(b)) || (d(a) === Infinity ? i - j : 0) || String(a.id ?? '').localeCompare(String(b.id ?? '')) || i - j)
    .slice(0, Math.max(0, n)).map(([b]) => b);
}

// Pulido: «Hoy en Acteck» decía «llega en 10 d» (días al CEDIS) de un contenedor con la ETA del puerto vencida y arribo al CEDIS
// programado (aduana), que `barcosProximos()` pone arriba y la escena ya atraca; parecía el más lejano encabezando la lista. Ahora
// «en el puerto · al CEDIS en 10 d». Sin `alPuerto` o sin arribo, como antes (`llegaBarco(llegaEnDias)`).
export function hoyBarcoTexto(b) {
  const ap = b?.alPuerto, d = b?.llegaEnDias;
  if (b && b.arribo && Number.isFinite(ap) && ap <= 0 && Number.isFinite(d) && d >= 0) return `en el puerto · ${llegaBarco(d).replace(/^llega /, 'al CEDIS ')}`;
  return llegaBarco(d);
}

// 4.19.158: «Sin movimiento registrado hoy» de «Hoy en Acteck» sólo miraba camiones y barcos: con contenedores descargando en el
// CEDIS (y ni camiones ni barcos) decía que no había movimiento mientras el letrero del CEDIS y las misiones «Descargar …» sí.
// Cuenta también las tarimas y el conteo completo del puerto (las listas vienen recortadas para dibujar).
export function sinMovimientoHoy(m) {
  if (!m || typeof m !== 'object') return true;
  const hay = (x) => comoLista(x).some(Boolean), c = m.puerto?.conteo;
  if (hay(m.camiones) || hay(m.puerto?.barcos) || hay(m.puerto?.tarimas)) return false;
  return !(c && typeof c === 'object' && (numero(c.navegando) > 0 || numero(c.descargando) > 0));
}

// «Hoy en Acteck» (etapa 4, 3.90.46): misiones del día para la lista con «Ir». Junta las alertas de las burbujas (banco,
// puerto, CEDIS), las reuniones de hoy (en curso / próximas; las hechas quedan al final con ✓) y los contenedores que se
// están descargando. Cada misión trae `ir` (a dónde vuela la cámara) y `tarjeta` (qué tarjeta abre). Rojo, ámbar, luego por hora.
export function misionesDelDia(m, hoy = new Date(), max = 8) {
  max = cuantos(max, 8);
  hoy = fechaHoy(hoy);
  if (!m) return [];
  const out = [];
  for (const b of burbujasAtencion(m, hoy)) if (b.lugar !== 'oficina') out.push({ id: `alerta-${b.lugar}`, icono: b.icono, nivel: b.nivel, texto: b.texto, ir: b.tag, tarjeta: b.tag, orden: 0 });
  const ahora = hoy.getHours() * 60 + hoy.getMinutes();
  for (const r of comoLista(m.oficina?.agenda)) { // 4.7.71: agenda que no es lista ya no lanza error
    if (!r) continue; const ini = Number.isFinite(r.ini) ? r.ini : null; const hecha = r.estado === 'hecha', falta = ini == null ? NaN : ini - ahora;
    out.push({ id: idReunion(r), icono: '📅', nivel: r.estado === 'en curso' || (falta >= 0 && falta <= 15) ? 'ambar' : null, hecha,
      texto: `${unirTexto(r.hora, unirTexto(r.titulo) || 'Reunión') /* 4.7.36: título vacío/null ya no dice «null» */}${r.estado === 'en curso' ? ' · ahora' : !hecha && falta >= 0 && falta <= 15 ? ` · ${enMinutos(falta)}` : ''}`, ir: { tipo: 'oficina' }, tarjeta: { tipo: 'sala', titulo: 'Sala de juntas', sub: 'Reuniones de hoy' }, orden: ini ?? 24 * 60 });
  }
  // 4.19.11: contenedor de relleno del ERP/Sheets («N/A», «S/N», «-», «Sin contenedor») → «Descargar un contenedor» (antes
  // «Descargar N/A» y tarjeta «Contenedor N/A»); sin id cada tarima lleva su propio id (antes dos daban «tarima-sin-id»).
  let sinIdTarima = 0;
  for (const t of comoLista(m.puerto?.tarimas)) if (t) { const id = sinRelleno(t.id); out.push({ id: `tarima-${id || `sin-id-${sinIdTarima++}`}`, icono: '📦', nivel: null, texto: unirTexto(`Descargar ${id || 'un contenedor'}`, piezasSiHay(t.piezas)) /* 4.12.67: sin «· 0 pz» */, ir: { tipo: 'cedis' }, tarjeta: { tipo: 'barco', id: t.id, titulo: tituloContenedor(t.id) }, orden: 24 * 60 }); } // 4.7.35: sin id ya no dice «undefined»; tarimas que no son lista no truenan
  const peso = (x) => (x.hecha ? 3 : x.nivel === 'rojo' ? 0 : x.nivel === 'ambar' ? 1 : 2);
  return out.sort((a, c) => peso(a) - peso(c) || a.orden - c.orden).slice(0, max).map(({ orden, ...x }) => ({ hecha: false, ...x }));
}

// Vista pintada (4.28.49): a qué nivel de MapaPintado lleva el «Ir» de una misión o recurso pensado para la Ciudad 3D.
// Contenedores/barcos/puerto → Manzanillo (ahí está el patio con las pilas); oficina, CEDIS, banco, sala y base → la Base
// de Acteck; ciudades → México (Manzanillo/Guadalajara a su zona); lo demás → México.
export function zonaPintadaDe(ir, tarjeta) {
  const t = (x) => (x && typeof x === 'object' ? String(x.tipo || '') : '');
  const c = (x) => (x && typeof x === 'object' && x.ciudad ? norm(String(x.ciudad)) : '');
  const tipos = [t(tarjeta), t(ir)], ciudad = c(tarjeta) || c(ir);
  if (tipos.some((x) => x === 'barco' || x === 'puerto' || x === 'contenedor') || ciudad === 'MANZANILLO') return 'manzanillo';
  if (tipos.some((x) => ['oficina', 'cedis', 'base', 'banco', 'sala', 'torre', 'persona'].includes(x)) || ciudad === 'GUADALAJARA') return 'acteck';
  return 'mexico';
}

// 4.19.140: clientes finales de los últimos 2 meses por ciudad representativa de su estado (casitas, KPI y tramo «Clientes finales»).
// `mv_sellout_cliente_final_mes` trae un renglón por cliente y mes: antes cada renglón contaba 1 y el que compró los dos meses
// contaba doble; ahora cuenta una vez por ciudad (cuenta + `cliente_final`; sin `cliente_final`, cada renglón como antes).
// Sólo el mes y el anterior (en enero la consulta también trae enero del año pasado).
export function clientesFinalesPorCiudad(filas = [], op) {
  const { anio, mes, anioPrev, mesPrev } = op && typeof op === 'object' ? op : {};
  const por = new Map(); let i = 0;
  for (const r of comoLista(filas)) {
    i += 1; if (!r || typeof r !== 'object') continue;
    const a = Number(r.anio), ms = Number(r.mes);
    if (!((a === Number(anio) && ms === Number(mes)) || (a === Number(anioPrev) && ms === Number(mesPrev)))) continue;
    const est = norm(r.estado); if (!est || est === 'SIN ESTADO') continue; const ciudad = CIUDAD_POR_ESTADO[est]; if (!ciudad) continue;
    const o = por.get(ciudad) || { quien: new Set(), importe: 0, cuentas: new Set() }; por.set(ciudad, o);
    const cf = norm(r.cliente_final).replace(/\s+/g, ' ');
    o.quien.add(cf ? `${claveTexto(r.cuenta)}|${cf}` : `#${i}`); o.importe += numero(r.importe) || 0;
    const cu = unirTexto(r.cuenta); if (cu) o.cuentas.add(cu);
  }
  return new Map([...por].map(([c, o]) => [c, { n: o.quien.size, importe: o.importe, cuentas: [...o.cuentas] }]));
}

// Cuentas sin sucursal repartidas por estado (etapa 5, 3.90.56): con su sell out a clientes finales por estado
// (`mv_sellout_cliente_final_mes`: cuenta, anio, mes, estado, importe) → una tienda «Clientes en <ciudad>» por ciudad
// representativa del estado (`CIUDAD_POR_ESTADO`), sin la `sede` (ahí ya está su Matriz), top `max` por actividad.
export function repartoPorEstado(cuenta, filas = [], op) {
  let { anio, mes, anioPrev, mesPrev, sede = null, max = 6 } = op && typeof op === 'object' ? op : {}; // (4.3.19) opciones null → omisión
  const por = new Map(); const clave = claveTexto; const cta = clave(cuenta); if (!cta) return [];
  anio = Number(anio); mes = Number(mes); anioPrev = Number(anioPrev); mesPrev = Number(mesPrev); max = cuantos(max, 6);
  for (const r of comoLista(filas)) {
    if (clave(r?.cuenta) !== cta) continue; const est = norm(r.estado);
    const ciudad = CIUDAD_POR_ESTADO[est]; if (!ciudad || ciudad === sede) continue;
    const a = Number(r.anio), ms = Number(r.mes), imp = numero(r.importe); const o = por.get(ciudad) || { ciudad, importe: 0, previo: 0 };
    if (a === anio && ms === mes) o.importe += imp; else if (a === anioPrev && ms === mesPrev) o.previo += imp; else continue;
    por.set(ciudad, o);
  }
  return [...por.values()].filter((o) => o.importe > 0 || o.previo > 0).sort((a, c) => (c.importe + c.previo) - (a.importe + a.previo) || (a.ciudad < c.ciudad ? -1 : 1)).slice(0, max);
}

// Barcos por ETA real (etapa 5, 3.90.55): dónde va cada barco sin arribo al CEDIS. ETA vencida o de hoy → en el puerto:
// el más atrasado atraca y descarga (`muelle` 0), los demás esperan en fila (`muelle` 1, 2…); llega en ≤ 7 días → se
// acerca (`avance` = 1 − días/8); más lejos o sin ETA → mar abierto (`avance` ≤ .6, con el progreso de sus fechas).
// (4.3.10) ETA en texto («3») cuenta igual; vacía o basura («», «abc», NaN) = sin ETA (antes «» se tomaba como 0 y atracaba).
// 4.12.97: con `leeNum()` como `llegaBarco()` y la cadena: «3 días», «5 d», «(2)» cuentan (antes mar abierto aunque la tarjeta dijera «llega en 3 d»).
const etaDias = (v) => leeDias(v);
// 4.12.160: con `alPuerto` (días a la ETA del puerto, lo pone `construirModelo()`) cuenta aunque ya tenga arribo al CEDIS
// programado: un contenedor con la ETA del puerto vencida y el arribo al CEDIS en unos días (aduana, maniobras) atraca o
// espera en fila, y uno que llega al puerto en ≤ 7 días se acerca. Antes cualquier barco con arribo futuro salía en mar abierto.
const diasAlPuerto = (b) => (b && b.alPuerto !== undefined ? etaDias(b.alPuerto) : b?.arribo ? null : etaDias(b?.llegaEnDias));
export function rumboBarcos(barcos = []) {
  barcos = Array.isArray(barcos) ? barcos : [];
  const enPuerto = barcos.map((b, i) => ({ b, i, d: diasAlPuerto(b) })).filter(({ d }) => d != null && d <= 0).sort((a, c) => a.d - c.d || a.i - c.i);
  const fila = new Map(enPuerto.map(({ i }, k) => [i, k]));
  return barcos.map((b, i) => {
    if (fila.has(i)) { const k = fila.get(i); return { modo: k === 0 ? 'atracado' : 'esperando', muelle: k, avance: 1 }; }
    const d = diasAlPuerto(b);
    if (d != null && d > 0 && d <= 7) return { modo: 'llegando', muelle: null, avance: Math.round((1 - d / 8) * 1000) / 1000 };
    return { modo: 'navegando', muelle: null, avance: Math.min(.6, Math.max(0, Number(b?.progreso) || 0)) };
  });
}

// Cadena de punta a punta (etapa 5, 3.90.58, como Anno 1800 / Factorio): mar → puerto → CEDIS → camiones → tiendas →
// clientes finales, con el volumen de cada tramo y su tono; `atasco` = el primer tramo en rojo (o ámbar si no hay rojo).
// Sólo usa lo que ya trae el modelo (mismos umbrales que las tarjetas: CEDIS 90/120 días, envío > 5 días en ámbar).
// Pulido (4.19.135): los camiones que cuentan (KPI, cadena, cintas, patio): `camionesTodos` si el modelo lo trae (todas las facturas
// de 10 días + envíos), si no (modelo viejo o armado a mano) los dibujados `camiones`. Sólo objetos.
export function camionesEnRuta(m) { const t = m?.camionesTodos; return (Array.isArray(t) ? t : comoLista(m?.camiones)).filter((x) => x && typeof x === 'object'); }

export function cadenaSuministro(m, hoyIso = m?.hoyIso) {
  if (!m) return { tramos: [], atasco: null };
  const n = numero; const pz = piezasTexto; // 4.12.49: «1,500 pz» como globos, bitácora y puerto (antes «pzs»)
  // ETA en días legible (texto «-2» cuenta; vacía, null o basura = sin ETA, sigue en el mar).
  // 4.19.133: sobre TODOS los contenedores (`conteoDe`: `puerto.barcos` se recorta a 12 y `tarimas` a 8 para dibujar); antes con 20
  // en el mar la tira decía «12 barcos» y sus piezas no cuadraban con «Piezas en el mar» del puerto.
  const cp = conteoDe(m.puerto), marN = numero(cp.mar), tarde = numero(cp.muyTarde);
  // 4.12.31: el que llega hoy (ETA 0) ya no cuenta «con ETA vencida» ni pinta ámbar (como `llegaBarco()`: «llega hoy»).
  const vencidos = numero(cp.vencidos), hoyPuerto = numero(cp.hoyPuerto);
  // 4.19.163: «N con ETA vencida» ya no cuenta los que tienen arribo al CEDIS programado (aduana): la tarjeta del puerto («ETA vencida»)
  // y su burbuja (`tarde`) no los cuentan; ahora salen aparte, «N con arribo programado». Sin `programados` (modelo viejo), como antes.
  const programados = Math.min(vencidos, numero(cp.programados)), etaVencida = vencidos - programados;
  // 4.12.50: el puerto ya no dice «0 con ETA vencida» / «0 recién llegados»: sólo lo que hay; vacío, «Sin movimiento».
  const recien = numero(cp.descargando);
  const c = m.cedis || {}, d = diasCedis(c.dias);
  const cam = camionesEnRuta(m); // 4.19.135: todos, no sólo los 14 dibujados
  const lentos = cam.filter((x) => x.envio && hoyIso && x.fecha && dias(x.fecha, hoyIso) > 5).length;
  const distritos = comoLista(m.distritos).filter(Boolean);
  const tiendas = distritos.flatMap((x) => tiendasQueCuentan(x?.tiendas)); // como la suma de las tarjetas de ciudad
  const activas = tiendas.filter((t) => t.vendio).length, ratio = tiendas.length ? activas / tiendas.length : 1;
  // Pulido: los primeros 10 días del mes una tienda que sólo vendió el mes pasado cuenta como activa («vendió el mes pasado; este mes
  // aún no», su globo), así que las que faltan no vendieron ni este mes ni el anterior: el motivo lo dice (antes «sin venta este mes»
  // contaba de menos: con 2 sin venta este mes y 1 de ellas con venta el mes pasado decía «1 tienda»).
  const gracia = tiendas.some((t) => t.vendio && t.vendioMes === false);
  const cf = distritos.reduce((s, x) => ({ n: s.n + n(x.clientesFinales?.n), imp: s.imp + n(x?.clientesFinales?.importe) }), { n: 0, imp: 0 });
  // 4.12.66: mar, camiones, tiendas y clientes vacíos dicen «Sin …» (antes «0 barcos · 0 pz», «0 de 0 vendieron»), como el puerto.
  const tramos = [
    { clave: 'mar', titulo: 'En el mar', icono: '🚢', volumen: marN ? `${plural(marN, 'barco')} · ${pz(cp.piezasMar)}` : 'Sin barcos en el mar', estado: marN ? 'verde' : 'gris', motivo: null },
    { clave: 'puerto', titulo: 'Puerto', icono: '⚓', volumen: [etaVencida ? `${etaVencida.toLocaleString('es-MX')} con ETA vencida` : '', programados ? `${programados.toLocaleString('es-MX')} con arribo programado` : '', hoyPuerto ? `${plural(hoyPuerto, 'llega', 'llegan')} hoy` : '', recien ? plural(recien, 'recién llegado') : ''].filter(Boolean).join(' · ') || 'Sin movimiento', estado: tarde ? 'rojo' : vencidos ? 'ambar' : 'verde', motivo: tarde ? `${plural(tarde, 'barco')} con más de 3 días de atraso` : vencidos ? `${plural(vencidos, 'barco')} esperando muelle` : null }, // 4.12.36: cuenta los barcos (antes «Barcos» con uno solo)
    { clave: 'cedis', titulo: 'CEDIS', icono: '🏭', volumen: `${pz(c.piezas)} · ${diasTexto(d)}`, estado: tonoDias(d) || 'gris', motivo: motivoDias(d) },
    { clave: 'camion', titulo: 'Camiones', icono: '🚚', volumen: cam.length ? `${cam.length.toLocaleString('es-MX')} en ruta · ${pz(cam.reduce((s, x) => s + n(x.piezas), 0))}` : 'Sin camiones en ruta', estado: lentos ? 'ambar' : cam.length ? 'verde' : 'gris', motivo: lentos ? `${plural(lentos, 'envío')} con más de 5 días en camino` : null },
    { clave: 'tienda', titulo: 'Tiendas', icono: '🏬', volumen: tiendas.length ? `${activas.toLocaleString('es-MX')} de ${tiendas.length.toLocaleString('es-MX')} vendieron` : 'Sin tiendas', estado: tonoActivas(activas, tiendas.length) || 'gris', motivo: tiendas.length && ratio < 0.7 ? `${plural(tiendas.length - activas, 'tienda')} sin venta este mes${gracia ? ' ni el anterior' : ''}` : null },
    { clave: 'cliente', titulo: 'Clientes finales', icono: '🏠', volumen: cf.n ? `${plural(cf.n, 'cliente')} · ${pesosCorto(cf.imp)}` : 'Sin clientes finales', estado: cf.n ? 'verde' : 'gris', motivo: null },
  ];
  return { tramos, atasco: tramos.find((t) => t.estado === 'rojo') || tramos.find((t) => t.estado === 'ambar') || null };
}
// Cintas de la cadena en la escena (3.90.59): mar → puerto → CEDIS y CEDIS → las `max` ciudades con más camiones o tiendas.
// `peso` 1–4 (grosor) por volumen relativo; tono del tramo (ciudad: tiendas sin venta como en la tira, ámbar si le va un envío lento).
export function cintasCadena(m, max = 8) {
  max = cuantos(max, 8);
  const cad = cadenaSuministro(m); if (!cad.tramos.length) return [];
  const est = Object.fromEntries(cad.tramos.map((t) => [t.clave, t.estado]));
  const peso = (v, tope) => (tope > 0 ? 1 + Math.round(3 * Math.min(1, v / tope)) : 1);
  // 4.7.70: barcos, tarimas, camiones, distritos y tiendas que no son lista ya no lanzan error; el camión empata su ciudad con
  // norm() (« leon » = «LEON», como el pin) y un camión o distrito sin ciudad no hace cinta (antes «cedis → undefined»).
  const cp = conteoDe(m.puerto), barcos = numero(cp.navegando); // 4.19.133: todos, no sólo los 12 dibujados
  // Pulido: la cinta mar → puerto pesaba con todos los contenedores, también los que ya están en el puerto (ETA vencida o de hoy),
  // mientras el tramo «En el mar» de la Cadena, la tarjeta y el KPI cuentan sólo los que siguen navegando (`navegandoDe`, 4.19.156).
  const out = [{ de: 'mar', a: 'puerto', tono: est.puerto === 'rojo' ? 'rojo' : est.mar, peso: peso(navegandoDe(cp), 8) }, { de: 'puerto', a: 'cedis', tono: est.puerto, peso: peso(barcos + numero(cp.descargando), 8) }];
  const cam = new Map(); for (const c of camionesEnRuta(m)) { const k = norm(c?.ciudad); if (!k) continue; const o = cam.get(k) || { n: 0, lento: false }; o.n += 1; if (c.envio && m.hoyIso && c.fecha && dias(c.fecha, m.hoyIso) > 5) o.lento = true; cam.set(k, o); }
  // Pulido: la cinta de cada ciudad cuenta las tiendas como su tarjeta (`tiendasQueCuentan`); una ciudad sólo con reparto «Clientes en …»
  // salía verde/gris (ratio 1, 0 tiendas) aunque su tarjeta dijera «0 de 3 tiendas activas».
  const ciudades = comoLista(m.distritos).filter((d) => d && norm(d.ciudad)).map((d) => { const ts = tiendasQueCuentan(d.tiendas); const r = ts.length ? ts.filter((t) => t.vendio).length / ts.length : 1; const c = cam.get(norm(d.ciudad)) || { n: 0, lento: false };
    return { ciudad: d.ciudad, n: c.n, tiendas: ts.length, tono: tonoActivas(r * ts.length, ts.length) === 'rojo' ? 'rojo' : c.lento || tonoActivas(r * ts.length, ts.length) === 'ambar' ? 'ambar' : c.n || ts.length ? 'verde' : 'gris' }; })
    .filter((x) => x.n || x.tiendas).sort((a, b) => b.n - a.n || b.tiendas - a.tiendas).slice(0, max);
  const tope = Math.max(1, ...ciudades.map((x) => x.n));
  for (const x of ciudades) out.push({ de: 'cedis', a: x.ciudad, tono: x.tono, peso: peso(x.n, tope) });
  return out;
}

// Rutas de vendedores (etapa 5, 3.90.53): el circuito del vendedor por las sedes de sus clientes principales — ciudades
// únicas con carretera (`tieneRuta`), máximo `max`, en el orden de `destinos` (de más a menos facturación). tramoActual()
// reparte un ciclo (0–1) en tramos iguales: CEDIS → 1.ª sede → … → última sede → CEDIS (n paradas = n + 1 tramos).
export function circuitoVendedor(destinos = [], tieneRuta = () => true, max = 3) {
  // (4.3.11) Acepta algo que no es lista, `tieneRuta` que no es función (todas tienen ruta) y max 0/decimal/NaN (usa 3).
  const out = []; const vistas = new Set(); const ruta = typeof tieneRuta === 'function' ? tieneRuta : () => true;
  const tope = Number.isFinite(Number(max)) && Number(max) >= 1 ? Math.floor(Number(max)) : 3;
  for (const d of Array.isArray(destinos) ? destinos : []) { if (!d?.ciudad || vistas.has(d.ciudad) || !ruta(d.ciudad)) continue; vistas.add(d.ciudad); out.push(d); if (out.length >= tope) break; }
  return out;
}
export function tramoActual(ciclo, paradas) {
  const n = Math.max(1, Number.isFinite(Number(paradas)) ? Math.floor(Number(paradas)) : 1) + 1; const k = Number(ciclo), c = Number.isFinite(k) ? ((k % 1) + 1) % 1 : 0; const i = Math.min(n - 1, Math.floor(c * n));
  return { i, q: c * n - i, tramos: n };
}

// Pensamientos (etapa 4, paso 1, 3.90.52), como RollerCoaster Tycoon: frases cortas en primera persona sobre tiendas con
// reglas del modelo (no por tamaño: se mira la tendencia). Una por ciudad como máximo y `max` en total; primero lo que pide
// atención (rojo), luego lo bueno. Reglas: cuenta con cartera vencida → «Tengo pagos vencidos»; la tienda vendió el mes
// anterior y éste no → «Este mes no he vendido nada»; cae > 30 % → «Vendo N % menos que el mes pasado»; sube > 30 % →
// «¡Voy N % arriba del ritmo del mes pasado!»; cuenta al ritmo de su cuota (`m.cuotas`) → «Voy a buen ritmo con mi cuota (N %)» o, ya cumplida, «¡Ya llegué a mi cuota!».
export function pensamientos(m, max = 5) {
  max = cuantos(max, 5);
  if (!m) return [];
  // 4.3.3: salta cartera/distritos/tiendas nulos y un hoyIso inválido usa hoy (antes lanzaba error o ritmo NaN).
  // 4.7.71: cartera/distritos/tiendas que no son lista ya no lanzan error; la cuenta vencida empata con espacios (« pcel » = «pcel»)
  // 4.12.24: el tono sale del semáforo de cartera de Inicio (`tonoCartera()`): vencido ≤ 15 % del saldo de la cuenta es ámbar
  // (va tras «no he vendido nada»); más, o sin saldo legible, rojo. Antes cualquier peso vencido decía rojo, distinto de la tienda.
  // 4.19.128: la cuenta se empata sin mayúsculas y dos renglones de la misma cuenta suman, como la capa «Cartera» y la tarjeta
  // de la tienda (antes «PCEL» en la tienda no encontraba la cartera «pcel»: la capa la pintaba y la tienda no lo pensaba).
  const ck = (c) => unirTexto(c).toLowerCase(), sumas = new Map(), venc = new Map();
  for (const c of comoLista(m.kpis?.cartera)) {
    const k = c && ck(c.cuenta); if (!k) continue; const o = sumas.get(k) || { v: 0, s: 0 }; o.v += numero(c.vencido); o.s += Math.max(0, numero(c.saldo)); sumas.set(k, o);
  }
  for (const [k, { v, s }] of sumas) if (v > 0) venc.set(k, tonoCartera(v, s > 0 ? (v / s) * 100 : null));
  const q = m.cuotas instanceof Map ? m.cuotas : new Map(); const h = fechaHoy(m.hoyIso);
  const ritmo = h.getDate() / new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate();
  // 4.19.146: la cartera de una cuenta se pega a UNA tienda (la de la bandera, `t.cartera`); las demás tiendas de esa cuenta no la
  // muestran en su tarjeta (sale verde) y aun así pensaban «Tengo pagos vencidos». Si alguna tienda de la cuenta lleva la cartera,
  // sólo ésa lo piensa; sin `cartera` en ninguna (modelo viejo o armado a mano), todas como antes.
  const conBandera = new Set();
  for (const d of comoLista(m.distritos)) for (const t of comoLista(d?.tiendas)) if (t && !t.reparto && t.cartera && typeof t.cartera === 'object') { const k = ck(t.cuenta); if (k) conBandera.add(k); }
  const out = [];
  for (const d of comoLista(m.distritos)) {
    if (!d) continue; let mejor = null;
    for (const t of comoLista(d.tiendas)) {
      if (!t || t.reparto) continue; // «Clientes en …» (3.90.56) no es una tienda que piense
      // 4.12.14: el mes en curso va a medias, así que se compara contra el mes pasado al mismo ritmo (previo × día/días del
      // mes); antes a principio de mes casi todas decían «Vendo 90 % menos» y el día 1 todas «no he vendido nada».
      // 4.19.125: los primeros 5 días el ritmo es muy chico (día 2 = 6 % del mes pasado) y una sola factura decía «¡Voy 2,225 %
      // arriba…!» o una semana floja «Voy 90 % abajo»; como `vendio` (10 días) se espera a que el mes tenga con qué comparar.
      const act = numero(t.importe), prev = numero(t.previo), esperado = prev * ritmo, cambio = esperado > 0 && h.getDate() > 5 ? Math.round((act / esperado - 1) * 100) : null, cta = ck(t.cuenta), cu = q.get(claveCuota(q, t.cuenta)); // 4.19.144: sin mayúsculas, como la cartera
      const quien = { ciudad: d.ciudad, cuenta: t.cuenta, sucursal: t.sucursal, nombre: nombreTienda(t) };
      let p = null; const vc = cta && (!conBandera.has(cta) || (t.cartera && typeof t.cartera === 'object')) ? venc.get(cta) : null;
      if (vc === 'rojo') p = { tono: 'rojo', peso: 0, texto: 'Tengo pagos vencidos' };
      else if (prev > 0 && act <= 0) p = h.getDate() > 10 ? { tono: 'rojo', peso: 1, texto: 'Este mes no he vendido nada' } : null; // como `vendio` de la tienda: los primeros 10 días aún no cuenta
      else if (vc === 'ambar') p = { tono: 'ambar', peso: 1.5, texto: 'Tengo algo de cartera vencida' };
      else if (cambio != null && cambio < -30) p = { tono: 'ambar', peso: 2, texto: `Voy ${porcentaje(-cambio)} abajo del ritmo del mes pasado` };
      else if (cambio != null && cambio > 30) p = { tono: 'verde', peso: 3, texto: `¡Voy ${porcentaje(cambio)} arriba del ritmo del mes pasado!` };
      // 4.12.64: al ritmo de la cuota no es «arriba de mi cuota» (a medio mes con 60 % decía eso): ≥ 100 % «¡Ya llegué a mi
      // cuota!», si no «Voy a buen ritmo con mi cuota (60 %)».
      else if (numero(cu?.cuota) > 0 && numero(cu.venta) / numero(cu.cuota) >= ritmo) { const av = numero(cu.venta) / numero(cu.cuota); p = { tono: 'verde', peso: 4, texto: av >= 1 ? '¡Ya llegué a mi cuota!' : `Voy a buen ritmo con mi cuota (${porcentaje(Math.floor(av * 100))})` }; }
      if (p && (!mejor || p.peso < mejor.peso)) mejor = { ...quien, ...p };
    }
    if (mejor) out.push(mejor);
  }
  return out.sort((a, c) => a.peso - c.peso).slice(0, max).map(({ peso, ...x }) => x);
}

// Bitácora en vivo (etapa 4, paso 1, 3.90.50): eventos recientes con lo que ya trae el modelo — facturas que salieron
// (camiones), envíos surtidos del Tracking, contenedores que llegaron al CEDIS y reuniones de hoy que ya empezaron. Lo más
// nuevo primero; cada uno con `cuando` (hoy / ayer / hace N d, o la hora) e `ir` para volar al lugar.
// 4.7.80: camiones, barcos/tarimas, pagos y agenda que no son lista (objeto, número, texto) se saltan con comoLista() (antes lanzaba error).
export function bitacoraEventos(m, hoy = new Date(), max = 12) {
  max = cuantos(max, 12);
  hoy = fechaHoy(hoy);
  if (!m) return [];
  // 4.3.33: montos con `pesosCorto()` (999 600 ya no sale «$1000 K» sino «$1.0 M»; negativos «-$5 K» en vez de «$-5000»).
  const pesos = pesosCorto;
  // 4.3.30: «hoy» del modelo y fechas de camiones/arribos con `fechaIso()` (« 2026-10-03» o un Date ya cuentan; ilegible se salta, antes «hace NaN d»).
  const hoyIso = fechaIso(m.hoyIso) || isoLocal(hoy);
  const diasAtras = (f) => dias(f, hoyIso);
  const cuando = (f) => haceDias(diasAtras(f)) || 'hoy';
  const out = [];
  // 4.7.61: sin folio/id, cada renglón lleva su propio id (antes dos facturas, envíos o contenedores sin folio daban el mismo
  // «factura-null» y el filtro de repetidos dejaba sólo uno en la bitácora); con folio, el mismo folio sigue saliendo una vez.
  let sinId = 0;
  // 4.19.10: folio, cliente o contenedor de relleno del ERP/Sheets («N/A», «-», «S/N», «Sin cliente») no sale en el texto y
  // tampoco sirve de id (antes dos «N/A» del mismo día daban el mismo id).
  const idDe = (pre, v, f) => { const k = sinRelleno(v); return k ? `${pre}-${k}` : `${pre}-sin-id-${f}-${sinId++}`; };
  // 4.19.136: todas las facturas/envíos (`camionesEnRuta`), no sólo los 14 dibujados (los de más monto): una factura chica de hoy
  // se quedaba fuera de la bitácora mientras salían las grandes de hace días.
  for (const c of camionesEnRuta(m)) {
    const f = fechaIso(c?.fecha); if (!f || f > hoyIso) continue;
    out.push(c.envio
      ? { id: idDe('envio', c.folio, f), icono: '🚚', texto: unirTexto(`Salió ${sinRelleno(c.folio) || 'un envío'}${sinRelleno(c.cliente) ? ` a ${sinRelleno(c.cliente)}` : ''}`, sinRelleno(c.paqueteria)), clave: `${f} 00:01`, cuando: cuando(f), ir: { tipo: 'ciudad', ciudad: c.ciudad } }
      : { id: idDe('factura', c.folio, f), icono: '🧾', texto: unirTexto(sinRelleno(c.folio) ? `Factura ${sinRelleno(c.folio)}` : 'Factura', sinRelleno(c.cliente), pesos(c.monto)), clave: `${f} 00:01`, cuando: cuando(f), grande: numero(c.monto) >= 500000, ir: { tipo: 'ciudad', ciudad: c.ciudad } });
  }
  for (const b of [...comoLista(m.puerto?.tarimas), ...comoLista(m.puerto?.barcos)]) {
    const f = fechaIso(b?.arribo); if (!f || f > hoyIso) continue;
    const bid = sinRelleno(b.id); // 4.19.10: contenedor «N/A» / «S/N» / «-» → «Llegó un contenedor» (antes «Llegó N/A al CEDIS»)
    out.push({ id: idDe('arribo', b.id, f), icono: '📦', texto: unirTexto(`Llegó ${bid || 'un contenedor'} al CEDIS`, piezasSiHay(b.piezas)), clave: `${f} 00:00`, cuando: cuando(f), ir: { tipo: 'cedis' }, tarjeta: { tipo: 'barco', id: b.id, titulo: tituloContenedor(b.id) } });
  }
  // 4.7.31: textos con `unirTexto()`: cliente, folio, contenedor, concepto, estado o título vacíos/nulos ya no dicen «null».
  // Paso 2 (3.90.51): pagos registrados (Pagos V3, `pagado_at` de los últimos días) y la última sincronización del puente.
  // 4.3.33: con `instante()`: 'AAAA-MM-DD' sola es ese día local (antes UTC: el pago salía «ayer»), espacios y Date cuentan.
  const fechaHora = (ts) => { const t = instante(ts); if (!t) return null; const p2 = (n) => String(n).padStart(2, '0'); return { f: `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`, h: `${p2(t.getHours())}:${p2(t.getMinutes())}` }; };
  for (const p of comoLista(m.pagosHechos)) {
    const fh = p?.pagado_at ? fechaHora(p.pagado_at) : null; if (!fh || fh.f > hoyIso) continue;
    out.push({ id: `pago-${p.id ?? `${p.pagado_at}-${p.cliente}`}`, icono: '💸', texto: unirTexto('Pago registrado', p.cliente, p.concepto, pesos(p.monto)), clave: `${fh.f} ${fh.h}`, cuando: fh.f === hoyIso ? fh.h : cuando(fh.f), grande: numero(p.monto) >= 500000, ir: { tipo: 'banco' }, tarjeta: { tipo: 'banco' } });
  }
  const sy = m.ultimaSync?.created_at ? fechaHora(m.ultimaSync.created_at) : null;
  if (sy && sy.f <= hoyIso) out.push({ id: 'sync', ...textoSync(m.ultimaSync.status, m.ultimaSync.fuente), clave: `${sy.f} ${sy.h}`, cuando: sy.f === hoyIso ? sy.h : cuando(sy.f), ir: null });
  const ahora = hoy.getHours() * 60 + hoy.getMinutes();
  for (const r of comoLista(m.oficina?.agenda)) if (r && Number.isFinite(r.ini) && r.ini <= ahora) out.push({ id: idReunion(r), icono: '📅', texto: `${r.estado === 'en curso' ? 'Empezó' : 'Fue'} ${unirTexto(r.titulo) || 'una reunión'}`, clave: `${hoyIso} ${r.hora}`, cuando: r.hora, ir: { tipo: 'oficina' }, tarjeta: { tipo: 'sala', titulo: 'Sala de juntas', sub: 'Reuniones de hoy' } });
  const vistos = new Set();
  return out.sort((a, c) => (a.clave < c.clave ? 1 : a.clave > c.clave ? -1 : 0)).filter((x) => !vistos.has(x.id) && vistos.add(x.id)).slice(0, max).map(({ clave, ...x }) => ({ grande: false, tarjeta: null, ir: null, ...x }));
}

// Celebraciones (etapa 6, 3.90.62): `cuota` = { pct } si el total de las cuentas con cuota (`m.cuotas`) ya cruzó el 100 % del mes
// (fuegos artificiales sobre la base); `tiendas` = las que vendieron este mes sin haber vendido el mes anterior (≈ 30 días o más
// sin venta y volvieron; confeti), sin las de reparto, de mayor a menor venta, máximo `max`.
export function celebraciones(m, max = 5) {
  max = cuantos(max, 5);
  const q = m?.cuotas instanceof Map ? [...m.cuotas.values()].filter(Boolean) : [];
  // 4.7.16: montos en texto («$5,000») con `numero()` (antes 0: no celebraba la cuota ni ordenaba tiendas).
  const venta = q.reduce((s, x) => s + numero(x.venta), 0), cuo = q.reduce((s, x) => s + numero(x.cuota), 0);
  // 4.7.69: distritos o tiendas que no son lista ya no lanzan error.
  const tiendas = comoLista(m?.distritos).filter(Boolean).flatMap((d) => comoLista(d.tiendas).filter((t) => t && !t.reparto && t.vendioMes && !(numero(t.previo) > 0)).map((t) => ({ ciudad: d.ciudad, cuenta: t.cuenta, sucursal: t.sucursal, importe: numero(t.importe) })))
    .sort((a, b) => b.importe - a.importe).slice(0, max);
  return { cuota: cuo > 0 && venta >= cuo ? { pct: Math.round(venta / cuo * 100) } : null, tiendas };
}

// Cuota vs ritmo de un grupo de cuentas (3.90.60; la usan la capa «Cuota» y las tarjetas de ciudad y tienda): venta ÷ cuota
// del mes de las cuentas con cuota (sumadas, el % se saca al final) contra el ritmo esperado al día de hoy. null = ninguna tiene cuota.
// Clave de la cuenta en `m.cuotas` (4.19.144): tal cual, recortada o, si no, sin mayúsculas (la clave que ya tenga el Map, así
// «PCEL» y «pcel» cuentan una vez). Sin ninguna → la cuenta recortada (no tiene cuota).
export function claveCuota(q, c) {
  if (!(q instanceof Map)) q = new Map();
  if (q.has(c)) return c; const t = claveTexto(c); if (!t || q.has(t)) return t; // objeto/NaN → '' (sin cuota)
  const lo = t.toLowerCase(); for (const k of q.keys()) if (typeof k === 'string' && k.trim().toLowerCase() === lo) return k;
  return t;
}
export function cuotaRitmo(m, cuentas = []) {
  // 3.90.85: fecha inválida → hoy y venta faltante → 0 (antes salía «NaN %» y el tono rojo).
  // 4.3.24: cuota en texto se suma como número (antes «1000» se concatenaba y el % salía disparatado); hoyIso con `fechaHoy()`.
  const q = m?.cuotas instanceof Map ? m.cuotas : new Map(); const h = fechaHoy(m?.hoyIso);
  // 4.12.22: el tono se saca del avance sin redondear (antes 99.6 % del ritmo redondeaba a 100 % y salía verde; 79.6 % salía ámbar).
  const ritmo = h.getDate() / new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate();
  // 4.7.16: cuota y venta en texto con «$», comas o espacios («$1,000») se leen con `numero()` (antes la cuota «$1,000» no contaba).
  const cuotaDe = (c) => { const v = numero(q.get(c)?.cuota); return v > 0 ? v : 0; };
  // 4.7.69: la cuenta se empata aunque traiga espacios o venga como número (« ct », 10 = «10»; las claves de `cuotasPorCuenta()`
  // van recortadas) y no se cuenta doble si llega en dos formas.
  // 4.19.144: y sin mayúsculas (`claveCuota`): «PCEL» en la tienda encuentra la cuota «pcel», como la cartera (4.19.128).
  const clave = (c) => claveCuota(q, c);
  const cs = [...new Set(comoLista(cuentas).map(clave))].filter((c) => cuotaDe(c) > 0); if (!cs.length) return null;
  const venta = cs.reduce((s, c) => s + numero(q.get(c).venta), 0), cuo = cs.reduce((s, c) => s + cuotaDe(c), 0), pct = Math.round(venta / cuo * 100), r = venta / cuo / ritmo;
  return { tono: r >= 1 ? 'verde' : r >= 0.8 ? 'ambar' : 'rojo', pct, ritmo: Math.round(ritmo * 100), n: cs.length, venta, cuota: cuo };
}

// Venta facturada del mes de todos los clientes (Etapa 11 · paso 4a, tarjeta de Sell In en la oficina): suma `fact_neta` de las
// filas de `v_analisis_cliente_mes` del mes (las mismas de la capa «Cuota»). Sin filas válidas → null (la tarjeta no la muestra).
export function ventaDelMes(filas = []) {
  const vs = comoLista(filas).filter((r) => r && r.fact_neta != null && r.fact_neta !== '').map((r) => numero(r.fact_neta));
  return vs.length ? vs.reduce((s, v) => s + v, 0) : null;
}

// Estado de Resultados (Etapa 11 · paso 4b, tarjeta de Dirección General en la oficina): filas de la hoja `conso` de
// `libro_financiero` (anio, mes, clave, columna, valor; columnas real_mes/ppto_mes/real_acum/ppto_acum), las mismas que lee
// la sección. Toma el último libro con ventas del mes y saca ventas del mes y del año contra presupuesto, utilidad neta
// acumulada con su margen y el margen bruto del mes. Sin libro → null (la tarjeta sólo explica la sección).
const MESES_LIBRO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function resultadosDelLibro(filas = []) {
  const v = new Map();
  for (const r of comoLista(filas)) {
    if (!r || (r.hoja && r.hoja !== 'conso') || r.valor == null || r.valor === '') continue;
    const anio = Number(r.anio), mes = Number(r.mes), x = numero(r.valor);
    if (!Number.isInteger(anio) || !(mes >= 1 && mes <= 12) || !Number.isFinite(x)) continue;
    v.set(`${anio}|${mes}|${r.clave}|${r.columna || 'valor'}`, x);
  }
  const g = (a, m, clave, col) => (v.has(`${a}|${m}|${clave}|${col}`) ? v.get(`${a}|${m}|${clave}|${col}`) : null);
  let ult = null;
  for (const k of v.keys()) {
    const [a, m, clave, col] = k.split('|');
    if (clave !== 'ventas' || col !== 'real_mes') continue;
    const p = Number(a) * 100 + Number(m);
    if (!ult || p > ult.p) ult = { p, anio: Number(a), mes: Number(m) };
  }
  if (!ult) return null;
  const { anio, mes } = ult;
  const div = (x, y) => (x == null || y == null || y === 0 ? null : x / y);
  const ventasMes = g(anio, mes, 'ventas', 'real_mes'), ventasAcum = g(anio, mes, 'ventas', 'real_acum');
  const utilidadNetaAcum = g(anio, mes, 'utilidad_neta', 'real_acum'), brutaMes = g(anio, mes, 'utilidad_bruta', 'real_mes');
  return {
    anio, mes, mesNombre: MESES_LIBRO[mes - 1],
    ventasMes, alcanceMes: div(ventasMes, g(anio, mes, 'ventas', 'ppto_mes')),
    ventasAcum, alcanceAcum: div(ventasAcum, g(anio, mes, 'ventas', 'ppto_acum')),
    utilidadNetaAcum, margenNetoAcum: div(utilidadNetaAcum, ventasAcum),
    margenBrutoMes: div(brutaMes, ventasMes),
  };
}

// Estrategia de Precios (Etapa 11 · paso 4c, tarjeta del área en la oficina): filas de `v_precios_cambios_mes` (sku, lista,
// anio, mes, delta_pct, tipo 'subio'/'bajo'/'nuevo'/'sin_cambio'; último precio de cada SKU y lista) y de `promos_temporada`
// del mes (sku), las mismas que lee la sección. Cuenta los cambios del mes de `hoy` como la sección (cada SKU × lista que
// subió o bajó), los SKUs distintos que cambiaron, el % promedio de cada lado y los SKUs con promo. Sin filas → null.
export function preciosDelMes(cambios = [], promos = [], hoy = new Date()) {
  const cs = comoLista(cambios).filter(Boolean), ps = comoLista(promos).filter(Boolean);
  if (!cs.length && !ps.length) return null; // sin permiso o sin datos: la tarjeta sólo explica la sección
  const anio = hoy.getFullYear(), mes = hoy.getMonth() + 1;
  const sube = { n: 0, suma: 0, conPct: 0 }, baja = { n: 0, suma: 0, conPct: 0 }, skus = new Set();
  for (const c of cs) {
    if (Number(c.anio) !== anio || Number(c.mes) !== mes || (c.tipo !== 'subio' && c.tipo !== 'bajo')) continue;
    const lado = c.tipo === 'subio' ? sube : baja;
    lado.n += 1; skus.add(String(c.sku || '').trim());
    const d = c.delta_pct == null || c.delta_pct === '' ? NaN : numero(c.delta_pct);
    if (Number.isFinite(d)) { lado.suma += d; lado.conPct += 1; }
  }
  const prom = (l) => (l.conPct ? l.suma / l.conPct : null);
  const conPromo = new Set(ps.map((p) => String(p.sku || '').trim()).filter(Boolean)).size;
  return { anio, mes, mesNombre: MESES_LIBRO[mes - 1], skusCambio: skus.size, subieron: sube.n, bajaron: baja.n, subePct: prom(sube), bajaPct: prom(baja), conPromo };
}

// Acteck PCs (Etapa 11 · paso 4d, tarjeta del área en la oficina): filas de `pcs_ordenes` y `pcs_orden_lineas`, las mismas
// de la sección, con sus propias cuentas (`pedidos`/`resumen` de comercial/pcs/calculo.js): equipos y pedidos del proyecto,
// pedidos abiertos con equipos en producción, entregas tarde y cobranza (por cobrar y vencida). Sin pedidos → null.
export function pcsDelProyecto(ordenes = [], lineas = [], hoyISO = '') {
  const os = comoLista(ordenes).filter((o) => o && o.id != null);
  if (!os.length) return null;
  const peds = pedidosPcs({ ordenes: os, lineas: comoLista(lineas).filter(Boolean), costos: [] }, hoyISO);
  const r = resumenPcs(peds, hoyISO);
  const abiertos = peds.filter((p) => ['recibida', 'produccion', 'enviada'].includes(p.etapa));
  return {
    pedidos: r.pedidos, equipos: r.equipos, abiertos: abiertos.length, enProduccion: r.enProduccion,
    tarde: peds.filter((p) => p.entregaTarde).length, porCobrar: r.porCobrar, vencido: r.vencido,
  };
}

// Cuota por cuenta (capa «Cuota», 3.90.49): filas de `v_cuota_erp_mes` del mes (cliente_erp, cuenta_sellout, cuota_venta) y
// de `mv_analisis_cliente_mes` del mes (cliente = código ERP, fact_neta), las mismas de Análisis → Map(cuenta → { venta, cuota }).
// La venta se suma sólo de los clientes ERP con cuota (su cuenta sale de la fila de cuota); el % se saca al agregar, nunca se suma.
export function cuotasPorCuenta(cuotas = [], ventas = []) {
  // 4.7.85: como Análisis (`mapaCuotas` + `conCuota`): la cuota se junta por cliente ERP (renglón sin cliente no cuenta) y
  // sólo los clientes con cuota > 0 suman su venta; antes la venta de un cliente con cuota 0 inflaba el % de su cuenta.
  const porCliente = new Map(); const out = new Map();
  for (const r of comoLista(cuotas)) {
    // 4.19.24: cuenta o cliente ERP de relleno del ERP/Sheets («N/A», «-», «0», «S/N», «Sin cliente») no cuenta: antes los renglones
    // «N/A» de varias cuentas se juntaban en un solo cliente falso (su cuota caía en la última cuenta leída) y la venta «N/A» le sumaba.
    const cu = sinRelleno(claveTexto(r?.cuenta_sellout)); if (!cu) continue; // 4.3.24: « ct » = «ct» (antes otra cuenta o sin color)
    const k = sinRelleno(claveTexto(r.cliente_erp)); if (!k) continue;
    const o = porCliente.get(k) || { cuenta: cu, cuota: 0 }; o.cuenta = cu; o.cuota += numero(r.cuota_venta); porCliente.set(k, o); // 4.7.16: «$1,000» ya suma
  }
  const cuentaDe = new Map();
  for (const [k, { cuenta, cuota }] of porCliente) {
    const o = out.get(cuenta) || { venta: 0, cuota: 0 }; out.set(cuenta, o);
    if (cuota > 0) { o.cuota += cuota; cuentaDe.set(k, cuenta); }
  }
  for (const v of comoLista(ventas)) { const c = cuentaDe.get(sinRelleno(claveTexto(v?.cliente))); if (c) out.get(c).venta += numero(v.fact_neta); }
  return out;
}

// Capas de información (etapa 4, paso 1, 3.90.47): color por ciudad para una capa, sin escalar por tamaño (se pinta la
// tendencia o el estado, no quién es más grande). 'ventas' = sell out del mes vs mes anterior (mismas filas que las tiendas:
// `importe` / `previo`); 'cartera' = cuentas con cartera vencida entre las tiendas de la ciudad (`kpis.cartera`). Devuelve
// { capa, titulo, leyenda: [{ tono, texto }], porCiudad: Map(ciudad → { tono, valor, texto }) }. Capa desconocida → null.
export const CAPA_TONOS = { verde: 0x34c759, ambar: 0xff9f0a, rojo: 0xff3b30, gris: 0x8e8e93 };
export function capaCiudades(m, capa) {
  if (!m || !['ventas', 'cartera', 'cuota'].includes(capa)) return null;
  const pesos = pesosCorto; // 4.7.8: antes 999 600 salía «$1000 K» y los negativos «$-5000»
  const porCiudad = new Map();
  // Distritos y tiendas nulos se saltan (4.3.6): antes un renglón null tumbaba la capa y el disco de cada ciudad.
  const distritos = (m.distritos || []).filter((d) => d?.ciudad).map((d) => ({ ...d, tiendas: (d.tiendas || []).filter(Boolean) }));
  if (capa === 'ventas') {
    for (const d of distritos) {
      const act = d.tiendas.reduce((s, t) => s + numero(t.importe), 0), prev = d.tiendas.reduce((s, t) => s + numero(t.previo), 0); // 4.7.17: «$5,000» en texto cuenta
      const crudo = prev > 0 ? (act / prev - 1) * 100 : null, pct = crudo == null ? null : Math.round(crudo) + 0; // 4.12.38: tono con el % sin redondear (−0.4 % ya no verde, −20.4 % ya no ámbar)
      const tono = crudo == null ? (act > 0 ? 'verde' : 'gris') : crudo >= 0 ? 'verde' : crudo >= -20 ? 'ambar' : 'rojo';
      porCiudad.set(d.ciudad, { tono, valor: pct, texto: `${pesos(act)}${pct == null ? '' : ` · ${porcentaje(pct, { signo: true })} vs mes anterior`}` });
    }
    return { capa, titulo: 'Sell out vs mes anterior', leyenda: [{ tono: 'verde', texto: 'Igual o arriba' }, { tono: 'ambar', texto: 'Hasta −20 %' }, { tono: 'rojo', texto: 'Más de −20 %' }, { tono: 'gris', texto: 'Sin venta' }], porCiudad };
  }
  if (capa === 'cuota') {
    // Avance del mes de las cuentas con tiendas en la ciudad (venta ÷ cuota, sumadas) contra el ritmo esperado al día de hoy.
    for (const d of distritos) {
      const c = cuotaRitmo(m, d.tiendas.map((t) => t.cuenta));
      porCiudad.set(d.ciudad, c ? { tono: c.tono, valor: c.pct, texto: `${porcentaje(c.pct)} de la cuota del mes (${plural(c.n, 'cuenta')}) · ritmo ${porcentaje(c.ritmo)}` } : { tono: 'gris', valor: null, texto: 'Sus cuentas no tienen cuota este mes' });
    }
    return { capa, titulo: 'Avance de cuota vs ritmo del mes', leyenda: [{ tono: 'verde', texto: 'Al ritmo' }, { tono: 'ambar', texto: 'Hasta 20 % abajo' }, { tono: 'rojo', texto: 'Más abajo' }, { tono: 'gris', texto: 'Sin cuota' }], porCiudad };
  }
  // 4.12.39: la cuenta se empata sin espacios ni mayúsculas (« PCEL » = «pcel», como `carteraPorCuenta()` y `pensamientos()`) y dos
  // renglones de la misma cuenta suman (antes ganaba el último); cartera que no es lista ya no lanza error.
  const ck = (c) => unirTexto(c).toLowerCase(), venc = new Map(), saldos = new Map();
  for (const c of comoLista(m.kpis?.cartera)) {
    const k = c && ck(c.cuenta); if (!k) continue; const v = numero(c.vencido), s = numero(c.saldo); // 4.7.17: «$5,000» ya es vencido
    if (v > 0) venc.set(k, (venc.get(k) || 0) + v); if (s > 0) saldos.set(k, (saldos.get(k) || 0) + s);
  }
  for (const d of distritos) {
    const cuentas = [...new Set(d.tiendas.map((t) => ck(t.cuenta)).filter(Boolean))], malas = cuentas.filter((c) => venc.has(c));
    const monto = malas.reduce((s, c) => s + venc.get(c), 0);
    // 4.12.21: semáforo de la tarjeta «Cartera» de Inicio (`tonoCartera()`): vencido ≤ 15 % del saldo de sus cuentas ámbar, más (o
    // sin saldo legible) rojo. Antes cualquier peso vencido pintaba la ciudad de rojo, distinto del banco y de Inicio.
    const saldo = cuentas.reduce((s, c) => s + (saldos.get(c) || 0), 0), pct = malas.length && saldo > 0 ? (monto / saldo) * 100 : null;
    porCiudad.set(d.ciudad, { tono: malas.length ? tonoCartera(monto, pct) : 'verde', valor: monto, texto: malas.length ? `${plural(malas.length, 'cuenta')} con vencido · ${pesos(monto)}${pct == null ? '' : ` · ${porcentaje(pct)} del saldo`}` : 'Sin cartera vencida' });
  }
  return { capa, titulo: 'Cartera vencida de sus cuentas', leyenda: [{ tono: 'verde', texto: 'Al corriente' }, { tono: 'ambar', texto: 'Vencido hasta 15 % del saldo' }, { tono: 'rojo', texto: 'Más de 15 %' }], porCiudad };
}

/** Racks del CEDIS por marca (etapa 3 · interior del CEDIS): filas de `v_inventario_almacen_medida` con `en_inv_actual = true`
 *  (SKU × almacén, como Inventario) + marca de `roadmap_sku` (`marcas`: Map u objeto sku → marca). Suma valor (`costoinventario`)
 *  y piezas por marca, cuenta SKUs distintos con existencia; top `n` por valor y el resto junto en «OTRAS». Sin marca → «SIN MARCA». */
// Números de PO por contenedor (3.90.35): filas `{ contenedor, po }` de `embarques_compras` (sólo de los contenedores dibujados)
// → pone `listaPos` (únicas, ordenadas) en cada barco/tarima del puerto. Sin filas no cambia nada (la tarjeta muestra el conteo).
// 4.7.80: barcos/tarimas que no son lista se saltan (antes un objeto lanzaba error y un texto se partía en letras); puerto que no es objeto se regresa igual.
export function ponerPosEnPuerto(puerto, filas = []) {
  if (!puerto || typeof puerto !== 'object') return puerto;
  // 4.12.30: contenedor/PO/id que llega como objeto, lista, booleano o NaN se salta (antes `String()` daba «[object Object]» / «NaN» en las POs del puerto).
  const txt = (v) => (Array.isArray(v) ? '' : unirTexto(v));
  const por = new Map();
  for (const f of comoLista(filas)) {
    const c = txt(f?.contenedor), po = txt(f?.po);
    if (!c || !po) continue;
    if (!por.has(c)) por.set(c, new Set());
    por.get(c).add(po);
  }
  for (const b of [...comoLista(puerto.barcos), ...comoLista(puerto.tarimas)]) {
    if (!b) continue; const s = por.get(txt(b.id));
    if (s) b.listaPos = [...s].sort((a, z) => a.localeCompare(z, 'es', { numeric: true }));
  }
  return puerto;
}
// Lista de POs para la tarjeta: las primeras 3 y «+N» (la tarjeta es angosta).
// Lista corta (3.90.84): sin vacíos ni repetidos (« PO-2 » y «PO-2» cuentan una vez), así el «+N» cuenta lo que de verdad falta.
export function listaCorta(lista, n = 3) {
  n = cuantos(n, 3);
  if (!Array.isArray(lista)) return '';
  // 4.19.4: relleno del ERP/Sheets («N/A», «-», «0», «Sin PO», «S/N», «???») tampoco cuenta (antes «N/A, PO-2 +1»).
  const u = [...new Set(lista.map((x) => (typeof x === 'string' || (typeof x === 'number' && Number.isFinite(x)) ? sinRelleno(x) : '')) /* 4.7.73: objetos, booleanos y NaN fuera (antes «[object Object]») */.filter(Boolean))];
  // 4.7.56: con n = 0 sale «+3» (antes « +3» con espacio al inicio).
  return [u.slice(0, n).join(', '), u.length > n ? `+${u.length - n}` : ''].filter(Boolean).join(' ');
}

// Interior de la oficina (paso 1, 3.90.37): reuniones de hoy (`agenda_reuniones`, sin viajes) en orden, con hora local y si ya
// pasó, está en curso o viene. Duración por omisión 60 min. Fechas inválidas se omiten.
// Instante de una reunión (4.3.31): null/'' ya no se lee como 1970 (antes salía a las 18:00 «hecha» o un viaje sin fecha contaba),
// 'AAAA-MM-DD' sola es ese día local (antes UTC: el viaje terminaba un día antes en Guadalajara) y se aceptan espacios y Date.
function instante(x) {
  if (x instanceof Date) return Number.isNaN(x.getTime()) ? null : x;
  if (typeof x !== 'string' || !x.trim()) return null;
  const s = x.trim(); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const t = new Date(`${s}T00:00:00`); return Number.isNaN(t.getTime()) ? null : t; }
  // 4.12.44: fecha con hora de Postgres en forma ISO estricta antes de leerla: zona corta «+00»/«+0000» (antes Invalid Date
  // con «T»: la reunión no salía), espacio en vez de «T» y microsegundos (Safari/iPad no los leía). Sin zona = hora local.
  const z = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?(\.\d+)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i);
  const iso = !z ? s : `${z[1]}T${z[2]}${z[3] || ':00'}${z[4] ? z[4].slice(0, 4).padEnd(4, '0') : ''}${!z[5] ? '' : /^z$/i.test(z[5]) ? 'Z' : z[5].length === 3 ? `${z[5]}:00` : z[5].includes(':') ? z[5] : `${z[5].slice(0, 3)}:${z[5].slice(3)}`}`;
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? null : t;
}
// Duración en minutos (4.3.31): 0, negativa, texto o basura → 60 (antes -30 dejaba la reunión «hecha» antes de empezar).
// 4.12.81: también texto con unidad («90 min», « 45 », «1 h», «1.5 h», «1:30»); antes «90 min» caía a 60.
const duracionMin = (d) => {
  let n = typeof d === 'number' ? d : NaN;
  if (typeof d === 'string') {
    const s = d.trim().toLowerCase().replace(',', '.'); const hm = s.match(/^(\d{1,2}):(\d{2})\s*(h|hrs?|horas?)?$/);
    const u = s.match(/^(\d+(?:\.\d+)?)\s*(m|min|mins|minutos?|h|hr|hrs|horas?)?\.?$/);
    n = hm ? Number(hm[1]) * 60 + Number(hm[2]) : u ? Number(u[1]) * (u[2] && u[2][0] === 'h' ? 60 : 1) : NaN;
  }
  return Number.isFinite(n) && n > 0 ? n : 60;
};
// 4.19.17: id de la reunión en misiones y bitácora: con id del calendario no chocan dos reuniones distintas a la misma hora con el
// mismo título (p. ej. dos «N/A» → «Reunión»: la bitácora tiraba una y las misiones repetían la llave).
export function idReunion(r) { const id = unirTexto(r?.id); return id ? `reunion-id-${id}` : `reunion-${unirTexto(r?.hora)}-${unirTexto(r?.titulo)}`; }
// 4.19.121: hasta `n` reuniones de la lista (ya ordenada) para la tarjeta de la sala: desde la anterior a la primera que no está
// hecha (contexto), sin pasarse del final; si todas están hechas, las últimas `n`.
export function ventanaAgenda(ag, n = 5) {
  const l = comoLista(ag).filter(Boolean), k = Math.max(1, Math.floor(numero(n)) || 5);
  if (l.length <= k) return l;
  const i = l.findIndex((r) => r.estado !== 'hecha'), ini = i < 0 ? l.length - k : Math.min(Math.max(0, i - 1), l.length - k);
  return l.slice(ini, ini + k);
}
export function reunionesDelDia(reuniones = [], hoy = new Date()) {
  hoy = fechaHoy(hoy);
  const ahora = hoy.getHours() * 60 + hoy.getMinutes();
  const vistas = new Set(); // 4.7.66: la misma reunión dos veces (mismo id, o mismo título y hora) sale una vez
  return comoLista(reuniones).map((r) => {
    const t = instante(r?.fecha); if (!t) return null;
    // 4.12.32: id/cliente_key que llegan como objeto, lista, booleano o NaN se ignoran (antes «id:[object Object]» juntaba reuniones distintas en una).
    const id = unirTexto(r.id), k = id ? `id:${id}` : `${norm(unirTexto(r.titulo))}|${t.getTime()}`; if (vistas.has(k)) return null; vistas.add(k);
    const ini = t.getHours() * 60 + t.getMinutes(), fin = ini + duracionMin(r.duracion_min);
    return { id: id || null, titulo: tituloReunion(r.titulo, 'Reunión'), cliente_key: unirTexto(r.cliente_key) || null, hora: `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`, ini, fin, estado: ahora >= fin ? 'hecha' : ahora >= ini ? 'en curso' : 'próxima' };
  }).filter(Boolean).sort((a, b) => a.ini - b.ini);
}

// Interior de la oficina (3.90.38): escritorios en rejilla dentro de la planta (`ancho` × `largo`, centrada en 0,0), hasta `max`.
export function acomodoEscritorios(n, op) {
  const { ancho = 7, largo = 5.2, cols = 4, max = 12 } = op && typeof op === 'object' ? op : {}; // (4.3.19) opciones null → omisión
  const k = Math.max(0, Math.min(Math.floor(Number(n)) || 0, max)); if (!k) return []; // (4.3.10) 3.7 → 3 escritorios bien repartidos
  const c = Math.max(1, Math.min(Math.floor(cols) || 1, k)), filas = Math.ceil(k / c);
  return Array.from({ length: k }, (_, i) => ({ x: c === 1 ? 0 : -ancho / 2 + (i % c) * (ancho / (c - 1)), z: filas === 1 ? 0 : -largo / 2 + Math.floor(i / c) * (largo / (filas - 1)) }));
}

// Presencia en la oficina (3.90.40, como Gather): pone `presencia` = { estado: 'viaje' | 'reunion' | 'disponible', titulo } en cada
// persona. Viaje = reunión tipo 'viaje' vigente hoy (fecha … fecha_fin); reunión = una que está en curso ahora. Cuenta si la persona
// es asistente (`asistentes[].user_id`) o quien la creó (`creado_por`). El viaje gana a la reunión.
// (3.111.1) Personas nulas se saltan y una fecha `hoy` inválida usa ahora (antes lanzaba error / dejaba todos «disponible»).
export function presenciaPersonas(personas = [], reuniones = [], viajes = [], hoy = new Date()) {
  hoy = fechaHoy(hoy);
  const dia = (x) => { const t = instante(x); return !t ? null : `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  const hoyD = dia(hoy), ahora = hoy.getTime();
  const de = (r, id) => r && id && (r.creado_por === id || (Array.isArray(r.asistentes) && r.asistentes.some((a) => a && (a.user_id === id || a === id))));
  const todas = [...comoLista(reuniones), ...comoLista(viajes)].filter(Boolean);
  const vistos = new Set(); const unicas = todas.filter((r) => { const k = r.id || `${r.titulo}|${r.fecha}`; if (vistos.has(k)) return false; vistos.add(k); return true; });
  // 4.12.81: viaje con las fechas al revés (fin antes del inicio) se toma de la menor a la mayor (antes no contaba).
  const viajeHoy = unicas.filter((r) => { if (!esClase(r.tipo, 'viaje')) return false; const a = dia(r.fecha); if (!a) return false; const b = dia(r.fecha_fin) || a; return (a < b ? a : b) <= hoyD && (a < b ? b : a) >= hoyD; });
  const enCurso = unicas.filter((r) => { if (esClase(r.tipo, 'viaje')) return false; const t = instante(r.fecha)?.getTime(); return Number.isFinite(t) && t <= ahora && ahora < t + duracionMin(r.duracion_min) * 60000; });
  for (const p of comoLista(personas)) {
    if (!p || typeof p !== 'object') continue;
    const v = viajeHoy.find((r) => de(r, p.id)); const r = !v && enCurso.find((x) => de(x, p.id));
    p.presencia = v ? { estado: 'viaje', titulo: tituloReunion(v.titulo, 'Viaje') } : r ? { estado: 'reunion', titulo: tituloReunion(r.titulo, 'Reunión') } : { estado: 'disponible', titulo: null };
  }
  return personas;
}

// Tienda visitable (3.90.41): filas `{ sku, importe, cantidad }` de sell out de una sucursal → top N SKUs por importe
// (SKU en mayúsculas, sumado). Mismo cálculo que Análisis en el celular (useSkusDimension).
// Clave de SKU (4.12.29): texto limpio en mayúsculas («ac-1 » = «AC-1») o número entero/decimal finito; un SKU que llega como
// objeto, lista, booleano, NaN o en blanco → '' (se salta). Antes `String()` lo volvía «[OBJECT OBJECT]» / «TRUE» / «NAN» en el
// top de la tienda, los racks del CEDIS y la demanda de 3 meses (y todos esos renglones se juntaban en un solo SKU falso).
// 4.19.6: relleno del ERP/Sheets como SKU («N/A», «-», «???», «S/N», «Sin SKU», «Sin artículo», «XXX») → '' (se salta). Antes
// salía «N/A» en el top de la tienda y juntaba renglones sin SKU en los racks del CEDIS y la demanda. Un «0» o número se queda.
const RELLENO_SKU = /^\s*sin\s+(?:sku|art[ií]culo|c[oó]digo|modelo|clave)\s*\.?\s*$/i;
export function claveSku(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v !== 'string') return '';
  const t = v.trim(); return !t || (!/\p{L}/u.test(t) && !/\d/.test(t)) || RELLENO_SUC.test(t) || RELLENO_SKU.test(t) ? '' : t.toUpperCase();
}
// Clave de texto (4.12.37): como `claveSku()` pero sin mayúsculas, para cuentas y clientes ERP; un objeto, lista, booleano o
// NaN → '' (se salta). Antes `String()` hacía cuentas falsas «[object Object]» / «true» en la capa de cuota y el reparto por estado.
export function claveTexto(v) {
  return typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : '';
}
export function topSkus(filas = [], n = 5) {
  const m = new Map();
  n = Number.isFinite(Number(n)) && Number(n) >= 0 ? Math.floor(Number(n)) : 5;
  for (const r of Array.isArray(filas) ? filas : []) { const k = claveSku(r?.sku); if (!k) continue; const o = m.get(k) || { sku: k, importe: 0, cantidad: 0 }; o.importe += numero(r.importe); o.cantidad += numero(r.cantidad); m.set(k, o); }
  return [...m.values()].filter((o) => o.importe > 0 || o.cantidad > 0).sort((a, b) => b.importe - a.importe || b.cantidad - a.cantidad).slice(0, n);
}
// Cifra corta (3.90.83): 999 600 ya no sale «1000 K» sino «1.0 M», 999.6 → «1 K», negativos con signo y basura → 0.
// Singular/plural (4.3.34): «1 barco», «2 barcos», «0 barcos»; n ilegible cuenta como 0. `varios` por omisión = uno + 's'.
// Cuenta regresiva corta (4.7.3): 0 → «empieza ya» (antes «en 0 min»), 1..59 → «en N min», ≥ 60 → «en 1 h 5 min»; ilegible o negativa → ''.
// 4.7.5: cuándo llega un barco en palabras («llega hoy», «llega mañana», «llega en 3 d», «2 d tarde»); sin ETA o ilegible → 'sin ETA'.
export function llegaBarco(dias) {
  // 4.7.77: sólo número o texto; una lista/objeto ya no se lee como 0 («llega hoy» con `[]`).
  if (dias == null || (typeof dias !== 'number' && typeof dias !== 'string') || (typeof dias === 'string' && !dias.trim())) return 'sin ETA';
  // 4.7.29: «1,200» en texto se lee y los días salen con miles es-MX («llega en 1,200 d», «1,200 d tarde»).
  // 4.12.82: con `leeNum()` también «3 días» / «5 d» (antes «sin ETA»).
  // 4.15.23: retraso en texto («3 días tarde», «2 d de retraso», «atrasado 5 días», «retraso de 4 d», «hace 3 días») y
  // «ayer» / «antier» cuentan como días tarde; antes «sin ETA».
  let dd = dias, tarde = false;
  if (typeof dd === 'string') {
    const s = dd.trim().replace(/\.$/, '');
    if (/^ayer$/i.test(s)) dd = '-1'; else if (/^(?:antier|anteayer|antes\s+de\s+ayer)$/i.test(s)) dd = '-2';
    else {
      const r = s.replace(/\s+(?:tarde|de\s+(?:retraso|atraso)|atrasad[oa]s?|retrasad[oa]s?)$/i, '').replace(/^(?:(?:con\s+)?(?:retraso|atraso)\s+de|atrasad[oa]|retrasad[oa]|hace)\s+(?=\S)/i, '');
      if (r !== s) { tarde = true; dd = r.replace(/^[-−]\s*/, ''); }
    }
  }
  let k = Math.round(typeof dd === 'string' ? leeDias(dd) ?? NaN : dd); if (!Number.isFinite(k) || typeof dias === 'boolean') return 'sin ETA';
  if (tarde) k = -Math.abs(k);
  if (Math.abs(k) > DIAS_CENTINELA) return 'sin ETA'; // 4.19.22: centinela (9999, 2.9 M de días) → antes «llega » / « tarde»
  const m = (n) => n.toLocaleString('es-MX');
  // 4.12.62: desde 60 días en meses y desde 365 en años, como `haceDias()` / `faltanDias()` («llega en 3 meses», «1 año tarde»;
  // antes «llega en 1,200 d» / «1,500 d tarde»).
  if (k <= -60) return `${haceDias(-k).replace(/^hace /, '')} tarde`;
  if (k >= 60) return `llega ${faltanDias(k)}`;
  if (k < 0) return `${m(-k)} d tarde`;
  return k === 0 ? 'llega hoy' : k === 1 ? 'llega mañana' : `llega en ${m(k)} d`;
}

// 4.12.91: minutos de un texto: número suelto o con «min», horas («h», «hr(s)», «hora(s)», decimal con punto),
// «1 h 30 min» y «h:mm»; ilegible → NaN.
function minutosTexto(t) {
  // 4.12.189: duración ISO 8601 («PT15M», «PT1H30M», «P1DT2H», como la mandan calendarios y APIs); antes ''.
  const iso = t.trim().match(/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (iso && iso.slice(1).some((v) => v != null)) return (+(iso[1] || 0)) * 1440 + (+(iso[2] || 0)) * 60 + (+(iso[3] || 0)) + (+(iso[4] || 0)) / 60;
  // 4.12.117: plazo y cantidad en palabras como `leeDias()` («en 15 minutos», «dentro de una hora», «faltan dos horas y media»,
  // «aprox. 20 min», «un cuarto de hora», «tres cuartos de hora»); antes sin texto en la cuenta regresiva.
  // 4.15.9: unidades en inglés («2 hours», «1 hour 30 minutes», «30 secs», «2 days», «in 45 minutes», «1 hour and a half»); antes ''.
  const en = t.trim().replace(/^in\s+(?=\d)/i, 'en ').replace(/\s+and\s+a\s+half$/i, ' y media').replace(/\s+and\s+/gi, ' y ')
    .replace(/(\d)\s*hours?\b/gi, '$1 horas').replace(/(\d)\s*minutes?\b/gi, '$1 min').replace(/(\d)\s*(?:seconds?|secs?)\b/gi, '$1 seg')
    .replace(/(\d)\s*days?\b/gi, '$1 días').replace(/(\d)\s*weeks?\b/gi, '$1 semanas');
  let y = en.replace(/^(?:(?:a[uú]n|todav[ií]a)\s+)?(?:(?:empieza|inicia|sale|llega)\s+en|dentro\s+de|faltan?|(?:(?:le|les|nos|me)\s+)?(?:quedan?|restan?)|en)\s+(?=\S)/i, '')
    .replace(/^(?:~|≈|aprox(?:imadamente|\.)?|unos|unas|cerca\s+de|alrededor\s+de|como)\s*(?=[\d\p{L}])/iu, '').replace(/\s+aprox(?:imadamente|\.)?\s*$/i, '');
  if (/^(?:un\s+)?cuarto\s+de\s+hora$/i.test(y)) return 15;
  if (/^tres\s+cuartos\s+de\s+hora$/i.test(y)) return 45;
  const w = /^media\s+hora$/i.test(y) ? null : NUM_PALABRA.exec(y); if (w) y = `${PALABRAS_NUM[w[1].toLowerCase()]} ${y.slice(w[0].length)}`;
  // 4.12.189: «hora y media» / «hora y cuarto» sin «una», y el apóstrofo de minutos («15'», «1h 30'», «15′»).
  y = y.replace(/^hora\b/i, '1 hora').replace(/(\d)\s*['’′]\s*$/, '$1 min');
  const x = y.replace(/^(\d+),(\d+)(?=\s*(?:h|hrs?|horas?)\.?$)/i, '$1.$2'); let r; // 4.12.93: «1,5 h» con coma decimal
  // 4.12.189: rango número a número («15 a 20 min», «entre 10 y 15 min», «10-15 min», «1 a 2 h»): toma el más pronto
  // (es una cuenta regresiva: mejor avisar de más); antes ''.
  if ((r = x.match(/^(?:entre\s+)?(\d+(?:\.\d+)?)\s*(?:a|y|-|–)\s*(\d+(?:\.\d+)?)\s*([\p{L}.]*)$/iu)) && +r[1] <= +r[2]) return minutosTexto(`${r[1]} ${r[3]}`.trim());
  // 4.12.93: en palabras («media hora», «1 hora y media», «2 h y cuarto», «1 hora y tres cuartos») y «h:mm:ss» («01:30:00»).
  const frac = { media: 30, cuarto: 15, 'tres cuartos': 45 };
  if (/^media\s+hora$/i.test(x)) return 30;
  if ((r = x.match(/^(\d+)\s*(?:h|hrs?|horas?)\.?\s+y\s+(media|cuarto|tres\s+cuartos)$/i))) return Number(r[1]) * 60 + frac[r[2].toLowerCase().replace(/\s+/g, ' ')];
  if ((r = x.match(/^(\d+):([0-5]\d):([0-5]\d)$/))) return Number(r[1]) * 60 + Number(r[2]) + Number(r[3]) / 60;
  // 4.12.92: formas compactas «1h30», «1h30m», «1:30 h» / «1:30 hrs» y la «m» sola de minutos («90 m», «90m»).
  if ((r = x.match(/^(\d+):([0-5]\d)(?:\s*(?:h|hrs?|horas?)\.?)?$/i))) return Number(r[1]) * 60 + Number(r[2]);
  if ((r = x.match(/^(\d+)\s*(?:h|hrs?|horas?)\.?\s*(?:y\s*)?([0-5]?\d)\s*(?:m|min(?:uto)?s?)?\.?$/i))) return Number(r[1]) * 60 + Number(r[2]);
  if ((r = x.match(/^(\d+(?:\.\d+)?)\s*(?:h|hrs?|horas?)\.?$/i))) return Number(r[1]) * 60;
  // 4.12.116: días y semanas en texto («2 días», «1 d», «1.5 dias», «2 semanas», «1 sem.»); antes «2 días» se leía como 2 min.
  if ((r = x.match(/^(\d+(?:\.\d+)?)\s*(?:d|d[ií]as?)\.?$/i))) return Number(r[1]) * 1440;
  // 4.12.174: días con horas («1 d 3 h», «1 día 4 horas», «2 días y 6 h») y «y medio» («1 día y medio», «2 días y medio»); antes ''.
  if ((r = x.match(/^(\d+)\s*(?:d|d[ií]as?)\.?\s+y\s+medio$/i))) return Number(r[1]) * 1440 + 720;
  if ((r = x.match(/^(\d+)\s*(?:d|d[ií]as?)\.?\s*(?:y\s*)?(\d+(?:\.\d+)?)\s*(?:h|hrs?|horas?)\.?$/i))) return Number(r[1]) * 1440 + Number(r[2]) * 60;
  if ((r = x.match(/^(\d+(?:\.\d+)?)\s*(?:sem|semanas?)\.?$/i))) return Number(r[1]) * 10080;
  // 4.12.173: segundos («30 seg», «45 s», «90 segundos», «2 min 30 s», «1:30 min»); antes sin texto en la cuenta regresiva.
  if ((r = x.match(/^(\d+(?:[.,]\d+)?)\s*(?:s|segs?|segundos?)\.?$/i))) return Number(r[1].replace(',', '.')) / 60;
  if ((r = x.match(/^(\d+)\s*(?:m|min(?:uto)?s?)\.?\s*(?:y\s*)?([0-5]?\d)\s*(?:s|segs?|segundos?)\.?$/i))) return Number(r[1]) + Number(r[2]) / 60;
  if ((r = x.match(/^(\d+):([0-5]\d)\s*(?:m|min(?:uto)?s?)\.?$/i))) return Number(r[1]) + Number(r[2]) / 60;
  return leeNum(x.replace(/(\d)\s*(?:m|min(?:uto)?s?)\.?\s*$/i, '$1')) ?? NaN;
}
export function enMinutos(min) {
  if (min == null || (typeof min !== 'number' && typeof min !== 'string') || (typeof min === 'string' && !min.trim())) return ''; // 4.7.77: `[]` ya no «empieza ya»
  // 4.12.87: con `leeNum()` y la unidad de minutos al final («15 min», «90 minutos», «5 mins.»), como `llegaBarco()`; antes ''.
  // 4.12.91: también horas en texto («2 h», «1.5 horas», «2 hrs», «1 h 30 min», «1:30» → 120/90/120/90/90 min); antes ''.
  const k = Math.round(typeof min === 'string' ? minutosTexto(min) : min); if (!Number.isFinite(k) || k < 0) return '';
  if (k === 0) return 'empieza ya';
  // 4.12.63: desde 24 h en días y desde 60 días en meses/años, como `faltanDias()` («en 2 d», «en 3 meses»; antes «en 1,200 h»).
  // 4.15.1: menos de 48 h dice días y horas («en 1 d 3 h»; antes 36 h redondeaba a «en 2 d» y 25 h a «en 1 d»).
  if (k >= 1440 && k < 2880) { let d = Math.floor(k / 1440), h = Math.round((k % 1440) / 60); if (h === 24) { d++; h = 0; } return `en ${d} d${h ? ` ${h} h` : ''}`; }
  if (k >= 1440) { const d = Math.round(k / 1440); return d < 60 ? `en ${d.toLocaleString('es-MX')} d` : faltanDias(d); }
  const h = Math.floor(k / 60), r = k % 60;
  return h ? `en ${h.toLocaleString('es-MX')} h${r ? ` ${r} min` : ''}` : `en ${k} min`;
}
/** Une partes de un texto con « · » saltando las vacías (null, undefined, '', espacios, NaN, false, 'null'/'undefined'):
 *  el globo del contenedor/camión ya no dice «null · 1,200 pz» ni «salió undefined» (4.7.21). */
// Fecha corta es-MX (4.7.42): «23 nov» para tarjetas; ilegible (null, «pendiente», '2026-99-99') → '' (nunca «Invalid Date»).
// 4.12.3: fuera del año de «hoy» lleva el año («23 nov 2025»; antes una ETA o salida de otro año se confundía con este).
// 4.12.176: sólo para mostrar, también palabras relativas («hoy», «ayer», «antier», «mañana», «pasado mañana») y fecha sin año
// («29 nov», «29 de noviembre», «nov 29», «29/11»), que se leen contra `hoy` (antes ''). `fechaIso()` no cambia (filtra datos).
function fechaSinAnio(x, hoy) {
  if (typeof x !== 'string') return null;
  const t = norm(x).trim().replace(/\.$/, '').toLowerCase(), h = fechaHoy(hoy);
  const rel = { hoy: 0, ayer: -1, antier: -2, anteayer: -2, 'antes de ayer': -2, manana: 1, 'pasado manana': 2 }[t.replace(/\s+/g, ' ')];
  if (rel != null) return isoLocal(new Date(h.getFullYear(), h.getMonth(), h.getDate() + rel, 12));
  // 4.12.201: plazo relativo («en 3 días», «dentro de 2 semanas», «hace 5 días», «en una semana», «la próxima semana», «in 3
  // days», «3 days ago»); antes sin fecha en tarjetas de barco y camión. Hasta 999 días; «en 0 días» = hoy.
  const nRel = (w) => ({ un: 1, una: 1, uno: 1, a: 1, one: 1, dos: 2, two: 2, tres: 3, three: 3, cuatro: 4, four: 4, cinco: 5, five: 5 })[w] ?? (/^\d{1,3}$/.test(w) ? +w : null);
  const uRel = (u) => (/^(?:d|dias?|days?)$/.test(u) ? 1 : /^(?:sem|semanas?|weeks?|wks?)$/.test(u) ? 7 : null);
  const tt = t.replace(/\s+/g, ' ');
  let off = /^(?:la )?(?:proxima|siguiente) semana$|^la semana (?:que entra|proxima|siguiente)$|^next week$/.test(tt) ? 7
    : /^(?:la )?semana pasada$|^last week$/.test(tt) ? -7 : null;
  let q;
  if (off == null && (q = tt.match(/^(en|dentro de|in|hace) (\w+) (\w+)\.?$/))) { const n = nRel(q[2]), u = uRel(q[3]); if (n != null && u) off = (q[1] === 'hace' ? -1 : 1) * n * u; }
  else if (off == null && (q = tt.match(/^(\w+) (\w+) ago$/))) { const n = nRel(q[1]), u = uRel(q[2]); if (n != null && u) off = -n * u; }
  // 4.12.202: día de la semana con palabra que lo ubica («el viernes», «este jueves», «el próximo lunes», «el martes que
  // viene», «el viernes pasado», «next friday», «last monday»); antes sin fecha en tarjetas de barco y camión. «el/este» =
  // hoy o el siguiente (0–6 días), «próximo/next» = 1–7 días, «pasado/last» = 1–7 días atrás. El día solo («domingo») sigue ''.
  if (off == null && (q = tt.match(/^(?:(el|este|this|next|last|el proximo|el siguiente|proximo|siguiente|el pasado) )?([a-z]+)(?: (pasado|proximo|siguiente|que viene|que entra))?$/)) && (q[1] || q[3])) {
    const k = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'].indexOf(q[2]), ke = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].indexOf(q[2]);
    const dia = k >= 0 ? k : ke, ing = ke >= 0, pre = q[1] || '', suf = q[3] || '';
    const ok = dia >= 0 && (ing ? !suf && /^(?:this|next|last)$/.test(pre) : !/^(?:this|next|last)$/.test(pre) && !(pre && suf && pre !== 'el'));
    if (ok) {
      const hoyDia = (h.getDay() + 6) % 7, adelante = (dia - hoyDia + 7) % 7;
      off = /pasado|last/.test(pre + suf) ? -(((hoyDia - dia + 7) % 7) || 7) : /proximo|siguiente|next|viene|entra/.test(pre + suf) ? adelante || 7 : adelante;
    }
  }
  if (off != null && Math.abs(off) <= 999) return isoLocal(new Date(h.getFullYear(), h.getMonth(), h.getDate() + off, 12));
  // 4.12.203: plazo en meses de calendario («en 2 meses», «dentro de un mes», «hace 3 meses», «el próximo mes», «el mes
  // pasado», «in 2 months», «a month ago»); antes sin fecha en tarjetas de barco y camión. Mismo día del mes destino o su
  // último día si no existe (31 ene + 1 mes = 28 feb). Hasta 36 meses.
  let meses = /^(?:el )?(?:proximo|siguiente) mes$|^el mes (?:que entra|que viene|proximo|siguiente)$|^next month$/.test(tt) ? 1
    : /^(?:el )?mes pasado$|^last month$/.test(tt) ? -1 : null;
  const uMes = (u) => /^(?:mes(?:es)?|months?|mos?)$/.test(u);
  if (meses == null && (q = tt.match(/^(en|dentro de|in|hace) (\w+) (\w+)\.?$/)) && uMes(q[3]) && nRel(q[2]) != null) meses = (q[1] === 'hace' ? -1 : 1) * nRel(q[2]);
  else if (meses == null && (q = tt.match(/^(\w+) (\w+) ago$/)) && uMes(q[2]) && nRel(q[1]) != null) meses = -nRel(q[1]);
  if (meses != null && Math.abs(meses) <= 36) {
    const ult = new Date(h.getFullYear(), h.getMonth() + meses + 1, 0).getDate();
    return isoLocal(new Date(h.getFullYear(), h.getMonth() + meses, Math.min(h.getDate(), ult), 12));
  }
  // 4.12.204: parte del mes («finales de diciembre», «a mediados de mes», «principios de enero de 2027», «fin de mes», «end of
  // month», «late December», «mid-Jan 2027»); antes sin fecha en tarjetas de barco y camión. Principios = día 1, mediados = 15,
  // finales = último día; sin año, el de «hoy» (como «29 nov»). «este mes» / «mes» = el de hoy.
  if ((q = tt.replace(/^(?:a|para|hacia|por|around|by|in|at|the) /, '').replace(/^(?:la|el|los|las) /, '')
    .match(/^(principios|inicios|comienzos|inicio|mediados|finales|fines|fin|early|mid|late|end of|beginning of|start of|the end of|the beginning of)(?: del? | |-)(?:este |the )?([a-z]{3,10})(?:,? (?:de |del )?(\d{4}))?$/))) {
    const p = q[1].replace(/^the /, ''), m = q[2] === 'mes' || q[2] === 'month' ? h.getMonth() + 1 : mesLetra(q[2]);
    const a = q[3] ? +q[3] : h.getFullYear();
    if (m >= 1 && m <= 12 && !(q[3] && (q[2] === 'mes' || q[2] === 'month')) && a >= 1900 && a <= 2200) {
      const dia = /^(?:principios|inicios|comienzos|inicio|early|beginning of|start of)$/.test(p) ? 1 : /^(?:mediados|mid)$/.test(p) ? 15 : new Date(a, m, 0).getDate();
      return isoLocal(new Date(a, m - 1, dia, 12));
    }
  }
  let d, mes, r;
  if ((r = t.match(/^(\d{1,2})(?:\s+de\s+|[\s/.-]+)([a-z]{3,10})$/))) { d = +r[1]; mes = mesLetra(r[2]); }
  else if ((r = t.match(/^([a-z]{3,10})\.?\s+(\d{1,2})$/))) { d = +r[2]; mes = mesLetra(r[1]); }
  else if ((r = t.match(/^(\d{1,2})\/(\d{1,2})$/))) { d = +r[1]; mes = +r[2]; }
  if (!d || !mes || mes > 12) return null;
  const s = `${h.getFullYear()}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const f = new Date(`${s}T12:00:00`); return !Number.isNaN(f.getTime()) && isoLocal(f) === s ? s : null;
}
const DIA_SEMANA_INICIO = /^\s*(?:lunes|lun|martes|mar|mi[eé]rcoles|mi[eé]|jueves|jue|viernes|vie|s[aá]bado|s[aá]b|domingo|dom|monday|mon|tuesday|tues?|wednesday|wed|thursday|thu(?:rs?)?|friday|fri|saturday|sat|sunday|sun)\.?\s*[,;:\-–]?\s+(?=\S)/i;
export function fechaCorta(x, hoy) {
  // 4.12.186: el día con ordinal («1° dic», «1º de diciembre de 2026», «1ro. de enero», «2o dic») se lee
  // sin él (antes sin fecha en tarjetas de barco y camión). Sólo para mostrar: `fechaIso()` no cambia.
  if (typeof x === 'string') x = x.replace(/^(\s*\d{1,2})\s*(?:[°º]|(?:ro|er|o)\.?)(?=\s|$)/i, '$1');
  // 4.12.187: con el día de la semana al inicio y sin año («lun 30 nov», «Lunes, 30 de noviembre», «Mon, Nov 30», «mié. 2
  // dic») se lee sin él; antes sin fecha en tarjetas de barco y camión. Sólo si sin quitarlo no se leía («Mar 15» = marzo).
  const sinDia = typeof x === 'string' ? x.replace(DIA_SEMANA_INICIO, '') : x;
  const f = fechaIso(x) || fechaSinAnio(x, hoy) || (sinDia !== x ? fechaIso(sinDia) || fechaSinAnio(sinDia, hoy) : ''); if (!f) return '';
  // 4.18.3: fechas centinela del ERP/Excel («1900-01-01», «1899-12-30», «1970-01-01», «9999-12-31», «2099-12-31»: más de 20
  // años antes o después de hoy) salen vacías (la tarjeta pone «—») en vez de «1 ene 1900» o «31 dic 9999».
  const anio = Number(f.slice(0, 4)), anioHoy = fechaHoy(hoy).getFullYear(); if (Math.abs(anio - anioHoy) > 20) return '';
  const c = new Date(`${f}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace(/\.$/, '');
  return anio === anioHoy ? c : `${c} ${f.slice(0, 4)}`;
}
// Última sincronización en la bitácora (4.12.26) con las palabras del importador (`frescura.js`): 'success'/'ok' → «Se
// actualizaron los datos», 'warning' → «… · con avisos», 'error' → ⚠️ «Falló una actualización de datos». Antes salía el
// estado crudo en inglés («Se actualizaron los datos · success») y un error se anunciaba como actualización.
// 4.12.47: con `fuente` (nombre del importador, `fuenteSync()`) dice cuál: «Se actualizaron los datos · Inventario ERP»,
// «Falló una actualización de datos · Ventas ERP (facturación)»; sin fuente queda como antes.
// 4.12.84: más palabras del estado (mayúsculas, espacios, «_»/«-»): fallos en inglés/español («failure», «errored», «ERROR»),
// avisos («warn», «warnings», «aviso(s)», «partial», «parcial») y en curso («running», «pending», «en_curso», «en proceso»
// → 🔄 «Actualizando los datos»); antes salía la palabra cruda («Se actualizaron los datos · running»).
// 4.12.195: listas de palabras aparte para leer también el estatus con etiqueta («Estado: error», «status=success»), con detalle
// tras la palabra («failed: connection refused», «error 500», «success (120 filas)», «ok 120 filas») y códigos HTTP («HTTP 500»,
// 503 → fallo; 200 → éxito). Antes «failed: connection refused» salía «Se actualizaron los datos · failed: …» (un fallo como éxito).
const SYNC_FALLO = ['error', 'errors', 'errored', 'failed', 'fail', 'failure', 'fallo', 'falló', 'fallido', 'fallida', 'timeout', 'timed out', 'time out', 'aborted', 'abortado', 'abortada'];
const SYNC_AVISO = ['warning', 'warnings', 'warn', 'aviso', 'avisos', 'partial', 'parcial', 'advertencia', 'advertencias', 'partially completed', 'partial success', 'partially successful', 'completed with errors', 'completed with warnings', 'success with warnings', 'succeeded with warnings', 'done with errors', 'done with warnings', 'con errores', 'con avisos', 'con advertencias', 'completado con errores', 'completado con avisos', 'terminado con errores', 'terminado con avisos', 'parcialmente completado'];
const SYNC_CANCELA = ['cancelled', 'canceled', 'cancel', 'cancelado', 'cancelada', 'skipped', 'skip', 'omitido', 'omitida', 'stopped', 'detenido', 'detenida'];
const SYNC_CURSO = ['running', 'pending', 'started', 'in progress', 'en curso', 'en proceso', 'procesando', 'queued', 'waiting', 'en cola', 'esperando', 'pendiente', 'processing', 'syncing', 'in queue', 'sincronizando', 'actualizando', 'iniciado', 'en ejecución', 'en ejecucion', 'ejecutando'];
const SYNC_EXITO = ['', 'success', 'succeeded', 'successful', 'ok', 'exito', 'éxito', 'exitoso', 'exitosa', 'completed', 'complete', 'completado', 'completada', 'done', 'finished', 'terminado', 'terminada', 'listo', 'lista', 'correcto', 'correcta'];
const SYNC_PUNTA = /^[\s.,;:!¡?¿…()[\]{}"'*]+|[\s.,;:!¡?¿…()[\]{}"'*]+$/g;
function claseSync(st) {
  if (SYNC_FALLO.includes(st)) return 'fallo';
  if (SYNC_AVISO.includes(st)) return 'aviso';
  if (SYNC_CANCELA.includes(st)) return 'cancela';
  if (SYNC_CURSO.includes(st)) return 'curso';
  if (SYNC_EXITO.includes(st)) return 'exito';
  const http = /^(?:http(?: status)?(?: code)?\s*)?([1-5])\d\d$/.exec(st);
  if (http) return +http[1] >= 4 ? 'fallo' : +http[1] === 2 ? 'exito' : null;
  return null;
}
// Estado de relleno del puente/ERP («N/A», «-», «???», «unknown», «none», «Sin estado», «Por definir», «N/D»): no se agrega (4.19.27).
const RELLENO_SYNC = /^(?:unknown|none|null|undefined|nil|desconocid[oa]|sin (?:estado|estatus|status|dato|datos|info)|por definir|n ?\/ ?d|no (?:aplica|disponible))$/;
export function textoSync(status, fuente) {
  // 4.12.166: sin puntuación alrededor («Success.», «OK!», «error:», «[running]» → como la palabra sola; antes «· success.»).
  // 4.19.27: fuente de relleno («N/A», «-», «Sin fuente») tampoco se agrega (antes «Se actualizaron los datos · N/A»).
  const st = unirTexto(typeof status === 'string' || typeof status === 'number' ? String(status).toLowerCase().replace(/[_-]+/g, ' ').replace(SYNC_PUNTA, '').replace(/\s+/g, ' ') : status), f0 = sinRelleno(fuente), f = /^sin\s+(?:fuente|origen)\.?$/i.test(f0) ? '' : f0;
  let k = claseSync(st);
  if (!k) {
    // 4.12.195: sin la etiqueta al inicio y sin el detalle tras la primera palabra o frase conocida.
    const s2 = st.replace(/^(?:status|estado|estatus|state|result|resultado|sync|sincronizaci[oó]n)\s*[:=]?\s+|^(?:status|estado|estatus|state|result|resultado)\s*[:=]\s*/, '').replace(SYNC_PUNTA, '');
    k = claseSync(s2);
    if (!k) {
      const cab = s2.split(/\s*[:([{|,;=]\s*/)[0].replace(SYNC_PUNTA, '');
      k = claseSync(cab);
      // Un aviso dicho dentro de la frase («success, with warnings», «terminado (con errores)») gana al éxito de la cabeza.
      if ((k === 'exito' || !k) && /\b(?:with (?:errors|warnings)|con (?:errores|avisos|advertencias)|partial(?:ly)?|parcial(?:mente)?)\b/.test(s2)) k = 'aviso';
      if (!k) { const w = s2.split(' '); k = claseSync(w.slice(0, 2).join(' ')) || claseSync(w[0]); if (k === 'curso' || k === 'cancela') k = w.length <= 3 ? k : null; }
    }
  }
  if (k === 'fallo') return { icono: '⚠️', texto: unirTexto('Falló una actualización de datos', f) };
  if (k === 'aviso') return { icono: '🔄', texto: unirTexto('Se actualizaron los datos', f, 'con avisos') };
  if (k === 'cancela') return { icono: '⏸️', texto: unirTexto('Se canceló una actualización de datos', f) };
  if (k === 'curso') return { icono: '🔄', texto: unirTexto('Actualizando los datos', f) };
  return { icono: '🔄', texto: unirTexto('Se actualizaron los datos', f, k === 'exito' || RELLENO_SYNC.test(st) ? '' : sinRelleno(st)) };
}
// Fuente de la última sincronización (4.12.47): el `status_key` de `sync_events` con el título del catálogo del importador
// (`PUENTE` de `settings/importador/config.js`, que `datos.js` pasa para que este archivo no lo importe): 'erp_inventario' →
// «Inventario ERP». Acepta espacios/mayúsculas; clave desconocida, vacía o catálogo que no es lista → ''.
export function fuenteSync(ev, catalogo) {
  const k = claveTexto(ev?.status_key).toLowerCase(); if (!k) return '';
  const c = comoLista(catalogo).find((x) => x && typeof x === 'object' && claveTexto(x.key ?? x.statusKey).toLowerCase() === k);
  return unirTexto(c?.titulo);
}
export function unirTexto(...partes) {
  return partes.flat().map((x) => (typeof x === 'string' ? x.trim() : typeof x === 'number' && Number.isFinite(x) ? String(x) : ''))
    // 4.12.60: «NULL» / «Null» / «nan» / «Infinity» (como los exporta el ERP o una hoja) también se saltan, no sólo en minúsculas exactas.
    .filter((x) => x && !['null', 'undefined', 'nan', 'infinity', '-infinity', 'none', '#n/a'].includes(x.toLowerCase())).join(' · ');
}
// Estatus del contenedor (4.7.84) con los mismos nombres cortos que el Plan de compras (`ESTATUS_CORTO` de
// `comercial/forecast/sopCalculo.js`): «TRANSITO MARITIMO» → «En el mar», «PROXIMO A ZARPAR» → «Por zarpar»… Acepta
// espacios, minúsculas y acentos («Tránsito marítimo»); uno desconocido sale en minúsculas como allá; vacío → ''.
const ESTATUS_BARCO = { 'TRANSITO MARITIMO': 'en el mar', 'PROXIMO A ZARPAR': 'por zarpar', 'EN PRODUCCION': 'en producción', 'EN ESPERA DE CONSOLIDAR': 'por consolidar', 'EN RESGUARDO': 'en resguardo', 'PENDIENTE MODULAR': 'pendiente', 'EN PUERTO': 'en puerto',
  // 4.12.165: estatus de naviera en inglés (como los copian del portal del forwarder) con los mismos nombres cortos; antes
  // salían crudos en la tarjeta del barco («In transit», «Arrived»).
  'IN TRANSIT': 'en el mar', 'AT SEA': 'en el mar', 'ON BOARD': 'en el mar', 'SAILED': 'en el mar', 'DEPARTED': 'en el mar',
  'READY TO SAIL': 'por zarpar', 'IN PRODUCTION': 'en producción', 'ARRIVED': 'en puerto', 'AT PORT': 'en puerto', 'IN PORT': 'en puerto',
  'CUSTOMS': 'en aduana', 'IN CUSTOMS': 'en aduana', 'CUSTOMS CLEARANCE': 'en aduana', 'PENDING': 'pendiente',
  // 4.12.167: más estatus de naviera (rastreo de Maersk/MSC/Hapag y del forwarder); antes salían crudos («Discharged»).
  'EN ROUTE': 'en el mar', 'UNDERWAY': 'en el mar', 'UNDER WAY': 'en el mar', 'ON THE WAY': 'en el mar', 'VESSEL DEPARTED': 'en el mar', 'SHIPPED': 'en el mar',
  'BERTHED': 'en puerto', 'DOCKED': 'en puerto', 'DISCHARGED': 'en puerto', 'UNLOADED': 'en puerto', 'VESSEL ARRIVED': 'en puerto', 'ARRIVED AT PORT': 'en puerto',
  'BOOKED': 'por zarpar', 'BOOKING CONFIRMED': 'por zarpar', 'AWAITING DEPARTURE': 'por zarpar', 'LOADED ON VESSEL': 'por zarpar',
  'CUSTOMS HOLD': 'en aduana', 'UNDER CUSTOMS INSPECTION': 'en aduana', 'CUSTOMS INSPECTION': 'en aduana', 'IN PRODUCTION PROCESS': 'en producción' };
// 4.12.98: el estatus que no está en la tabla recupera sus acentos («EN TRANSITO» → «En tránsito», antes «En transito»)
// y «EN_TRANSITO» / «en-puerto» se leen con espacios, como vienen de algunos ERP y Sheets.
const ACENTOS_ESTATUS = { transito: 'tránsito', maritimo: 'marítimo', produccion: 'producción', liberacion: 'liberación', revision: 'revisión', inspeccion: 'inspección', recepcion: 'recepción', almacen: 'almacén', camion: 'camión', deposito: 'depósito', llego: 'llegó', despacho: 'despacho', documentacion: 'documentación', consolidacion: 'consolidación', fabricacion: 'fabricación',
  // 4.12.168: más palabras de aduana y transporte («EN TRAMITE DE IMPORTACION» → «En trámite de importación», «VIA MARITIMA»
  // → «Vía marítima», «SEMAFORO ROJO» → «Semáforo rojo»; antes sin acentos en la tarjeta del barco).
  tramite: 'trámite', importacion: 'importación', exportacion: 'exportación', modulacion: 'modulación', semaforo: 'semáforo', validacion: 'validación',
  autorizacion: 'autorización', facturacion: 'facturación', transportacion: 'transportación', logistica: 'logística', via: 'vía', maritima: 'marítima',
  aerea: 'aérea', aereo: 'aéreo', transitos: 'tránsitos' };
// 4.12.100: contenedor que ya no viaja (no se dibuja barco ni tarima): concluido/a, cancelado/a o cerrado/a, en cualquier
// caso, con acentos o guiones bajos, como `CONCLUIDOS` / `CANCELADOS` de `forecast/reuniones/cruce.js`. Antes sólo
// «CONCLUIDO» / «CANCELADO» exactos: «Cancelada» o «Concluida» seguían saliendo como barco en el mar.
export function contenedorCerrado(x) {
  const s = unirTexto(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  // 4.15.15: «NO CERRADO» / «SIN CANCELAR» / «NOT CLOSED» ya no cuentan (antes el barco desaparecía) y se aceptan los de inglés
  // («Cancelled», «CANCELED», «Closed»), como `estatusBarco()` acepta «In transit».
  const t = s.replace(/[_-]/g, ' ');
  const re = /(^|[^A-Z])(CONCLUID[OA]S?|CANCELAD[OA]S?|CERRAD[OA]S?|CANCELL?ED|CLOSED)(?=[^A-Z]|$)/g;
  for (let m; (m = re.exec(t));) { if (!/(^|[^A-Z])(NO|SIN|NOT|UN)\s*$/.test(t.slice(0, m.index + m[1].length))) return true; }
  // 4.19.32: entregado/recibido (como `CONCLUIDOS` de `forecast/reuniones/cruce.js`) y «Delivered» / «Received» también cierran
  // (antes un contenedor «ENTREGADO» sin fecha de arribo seguía como barco en el mar para siempre). No cuentan si es un
  // tramo intermedio («Recibido en puerto», «Entregado a naviera», «Received at port», «Delivered to carrier»).
  const re2 = /(^|[^A-Z])(ENTREGAD[OA]S?|RECIBID[OA]S?|DELIVERED|RECEIVED)(?=[^A-Z]|$)/g;
  if (/PARCIAL|PARTIAL/.test(t)) return false; // entrega parcial: todavía falta mercancía
  for (let m; (m = re2.exec(t));) {
    if (/(^|[^A-Z])(NO|SIN|NOT|UN)\s*$/.test(t.slice(0, m.index + m[1].length))) continue;
    if (/^\W*(?:(?:EN|A|AL|POR|DE|LA|EL|AT|TO|BY|IN|THE)\s+)*(?:PUERTO|NAVIERA|ADUANA|AGENTE|FORWARDER|BUQUE|BARCO|PORT|CARRIER|VESSEL|CUSTOMS|TERMINAL)(?=[^A-Z]|$)/.test(t.slice(m.index + m[0].length))) continue;
    return true;
  }
  return false;
}
export function estatusBarco(x) {
  // 4.12.167: sin puntuación alrededor («In transit.», «[ARRIVED]», «EN PUERTO:», «*Por zarpar*» → como la palabra sola;
  // antes «In transit.» no empataba la tabla y salía crudo). La de en medio se queda («ETA 2026-11-30»).
  const s = unirTexto(x).replace(/[_]+/g, ' ').replace(/(\p{L})-(\p{L})/gu, '$1 $2').replace(/^[\s.,;:!¡?¿…()[\]{}"'*]+|[\s.,;:!¡?¿…()[\]{}"'*]+$/g, '').replace(/\s+/g, ' ').trim(); if (!s) return '';
  // 4.19.5: estatus de relleno del ERP/Sheets («N/A», «-», «0», «???», «Sin estatus», «Por definir», «TBD») sale vacío
  // (antes «N/a» o «-» en la tarjeta del barco y «sin ETA · n/a»).
  if (!sinRelleno(s) || /^(?:sin\s+(?:estatus|status|estado)|por\s+definir|pendiente\s+de\s+definir|n\/d|no\s+disponible)\.?$/i.test(s)) return '';
  const clave = s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const t = ESTATUS_BARCO[clave] || s.toLowerCase().replace(/\p{L}+/gu, (w) => ACENTOS_ESTATUS[w] || w);
  return t.charAt(0).toUpperCase() + t.slice(1);
}
// Título del camión (4.7.37): «Factura F1 · promo» / «Envío · F1»; sin folio (null, vacío, «undefined») dice sólo
// «Factura» / «Envío» en vez de «Factura null». El folio numérico cuenta.
// 4.19.3: folio de relleno del ERP/Sheets («N/A», «-», «0», «???», «S/N», «Sin folio») cuenta como sin folio (antes «Factura N/A»).
export function tituloCamion(c, promo) {
  const f = sinRelleno(c?.folio);
  return c?.envio ? unirTexto('Envío', f) : unirTexto(f ? `Factura ${f}` : 'Factura', promo);
}
// Nombre de la persona en la oficina (4.7.38): nombre limpio; sin nombre, la parte del correo antes de «@»
// («ana.lopez»); sin nada, «Persona» (antes `null` en el escritorio, la tarjeta y el globo).
// 4.7.86: el correo sale como nombre legible («ana.lopez» / «ana_lopez» / «ana-lopez» → «Ana Lopez»; antes «ana.lopez»
// en el escritorio y el globo); números y separadores solos no cuentan («123», «.» → «Persona»).
// 4.12.34: el nombre que llega TODO en mayúsculas o TODO en minúsculas («ANA LÓPEZ DE LA CRUZ», «juan pérez») sale legible
// («Ana López de la Cruz», «Juan Pérez»); uno ya escrito con mayúsculas y minúsculas («Ana McGregor») se respeta tal cual.
// 4.12.152: el nombre en mayúsculas/minúsculas sin acentos recupera los de los nombres y apellidos comunes («JOSE PEREZ
// HERNANDEZ» → «José Pérez Hernández», «MARIA NUÑEZ» → «María Núñez», «JOSE-RAMON» → «José-Ramón»; antes «Jose Perez»
// en el escritorio, la tarjeta y el globo). Una palabra que ya trae acento se respeta; uno escrito con mayúsculas y minúsculas, también.
// 4.12.153: lo mismo para el nombre que sale del correo («jose.perez@x.com» → «José Pérez»).
const ACENTOS_NOMBRE = Object.fromEntries(('José Jesús María Ramón Raúl Rubén Simón Héctor Óscar Iván Víctor César Ángel Ángeles '
  + 'Andrés Tomás Nicolás Joaquín Germán Adrián Julián Sebastián Martín Agustín Fermín Efraín Benjamín Inés Mónica Verónica '
  + 'Sofía Lucía Rocío Belén Bárbara Débora Noé Moisés Matías Elías Isaías Jonás Lázaro Néstor Íñigo Álvaro Hernán '
  + 'Pérez López García Martínez Hernández González Rodríguez Sánchez Ramírez Gómez Díaz Jiménez Gutiérrez Álvarez Fernández '
  + 'Vázquez Domínguez Suárez Muñoz Núñez Méndez Chávez Ríos Velázquez Márquez Benítez Ibáñez Juárez Ordóñez Peláez '
  + 'Páez Báez Sáenz Rentería Echeverría Guzmán Durán Galván Beltrán Cortés Valdés Montaño Calderón León Bermúdez Velásquez')
  .split(' ').map((w) => [norm(w), w]));
// 4.12.154: «APELLIDOS, NOMBRE» (como exportan el ERP, la nómina y los directorios: «PEREZ HERNANDEZ, JOSE») sale en orden
// natural («José Pérez Hernández»; antes «Pérez Hernández, José» en el escritorio, la tarjeta y el globo). Sólo con una coma,
// letras de los dos lados, 1–3 palabras antes y 1–2 después; un área tras la coma («Ana López, Ventas») no se voltea.
const AREAS_NOMBRE = new Set(['ventas', 'compras', 'cedis', 'almacen', 'logistica', 'sistemas', 'admin', 'administracion', 'gerencia',
  'direccion', 'director', 'directora', 'gerente', 'contabilidad', 'cobranza', 'credito', 'marketing', 'mercadotecnia', 'finanzas',
  'rh', 'recursos humanos', 'ti', 'soporte', 'operaciones', 'producto', 'jr', 'sr', 'ing', 'lic', 'mtro', 'mtra', 'dr', 'dra']);
// 4.12.156: los conectores («de», «la», «del», «los»…) no cuentan en ese límite: «GARCIA DE LA ROSA, MARIA DEL CARMEN» →
// «María del Carmen García de la Rosa» (antes se quedaba volteado por tener 4 palabras antes de la coma).
const palabrasNombre = (t) => t.split(' ').filter((w) => !CONECTORES.has(norm(w))).length;
function ordenNatural(n) {
  const m = /^([\p{L}'’-]+(?: [\p{L}'’-]+){0,6}) ?, ?([\p{L}'’-]+(?: [\p{L}'’-]+){0,4})$/u.exec(n);
  if (!m) return n;
  const a = palabrasNombre(m[1]), b = palabrasNombre(m[2]);
  return a >= 1 && a <= 3 && b >= 1 && b <= 2 && !AREAS_NOMBRE.has(norm(m[2]).toLowerCase().replace(/\.$/, '')) ? `${m[2]} ${m[1]}` : n;
}
export function nombrePersona(p) {
  // 4.18.2: relleno del ERP/Sheets («N/A», «-», «0», «???», «Sin nombre», «Por asignar», «Desconocido», «TBD», «XXX») no es
  // nombre: se usa el correo (antes el globo y la tarjeta decían «N/A» o «Sin Asignar»).
  // 4.19.29: el nombre que es un correo («juan.perez@acteck.com», como deja `perfiles.nombre` el alta por correo) se lee como
  // correo (antes «Juan.Pérez@acteck.Com» en el escritorio, el globo y la tarjeta); «Ana López <ana@acteck.com>» deja el nombre.
  let n = unirTexto(p?.nombre).replace(/\s+/g, ' ').replace(/\s*<[^<>\s@]+@[^<>\s]+>$/, '').trim();
  const correoNombre = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(n) ? n : ''; if (correoNombre) n = '';
  n = ordenNatural(n);
  const clave = /[1-9]/.test(n) && !/\p{L}/u.test(n) ? n : ''; // un número de empleado («123») queda si no hay correo
  if (!/\p{L}/u.test(n) || /^\s*(?:n\s*\/\s*a|n\.\s*a\.?|s\s*\/\s*n|sin\s+(?:nombre|asignar|asignad[oa]|dato|datos|info)|no\s+asignad[oa]|por\s+asignar|desconocid[oa]|ningun[oa]?|tbd|x{2,})\s*\.?\s*$/i.test(n)) n = '';
  if (n && /\p{L}/u.test(n) && (!/\p{Ll}/u.test(n) || !/\p{Lu}/u.test(n))) {
    // 4.12.89: también tras guion o apóstrofo («ANA-MARÍA O'NEIL» → «Ana-María O'Neil»; antes «Ana-maría O'neil»).
    // 4.12.107: signos al inicio («(», comillas, ««») se apartan como en `nombreCiudad()`: «(JP)» → «(JP)» (sigla sin vocal),
    // «"LA JEFA"» → «"La Jefa"» y «luis.garcía» → «Luis.García» (antes «(jp)», «"la Jefa"», «Luis.garcía»).
    return n.split(' ').map((w, i) => {
      const [, a, c, p] = /^([("«'“¿¡[]*)(.*?)([.,;:)"»'”\]]*)$/u.exec(w);
      if (a.includes('(') && /^\p{Lu}{2,4}$/u.test(c) && !/[AEIOUÁÉÍÓÚ]/u.test(c)) return w;
      if (i > 0 && esRomano(c)) return a + c.toUpperCase() + p; // 4.12.194: «JUAN PABLO II» → «Juan Pablo II» (antes «Ii»)
      return a + (i > 0 && !a && CONECTORES.has(norm(c)) ? c.toLocaleLowerCase('es-MX')
        : c.toLocaleLowerCase('es-MX').replace(/(^|[-'’./])(\p{L})/gu, (_, s, l) => s + l.toLocaleUpperCase('es-MX'))
          .replace(/\p{L}+/gu, (s) => (/[áéíóú]/i.test(s) ? s : ACENTOS_NOMBRE[norm(s)] || s))) + p;
    }).join(' ');
  }
  if (n) return n;
  // 4.12.155: una inicial suelta lleva punto («j.perez@» → «J. Pérez», antes «J Pérez»); los números se quedan («ana2» distingue
  // a dos Anas).
  const e = (unirTexto(p?.email) || correoNombre).split('@')[0].split(/[._\-+\s]+/).filter((w) => /\p{L}/u.test(w))
    .map((w) => w.charAt(0).toLocaleUpperCase('es-MX') + w.slice(1).toLocaleLowerCase('es-MX') + (/^\p{L}$/u.test(w) ? '.' : ''))
    // 4.12.153: el nombre sacado del correo también recupera acentos comunes («jose.perez@» → «José Pérez»; antes «Jose Perez»).
    .map((w) => (/[áéíóúñ]/i.test(w) ? w : ACENTOS_NOMBRE[norm(w)] || w)).join(' ');
  return e || clave || 'Persona';
}
// Nombre de la tienda (4.7.39): «Pcel · Centro»; sin nombre de cuenta usa la clave, sin sucursal sólo la cuenta,
// sin nada «Tienda». Es también la llave con que la tarjeta encuentra la tienda tocada (antes «Pcel · null» y la
// tarjeta salía vacía porque el edificio se titulaba «Pcel»).
// 4.12.33: la sucursal que llega toda en mayúsculas («CIUDAD JUAREZ», «PLAZA DEL SOL») sale legible con `nombreSucursal()`
// («Ciudad Juárez», «Plaza del Sol»); antes la tarjeta, el globo y el pensamiento decían «CT Internacional · HERMOSILLO».
// 4.19.15: nombre de cuenta de relleno del catálogo («N/A», «-», «Sin nombre», «Sin asignar») cae a la clave de la cuenta
// (antes la tienda se titulaba «N/A · Hermosillo» y la leyenda decía «N/A»). Mismo criterio en la leyenda y en `construirModelo()`.
export function nombreTienda(t) {
  // 4.19.25: clave de cuenta de relleno («N/A», «-», «S/N») tampoco sale: queda la sucursal sola (antes «N/A · Centro»).
  return unirTexto(sinRelleno(t?.nombreCuenta) || sinRelleno(t?.cuenta), nombreSucursal(t?.sucursal)) || 'Tienda';
}
// Sucursal legible (4.12.33): sólo toca la que viene TODA en mayúsculas (una ya escrita «Galerías GDL» se respeta). Cada palabra
// como `nombreCiudad()` (acentos conocidos, conectores en minúscula) salvo siglas: palabras cortas sin vocal («CT», «GDL», «MTY»),
// con número («GDL1») o con punto («S.A.») quedan tal cual. CDMX entera se abrevia. Lo que no es texto/número → ''.
// 4.12.194: número romano de 2+ letras (II–XXXIX) tras la primera palabra se queda en mayúsculas en personas y sucursales
// («JUAN PABLO II», «PLAZA LOMAS III»); una letra suelta («I», «V», «X») no, porque también es inicial o conector.
function esRomano(c) { return typeof c === 'string' && c.length >= 2 && /^X{0,3}(?:IX|IV|VI{0,3}|I{1,3})$/i.test(c); }
const ABREV_SUC = new Set(['SUC', 'AV', 'AVE', 'BLVD', 'COL', 'FRACC', 'PROL', 'ESQ', 'LOC', 'PZA', 'PLZ', 'CTO', 'NO', 'NUM', 'KM']);
// 4.18.6: relleno del ERP/Sheets como sucursal («N/A», «-», «0», «???», «S/N», «Sin sucursal», «XXX») sale vacío: la tienda se
// titula sólo con la cuenta («Pcel»; antes «Pcel · N/A» / «Pcel · Sin Sucursal»). Un número de tienda («12») se queda.
const RELLENO_SUC = /^\s*(?:n\s*\/\s*a|n\.?\s*a\.?|s\s*\/\s*n|sin\s+(?:sucursal|contenedor|nombre|asignar|asignad[oa]|dato|datos|info|tienda|folio|cliente|po|oc|proveedor|gu[ií]a|rastreo|paqueter[ií]a|transportista)|no\s+asignad[oa]|por\s+asignar|desconocid[oa]|ningun[oa]?|tbd|x{2,})\s*\.?\s*$/i;
// 4.19.11: título de la tarjeta del contenedor (puerto, barco, misiones, bitácora): «Contenedor MSCU123» o sólo «Contenedor»
// si el id es relleno del ERP/Sheets («N/A», «S/N», «-», «Sin contenedor») o vacío (antes «Contenedor N/A»).
// 4.19.12: título de reunión o viaje de relleno del ERP/calendario («N/A», «-», «???», «Sin título», «Sin asunto», «(sin asunto)»,
// «Untitled», «Por definir») → la omisión. Antes la sala de juntas, las misiones y el globo de la persona decían «09:00 · N/A» / «en reunión: Sin título».
const RELLENO_TITULO = /^\s*\(?\s*(?:sin\s+(?:t[ií]tulo|asunto|nombre|descripci[oó]n)|untitled|no\s+title|por\s+definir|n\s*\/\s*d)\s*\)?\s*\.?\s*$/i;
export function tituloReunion(v, omision = 'Reunión') { const t = sinRelleno(v); return !t || RELLENO_TITULO.test(t) ? omision : t; }
// 4.19.13: título de tarea de la agenda para el globo de la persona («ahora: …»): relleno («N/A», «-», «???», «Sin título»,
// «Sin asunto», «Untitled», «Por definir») → '' (antes «ahora: Sin título» tapaba los pendientes del día).
export function tituloTarea(v) { return tituloReunion(v, ''); }
// 4.19.14: nombre de vendedor limpio o '' si es relleno del ERP/Sheets («N/A», «-», «S/N», «Sin vendedor», «Sin agente», «Vacante»,
// «Por asignar», «No asignado»…). Antes el mayorista usaba /^(SIN|N\/?A|-)/ y tiraba nombres reales («Natalia», «Nancy», «Sinforoso»),
// y el ERP no filtraba nada (salía un coche «N/A» / «Sin Vendedor»).
const RELLENO_VENDEDOR = /^\s*(?:sin\s+(?:vendedor|agente|ejecutivo|representante|asesor)(?:\s+asignad[oa])?|vendedor\s+no\s+asignado|vacante|por\s+definir|n\s*\/\s*d|no\s+aplica)\s*\.?\s*$/i;
export function nombreVendedor(v) { const t = sinRelleno(v); return !t || RELLENO_VENDEDOR.test(t) ? '' : t; }
export function tituloContenedor(id) { const k = sinRelleno(id); return k ? `Contenedor ${k}` : 'Contenedor'; }
// 4.19.3: lo mismo para folios y clientes: texto limpio o '' si es relleno (sin letras ni dígitos 1–9, o `RELLENO_SUC`).
function sinRelleno(v) { const t = unirTexto(v).replace(/\s+/g, ' '); return !t || (!/\p{L}/u.test(t) && !/[1-9]/.test(t)) || RELLENO_SUC.test(t) ? '' : t; }
export function nombreSucursal(s) {
  const t = unirTexto(s).replace(/\s+/g, ' '); if (!t) return t;
  if ((!/\p{L}/u.test(t) && !/[1-9]/.test(t)) || RELLENO_SUC.test(t)) return '';
  if (!/\p{L}/u.test(t) || /\p{Ll}/u.test(t)) return t;
  if (/^(CIUDAD|CD\.?) DE MEXICO$|^CDMX$/.test(norm(t))) return 'CDMX';
  // 4.12.85: abreviaturas del ERP como `nombreCiudad()` («PLAZA CD. JUAREZ» → «Plaza Ciudad Juárez», «PLAZA GRAL.ESCOBEDO» →
  // «Plaza General Escobedo», «SN PEDRO» → «San Pedro»); sólo si les sigue otra palabra (un «CD» suelto al final sigue como sigla).
  // 4.19.30: «EDO. MEX.», «EDO MEX», «EDOMEX», «EDO. DE MEX.» como palabra = Estado de México (antes «Estado MEX. Toluca»,
  // «Edomex Toluca»), como ya lo leía `nombreCiudad()`.
  const ws = t.replace(/(^|[\s,])(?:EDO\.?\s*(?:DE\s+)?|EDO)MEX(?:ICO)?\.?(?=[\s,]|$)/g, '$1EDO. DE MEXICO')
    .replace(/(^|\s)(CD|GRAL|STA|STO|PTO|EDO|SUC|AV|COL|BLVD)\.(?=\p{L})/gu, '$1$2. ').split(/(\s+|[-_/])/);
  return ws.map((w, i) => {
    const ab = ABREV_CIUDAD[w.replace(/\.$/, '')]; if (ab && /\p{L}/u.test(ws[i + 2] || '') && ws[i + 1] !== '-') return ab;
    // 4.12.88: abreviaturas de domicilio del ERP en minúscula («PCEL SUC. ZAPOPAN» → «Pcel Suc. Zapopan», «AV.», «BLVD», «COL.»,
    // «KM» → «km»); antes «SUC.» y «BLVD» se quedaban en mayúsculas. «NO»/«NUM» sólo con punto (sin él, «NO» es palabra).
    const sa = /^(\p{Lu}+)(\.?)$/u.exec(w); if (sa && ABREV_SUC.has(sa[1]) && (sa[2] || !/^(NO|NUM)$/.test(sa[1]))) return sa[1] === 'KM' ? `km${sa[2]}` : sa[1].charAt(0) + sa[1].slice(1).toLowerCase() + sa[2];
    // 4.12.102: paréntesis, comillas y coma alrededor de la palabra se apartan («LIVERPOOL (PERISUR)» → «Liverpool (Perisur)»,
    // antes «(perisur)»; «(GDL)» sigue sigla; «MERIDA,» → «Mérida,»). «_» y «/» separan palabras («CYBERPUERTA_GDL»).
    const [, a, c, z] = /^([("«'“¿¡[]*)(.*?)([),;:"»'”\]]*)$/u.exec(w);
    if (!/\p{L}/u.test(c) || /[\d.]/.test(c) || (c.length <= 4 && !/[AEIOUÁÉÍÓÚ]/.test(c)) || (i > 0 && esRomano(c))) return w;
    const k = norm(c); return a + (ACENTOS[k] || (i > 0 && CONECTORES.has(k) ? c.toLowerCase() : c.charAt(0) + c.slice(1).toLowerCase())) + z;
  }).join('');
}
// Leyenda de cuentas (4.7.40): una entrada por cuenta (antes se repetía si el nombre venía con espacios distintos
// y la clave chocaba en React; un nombre con «|» se partía y una cuenta nula decía «null»). Salta distritos/tiendas nulos.
// 4.12.52: la misma cuenta con distintas mayúsculas («PCEL» / «Pcel») es una sola entrada, como su color (`colorCuenta()`);
// si la primera tienda no traía nombre de cuenta, toma el de la siguiente que sí (antes la leyenda decía la clave «PCEL»).
export function leyendaCuentas(distritos) {
  const out = new Map();
  for (const d of comoLista(distritos)) for (const t of comoLista(d?.tiendas)) {
    const c = unirTexto(t?.cuenta), k = c.toLowerCase(); if (!c) continue;
    const n = sinRelleno(t.nombreCuenta), ya = out.get(k); // 4.19.15: «N/A» / «Sin nombre» no gana a la clave
    if (!ya) out.set(k, { cuenta: c, nombre: n || c }); else if (n && ya.nombre === ya.cuenta) ya.nombre = n;
  }
  return [...out.values()];
}
// A dónde va el vendedor (4.7.37): «va a Cliente (Guadalajara)»; sin cliente «va a Guadalajara»; sin nada, vacío.
// 4.19.3: cliente de relleno («N/A», «-», «Sin cliente», «Por asignar») cuenta como sin cliente (antes «va a N/A (Guadalajara)»).
export function vaA(parada) {
  const cl = sinRelleno(parada?.cliente), ci = parada?.ciudad ? nombreCiudad(parada.ciudad) : '';
  return cl && ci ? `va a ${cl} (${ci})` : cl || ci ? `va a ${cl || ci}` : '';
}
// Porcentaje legible (4.7.24): entero redondeado con miles es-MX («1,250 %»), `signo` antepone «+» a los positivos
// (sell out vs mes anterior) y lo ilegible (null, NaN, texto basura) dice «—» en vez de «NaN %» o «null %».
const ETIQUETA_PCT = /^\s*(?:%|(?:pct|porc(?:entaje)?|avance|cumplimiento|logro|alcance|progreso|ocupaci[oó]n|cobertura|margen|cuota|meta|vencid[ao]|total)\b\.?)\s*[:=]?\s*(?=[-+(]?\s*\d|[<>≤≥]\s*=?\s*\d)/i;
export function porcentaje(v, op) { // 4.7.62: opciones null o que no son objeto → sin signo (antes lanzaba error)
  const signo = !!(op && typeof op === 'object' && op.signo);
  // 4.7.55: texto con comas, espacios o «%» («1,250», « 45 %») se lee (antes «—»).
  // 4.7.72: sólo número o texto; una lista u objeto → «—» (antes `[]` salía «0 %»).
  if (v == null || v === '' || (typeof v !== 'number' && typeof v !== 'string')) return '—';
  // 4.12.90: negativo contable entre paréntesis («(12 %)», «(3.5)», como `numero()`) se lee negativo (antes «—»).
  // 4.12.129: también «12 por cien», «12 porc.» y en inglés «12 percent» / «12 per cent» (reportes y CSV en inglés; antes «—»).
  // 4.12.126: «12 por ciento», «12 porciento», «12.5 pct» (como lo escriben en una hoja o un correo) se leen (antes «—»).
  // 4.12.179: aparta la etiqueta al inicio («Avance: 45 %», «Cumplimiento 80%», «% = 12», «Pct. 12», «Ocupación 70 %») y el
  // complemento tras el «%» («80 % de la cuota», «45 % del total», «12 % vs meta»); antes «—» en tarjetas y capas.
  // 4.12.184: «％» de ancho completo y «٪» arábigo (hojas copiadas de proveedores de Asia) valen «%»; y «5 pp», «5 p.p.»,
  // «5 puntos porcentuales» (diferencias de cuota/margen) se leen como el porcentaje (antes «—»).
  if (typeof v === 'string') v = v.replace(/[\uFF05\u066A]/g, '%').replace(TOLERANCIA, '$1'); // 4.12.197: «12 % ± 2» → 12 %
  if (typeof v === 'string') v = v.replace(ETIQUETA_PCT, '').replace(/(\d\s*%)\s*(?:de|del|vs\.?|sobre|contra)\s+[^\d%]*$/i, '$1');
  // 4.12.190: comparadores al inicio («>80%», «≥ 80 %», «más de 80 %», «arriba de 90%», «menos de 5 %») y marcas de nota al
  // final («45%*», «45 %†») se apartan y queda el número (antes «—»); «<1%» / «menos de 1 %» dicen «<1 %», no «1 %».
  if (typeof v === 'string') {
    v = v.replace(/(\d\s*%?)\s*[*†‡]+\s*$/, '$1');
    // 4.12.198: nota entre paréntesis o corchetes tras el número («45 % (est.)», «80% (meta 90 %)», «12 % [aprox.]») se aparta
    // (antes «—»); el negativo contable «(12 %)» no cambia porque no trae número antes del paréntesis.
    v = v.replace(/(\d\s*%?)\s*(?:\([^()]*\)|\[[^\[\]]*\])\s*[*†‡]*\s*$/, '$1');
    const c = /^\s*(?:(>=?|≥|m[aá]s\s+de|mayor\s+(?:a|que)|arriba\s+de|over)|(<=?|≤|menos\s+de|menor\s+(?:a|que)|debajo\s+de|under))\s*(?=[+(]?\s*\d)/i.exec(v);
    if (c) {
      v = v.slice(c[0].length);
      const n = textoNum(v, /[\s,%]/g);
      if (c[2] && n > 0 && n <= 1) return `${signo ? '+' : ''}<1 %`;
    }
  }
  // 4.12.183: una razón («80 de 100», «8/10», «3 de 4 tiendas», «45 of 60», «12 sobre 15») se lee como su porcentaje (antes «—»);
  // denominador 0, negativo o ilegible → «—».
  if (typeof v === 'string') {
    const r = /^\s*(\(?[-+−]?\s*[\d.,]+\)?)\s*(?:\/|\bde\b|\bof\b|\bsobre\b)\s*([\d.,]+)(?:\s+[a-záéíóúñü.\s]*)?\s*$/i.exec(v);
    if (r) { const a = textoNum(r[1], /[\s,]/g), b = textoNum(r[2], /[\s,]/g); v = Number.isFinite(a) && b > 0 ? (a / b) * 100 : NaN; }
  }
  const crudo = typeof v === 'string' ? textoNum(v.replace(/(\d)\s*(?:por\s?ciento|por\s?cien|porc\.?|per\s?cent|pct\.?|p\.?\s?p\.?|puntos?\s+porcentual(?:es)?)\s*(\)?)\s*$/i, '$1$2'), /[\s,%]/g) : v;
  const k = Math.round(crudo); if (!Number.isFinite(k)) return '—';
  // 4.12.147: un positivo chico que redondea a 0 (0.3 % del inventario, 0.4 % de la cuota) dice «<1 %», no «0 %» como si no hubiera nada.
  if (k === 0 && crudo > 0) return `${signo ? '+' : ''}<1 %`;
  // 4.15.20: casi completo (99.5 % – 99.99 %) dice «>99 %», no «100 %» como si la cuota o la meta ya estuvieran cumplidas.
  if (k === 100 && crudo < 100) return `${signo ? '+' : ''}>99 %`;
  const z = k === 0 ? 0 : k; return `${signo && z > 0 ? '+' : ''}${z.toLocaleString('es-MX')} %`;
}
// DSO de la cartera (4.7.26): días redondeados en singular/plural con miles es-MX («DSO 45 días», «DSO 1 día»);
// 0, negativo o ilegible no pone texto (antes «DSO 45.678 d» / «DSO 0 d» en el aviso de cartera del panel).
// Antigüedad en días (4.7.28): «hoy» (0 o futuro), «ayer», «hace 1,200 d» con miles es-MX y redondeada (antes «hace 1200 d»,
// «hace 2.6 d»); ilegible → ''. Bitácora (camiones/arribos) y tarjeta del camión.
const DIAS_CENTINELA = 7305; // 4.18.5: 20 años; más es un centinela, no un plazo ni una antigüedad
export function haceDias(v) {
  // 4.7.77: con `leeNum()`: texto en blanco (« ») y listas (`[]`) ya no dicen «hoy».
  // 4.12.119: antigüedad ya escrita como pasado («hace 3 días», «3 días atrás», «desde hace 2 semanas», «2 meses de antigüedad»,
  // «hace una semana») se lee como la cantidad (antes sin texto). Sólo aquí: en `faltanDias()` / ETAs «hace» no es un plazo.
  // 4.12.120: «ayer» = 1, «antier»/«anteayer»/«antes de ayer» = 2 y lo que aún no pasa («mañana», «pasado mañana») = «hoy», como
  // un número futuro (antes sin texto; «mañana» se habría leído como 1 día atrás = «ayer»).
  if (typeof v === 'string') v = plazoEsp(v); // 4.12.200: «yesterday», «3 days ago», «in 2 weeks», «hoy mismo»
  if (typeof v === 'string') {
    const t = v.trim().replace(/\.$/, '').toLowerCase();
    if (t === 'ayer') return 'ayer'; if (/^(?:antier|anteayer|antes\s+de\s+ayer)$/.test(t)) return 'hace 2 d';
    if (/^(?:pasado\s+)?ma[ñn]ana$/.test(t) || FUTURO_REL.test(t)) return 'hoy'; // 4.12.149: «la próxima semana» aún no pasa
    // 4.12.151: un plazo escrito a futuro («en 3 días», «dentro de 2 semanas», «faltan 5 días», «llega en 4 d») aún no pasa: «hoy»
    // como un número futuro (antes «hace 3 d», leído como antigüedad).
    if (/^(?:(?:a[uú]n|todav[ií]a)\s+)?(?:(?:llega|sale)\s+en|dentro\s+de|faltan?|(?:(?:le|les|nos|me)\s+)?(?:quedan?|restan?)|en)\s+\S/.test(t)) return 'hoy';
  }
  if (typeof v === 'string') v = v.replace(/^\s*(?:desde\s+)?hace\s+(?=\S)/i, '').replace(/\s+(?:atr[aá]s|de\s+antig[uü]edad)\.?\s*$/i, '');
  const n = leeDias(v); if (n == null) return ''; const k = Math.round(n);
  // 4.18.5: más de 20 años (7,305 d: centinelas 9999, 99999, 365000) es relleno del ERP/hoja, no una antigüedad: vacío
  // (antes «hace 27 años» / «hace 1,000 años» en la bitácora y la tarjeta del camión), como `fechaCorta()` con sus fechas.
  if (k > DIAS_CENTINELA) return '';
  // 4.12.59: desde 60 días en meses y desde 365 en años («hace 3 meses», «hace 1 año»; antes «hace 1,200 d»).
  if (k <= 0) return 'hoy'; if (k === 1) return 'ayer';
  if (k < 60) return `hace ${k} d`;
  if (k < 365) return `hace ${Math.min(11, Math.round(k / 30.4))} meses`;
  const a = Math.floor(k / 365); return `hace ${a.toLocaleString('es-MX')} año${a === 1 ? '' : 's'}`;
}
// Lo que falta para una fecha futura (4.12.61), gemelo de `haceDias()`: «hoy» (0 o pasado), «mañana», «en N d», desde 60 días
// «en N meses» y desde 365 «en N año(s)». Antes la tarjeta del camión fechado adelante decía «en 1,200 d». Ilegible → ''.
export function faltanDias(v) {
  // 4.12.199: lo que ya pasó («ayer», «antier», «hace 3 días», «3 días atrás», «desde hace 2 semanas») = «hoy», como un número
  // pasado; gemelo de `haceDias()`, que ya trata lo futuro como «hoy». Antes sin texto.
  if (typeof v === 'string') v = plazoEsp(v); // 4.12.200: «tomorrow», «in 3 days», «3 days ago», «un par de días»
  if (typeof v === 'string') {
    const t = v.trim().replace(/\.$/, '').toLowerCase();
    if (/^(?:ayer|antier|anteayer|antes\s+de\s+ayer)$/.test(t)) return 'hoy';
    if (/^(?:desde\s+)?hace\s+\S/.test(t) || /\S\s+(?:atr[aá]s|de\s+antig[uü]edad)$/.test(t)) return haceDias(v) ? 'hoy' : '';
  }
  const n = leeDias(v); if (n == null) return ''; const k = Math.round(n);
  if (k > DIAS_CENTINELA) return ''; // 4.18.5: «en 27 años» / «en 273 años» de un centinela → vacío, como `haceDias()`
  if (k <= 0) return 'hoy'; if (k === 1) return 'mañana';
  if (k < 60) return `en ${k} d`;
  if (k < 365) return `en ${Math.min(11, Math.round(k / 30.4))} meses`;
  const a = Math.floor(k / 365); return `en ${a.toLocaleString('es-MX')} año${a === 1 ? '' : 's'}`;
}
// Semáforo de la cartera vencida como la tarjeta «Cartera» de Inicio (4.12.17): sin vencido verde; con vencido rojo si pasa
// 15 % del saldo y ámbar si no. Sin % legible (saldo 0, ilegible) queda rojo, como antes. Antes cualquier peso vencido era rojo.
export function tonoCartera(vencido, pctVencido) {
  if (!(numero(vencido) > 0)) return 'verde';
  const p = typeof pctVencido === 'number' || typeof pctVencido === 'string' ? leePct(pctVencido) : null;
  return p != null && Number.isFinite(p) && p <= 15 ? 'ambar' : 'rojo';
}
// Tono de la cartera de una cuenta ({ vencido, saldo }) con `tonoCartera()` (4.12.25): el % sale del saldo de esa cuenta.
// Lo usan las banderas de la tienda y el banco en la escena para que pinten igual que su tarjeta.
export function tonoCarteraCuenta(c) {
  const v = numero(c?.vencido), s = numero(c?.saldo);
  return tonoCartera(v, v > 0 && s > 0 ? (v / s) * 100 : null);
}
// 4.12.196: pagos vencidos en texto con unidad o etiqueta («2 pagos», «3 vencidos», «Pagos: 1») y `true` cuentan (antes 0:
// el banco salía verde con pagos vencidos); «ninguno», «0» o vacío no.
const pagosVencidosNum = (v) => {
  if (v === true) return 1;
  const n = numero(v); if (n > 0) return n;
  const m = typeof v === 'string' && /^\s*(?:[\p{L} ]+[:=]\s*)?(\d+)(?!\s*[%.,]\d)/u.exec(v);
  return m ? Number(m[1]) : 0;
};
// Tono del banco (4.12.25): un pago vencido manda rojo; si no, la cartera con el semáforo de Inicio.
export function tonoBanco(b) {
  if (!b || typeof b !== 'object') return 'verde';
  return pagosVencidosNum(b.pagosVencidos) > 0 ? 'rojo' : tonoCartera(b.carteraVencida, b.pctVencido);
}
// Semáforo de «Ventas del mes» como la barra de cuota de Inicio (`toneCuota` / `BarraCuotaM`, 4.12.18): ≥ 100 % verde, 85–99 %
// sin tono (la barra usa el acento, como el azul de Inicio), 60–84 % ámbar y < 60 % rojo. Antes 80–99 % ámbar y < 80 % rojo:
// 70 % salía rojo (Inicio: naranja) y 90 % ámbar (Inicio: en camino). Sin % legible → sin tono.
export function tonoCuota(pct) {
  const p = typeof pct === 'number' || typeof pct === 'string' ? leePct(pct) : null;
  if (p == null || !Number.isFinite(p)) return null;
  return p >= 100 ? 'verde' : p >= 85 ? null : p >= 60 ? 'ambar' : 'rojo';
}
// Semáforo de «tiendas que vendieron este mes» (4.12.19), uno solo para la tira de la cadena, sus cintas por ciudad y la tarjeta
// de la ciudad: < 40 % rojo, < 70 % ámbar, si no verde. Antes la tarjeta usaba 60 % / 30 %: una ciudad con 50 % de tiendas
// activas salía verde en la tarjeta y ámbar en la cadena. Sin tiendas (o conteo ilegible) → null.
export function tonoActivas(activas, total) {
  const t = leeNum(total), a = leeNum(activas);
  if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(a)) return null;
  const r = Math.max(0, a) / t;
  return r < 0.4 ? 'rojo' : r < 0.7 ? 'ambar' : 'verde';
}
// 4.12.169: un DSO que ya trae el prefijo («DSO 45», «DSO: 45 d», «dso=45») se lee como la cantidad (antes sin texto).
export function dsoTexto(v) {
  // 4.12.177: también aparta «Días: 45», «Plazo 45», «Días de cobro = 45», «Días cartera: 45» (antes sin DSO).
  // 4.12.191: nota entre paréntesis al final («45 (meta 40)», «45 días (prom.)») y «promedio» / «prom.» se apartan, y si no es
  // número de días se lee como `leeDias()`: meses, semanas, quincenas y rangos a más tardar («1.5 meses» → 46, «6 semanas» → 42,
  // «45-50 días» / «entre 40 y 50 días» → 50); antes sin DSO en el banco y el aviso de cartera.
  if (typeof v === 'string') {
    v = v.replace(/^\s*(?:dso|d[ií]as?(?:\s+(?:de\s+)?(?:cobr[oa]|cartera|cr[eé]dito))?|plazo(?:\s+(?:de\s+)?(?:cobr[oa]|pago))?)\b\.?\s*[:=]?\s*(?=\S)/i, '');
    v = v.replace(/^\s*(?:prom(?:edio)?)\b\.?\s*[:=]?\s*(?=\S)/i, '').replace(/\s*\([^()]*\)\s*$/, '').replace(/\s+(?:prom(?:edio)?)\.?\s*$/i, '');
  }
  // 4.15.25: un monto («$1,200.50», «MXN 45») no son días, y lo imposible (más de 10 años: centinelas 9999, 99999, «1.2 M»)
  // sale vacío; antes «DSO 9,999 días» en el banco y el aviso de cartera.
  if (typeof v === 'string' && /[$€]|\b(?:mxn|usd|pesos?)\b/i.test(v)) return '';
  let n = numero(v); if (!(n > 0) && typeof v === 'string' && (/\d/.test(v) || NUM_PALABRA.test(v))) n = leeDias(v) ?? NaN; // `numero()` da 0 si no lo lee
  const k = Math.round(n); return Number.isFinite(k) && k > 0 && k <= 3650 ? `DSO ${plural(k, 'día', 'días')}` : '';
}
// Pendientes de la persona (4.7.46): «1 pendiente hoy · 1,200 hechas» con `plural()`; nulo/ilegible cuenta 0
// (antes «undefined pendientes hoy · NaN hechas» y sin miles es-MX). Globo de la persona en la oficina y de viaje.
// 4.7.87: un conteo negativo cuenta 0 (antes «-2 hechas»); son tareas, no pueden ser menos de cero.
// 4.12.172: `conteoTareas()` aparta la etiqueta al inicio («Pendientes: 3», «Pend. 3», «Hechas 5», «Tareas = 2», «Total: 4»),
// la abreviatura al final («3 pend.», «5 hechas.», «2 tareas») y lee el número en palabras («tres», «una»); antes «0 pendientes».
const ETIQUETA_TAREAS = /^\s*(?:pendientes?|pend|hech[ao]s?|terminad[ao]s?|completad[ao]s?|tareas?|total|abiertas?|cerradas?)\b\.?\s*[:=]?\s*(?=\S)/i;
// 4.13.1: «N de M» / «N/M» / «N of M» (avance de tareas) toma la primera cifra; el total M no se suma.
const FRACCION_TAREAS = /^([-+−]?\d[\d,]*(?:\.\d+)?|[a-záéíóúñ]+)\s*(?:\/|\bde\b|\bof\b)\s*\d[\d,]*(?:\.\d+)?\s*(?:pendientes?|pend|hech[ao]s?|tareas?)?\.?$/i;
export function conteoTareas(v) {
  if (typeof v === 'string') {
    // 4.13.2: aparta la nota entre paréntesis/corchetes al final («3 (urgentes)»), «más de» / «+» («más de 10», «10+») y la
    // palabra entre la cifra y el total («3 pendientes de 5»); antes 0.
    let t = v.replace(/\s*[(\[][^()\[\]]*[)\]]\s*$/, '').replace(ETIQUETA_TAREAS, '')
      .replace(/^\s*(?:m[aá]s\s+de|arriba\s+de|over|more\s+than)\s+(?=\S)/i, '')
      // 4.13.3: aproximado al inicio («unas 3», «unos 12», «alrededor de 4», «casi 5», «cerca de 6», «about 3») y el día
      // al final («3 hoy», «2 para hoy», «4 esta semana»); antes 0.
      .replace(/^\s*(?:un[oa]s|alrededor\s+de|cerca\s+de|casi|aprox(?:imadamente)?\.?|about|around|almost)\s+(?=\S)/i, '')
      .replace(/\s+(?:(?:para\s+)?hoy|(?:para\s+)?(?:esta|la)\s+semana|today|this\s+week)\.?\s*$/i, '').replace(/(\d)\s*\+\s*$/, '$1')
      .replace(/^(\S+)\s+(?:pendientes?|pend|hech[ao]s?|tareas?)\.?\s+(?=(?:\/|de|of)\s)/i, '$1 ')
      .replace(/\s*(?:pendientes?|pend|hech[ao]s?|terminad[ao]s?|completad[ao]s?|tareas?)\.?\s*$/i, '').trim();
    const f = t.match(FRACCION_TAREAS); if (f) t = f[1]; // 4.13.1: «3/5», «3 de 5», «3 of 5» → 3 (antes 0)
    const w = PALABRAS_NUM[t.toLowerCase()]; if (w != null && w >= 1) t = String(w);
    v = t;
  }
  const k = numero(v); return Number.isFinite(k) ? Math.max(0, Math.round(k)) : 0; // 4.13.2: tareas enteras («3.7» → 4)
}
// 4.15.21: sin pendientes dice «sin pendientes hoy» (antes «0 pendientes hoy») y «· 0 hechas» ya no se agrega (sólo alarga el
// globo): «3 pendientes hoy», «sin pendientes hoy · 5 hechas».
export function pendientesTexto(pendientes, hechas) {
  const p = conteoTareas(pendientes), h = conteoTareas(hechas);
  const a = p > 0 ? `${plural(p, 'pendiente')} hoy` : 'sin pendientes hoy';
  return h > 0 ? `${a} · ${plural(h, 'hecha')}` : a;
}
// 4.15.22: globo de la persona en la oficina (afuera) y en su escritorio (`dentro`). Antes, con título de reunión o viaje vacío
// salía «en reunión: » / «de viaje: undefined», una actividad de puros espacios ganaba a los pendientes («ahora:   ») y el estado
// sólo contaba escrito exacto (« Reunión » no la mandaba a la sala).
const VACIO_GLOBO = /^(?:null|undefined|nan|n\/a|-+|—)$/i;
function textoGlobo(v) { const t = v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); return VACIO_GLOBO.test(t) ? '' : t; }
export function estadoPresencia(p) {
  return norm(textoGlobo(p?.presencia?.estado)).toLowerCase(); // « Reunión » → 'reunion', 'VIAJE' → 'viaje'
}
export function globoPersona(p, op) { // 4.19.117: opciones null o que no son objeto → como sin opciones (antes lanzaba error)
  if (!p) return '';
  const dentro = !!(op && typeof op === 'object' && op.dentro);
  const e = estadoPresencia(p), tit = textoGlobo(p.presencia?.titulo), act = tituloTarea(textoGlobo(p.actividad));
  const con = (pre) => (tit ? `${pre}: ${tit}` : pre);
  if (!dentro && p.generico) return 'equipo';
  if (!dentro && e === 'reunion') return con('en reunión');
  if (dentro && e === 'viaje') return con('de viaje');
  if (act) return `${dentro ? 'pendiente principal' : 'ahora'}: ${act}`;
  return pendientesTexto(p.pendientes, p.hechas);
}
// Temperatura (4.7.45): «24°» redondeada (0 y bajo cero valen: «-3°»); sin dato o ilegible → '' (antes «NaN° en Guadalajara»).
// 4.12.108: en texto lee la escala al final con «°», «º» (ordinal, como teclean en español) o sin signo y «grados»
// («24 C», «24ºC», «24 grados», «24 °C»); «°F» / «F» / «Fahrenheit» se pasa a Celsius («75 °F» → «24°»; antes salían vacíos).
// 4.12.125: «K» / «Kelvin» (APIs de clima sin `units=metric`) se pasa a Celsius («297.15 K» → «24°»; antes la K se leía
// como miles: «297000°»); Kelvin negativo no existe → ''.
// 4.12.171: aparta la etiqueta al inicio («Temp: 24°C», «Temperatura 24», «Máx 24°», «T=24», «Actual: 24 °C») y con doble
// unidad toma la primera («24°C / 75°F», «24 °C (75 °F)», «24°C | 75°F»); antes salía vacío en el clima de la barra.
const ETIQUETA_TEMP = /^\s*(?:temp(?:eratura)?|t|m[aá]x(?:ima)?|m[ií]n(?:ima)?|actual|ahora|hoy|sensaci[oó]n(?:\s+t[eé]rmica)?)\b\.?\s*[:=]?\s*(?=[-+−]?\s*\d)/i;
// 4.12.192: rangos «18-24 °C», «18 a 24°», «entre 18 y 24 °C», «-5 a -1 °C» → la máxima (como el pronóstico del día);
// descripción separada por coma o punto y coma («24°C, soleado», «Soleado, 24°C») y nota al pie («24°*»); antes salían vacíos.
const RANGO_TEMP = /^\s*(?:entre\s+|de\s+)?([-+−]?\d+(?:[.,]\d+)?)\s*[°º˚]?\s*(?:[-–—]|a|al|y|hasta)\s*([-+−]?\d+(?:[.,]\d+)?)(\s*[^\d]*)$/i;
export function temperaturaTexto(v) {
  let x = v, f = false, kel = false;
  if (typeof v === 'string') {
    // 4.15.11: «℃» / «℉» de un solo carácter (U+2103 / U+2109, APIs y hojas de Asia) y la etiqueta al final («24 °C máx»,
    // «18° mín.», «24 actual»); antes salían vacíos en el clima de la barra.
    v = v.replace(/℃/g, '°C').replace(/℉/g, '°F').replace(/\s+(?:m[aá]x(?:ima)?|m[ií]n(?:ima)?|actual|ahora|hoy)\.?\s*$/i, '');
    v = v.replace(TOLERANCIA, '$1').replace(ETIQUETA_TEMP, '').replace(/\s*[*†‡]+\s*$/, ''); // 4.12.197: «24 °C ± 1» // 4.12.192: nota al pie al final («24°*»)
    const pz = v.split(/\s*;\s*|,\s+/); if (pz.length > 1) v = pz.find((z) => /\d/.test(z)) ?? v; // «Soleado, 24°C»
    const rg = v.match(RANGO_TEMP); if (rg) { const a = leeNum(rg[1]), b = leeNum(rg[2]); if (a != null && b != null) v = `${Math.max(a, b)}${rg[3]}`; }
    const dos = v.split(/\s*[/|(]\s*/); if (dos.length > 1 && /\d/.test(dos[0])) v = dos[0];
    const m = v.trim().match(/^(.*?\d)\s*(?:[°º˚]\s*)?(c|celsius|centígrados|centigrados|f|fahrenheit|k|kelvin|kelvins|grados(?:\s+(c|celsius|centígrados|centigrados|f|fahrenheit|kelvin))?)\.?$/i);
    if (m) { const e = (m[3] || m[2]).toLowerCase(); f = e[0] === 'f'; kel = e[0] === 'k'; x = m[1]; }
    else x = v.replace(/º|˚/g, '°');
  }
  let k = leeNum(x); if (k == null) return ''; if (f) k = (k - 32) * 5 / 9; if (kel) { if (k < 0) return ''; k -= 273.15; }
  // 4.15.24: fuera de lo que se ha medido en la Tierra (−90 °C a 60 °C, con margen) es un centinela del sensor o de la hoja
  // («-9999», «999.9», «-999 °C»): sale vacío en vez de «-9999°» en la barra del clima.
  if (k < -95 || k > 65) return '';
  const r = Math.round(k); return `${r === 0 ? 0 : r}°`;
}
// Piezas (4.7.27): enteras con miles es-MX («1,200 pz»; antes «1,200.5 pz» con decimales y texto «$1,200» sí cuenta);
// ilegible → «0 pz». Globos del contenedor/tarima/tráiler, misión de descarga, bitácora de arribos y globo del puerto.
// 4.12.170: la etiqueta al inicio se aparta («Pz: 12», «Piezas 1,200», «Cant. 12», «Cantidad=12», «Qty: 12», «x12», «× 12»,
// como capturan en hojas y packing lists); antes «0 pz». Sólo si después viene un número.
const ETIQUETA_PIEZAS = /^\s*(?:(?:pz[as]?|pzas|piezas?|pieza|cant|cantidad|qty|quantity|pcs|uds|unidades)\b\.?\s*[:=#]?|[x×])\s*(?=[-+$(]?\s*\d)/i;
const piezasNum = (v) => numero(typeof v === 'string' ? v.replace(ETIQUETA_PIEZAS, '') : v);
export function piezasTexto(v) { return `${(Math.round(piezasNum(v)) + 0).toLocaleString('es-MX')} pz`; } // 4.7.56: -0.4 → «0 pz» (antes «-0 pz»)
// 4.12.67: piezas sólo si hay (> 0 al redondear); 0, negativas o ilegibles → '' para que `unirTexto()` no agregue «· 0 pz».
export const piezasSiHay = (v) => (Math.round(piezasNum(v)) > 0 ? piezasTexto(v) : '');
// 4.12.121: plural en español de la última palabra cuando no se da `varios` (antes siempre + «s»: «2 mess», «2 camións»,
// «2 lápizs»): vocal o sigla → + s («SKUs»); z → ces («lápices»); aguda en -n con tilde la pierde + es («camiones»,
// «andenes», «autobuses»); abreviatura sin vocal igual («pz», «km»); otra consonante + es («meses», «relojes», «vendedores»); s/x tras más de una sílaba se queda («lunes», «tórax»).
const SIN_TILDE = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U' };
// Varias palabras: cada una al plural salvo conectores, adverbios y lo que va tras «de/con/sin/por» («propuesta abierta» →
// «propuestas abiertas», «pedido de cliente detenido» → «pedidos de cliente detenidos», «recién llegado» → «recién llegados»).
const SIN_PLURAL = new Set(['de', 'del', 'con', 'sin', 'por', 'para', 'a', 'al', 'en', 'y', 'o', 'e', 'u', 'el', 'la', 'lo', 'recién', 'muy', 'más', 'menos', 'no']);
const TRAS_DE = new Set(['de', 'del', 'con', 'sin', 'por', 'para', 'a', 'al', 'en']);
export function pluralEs(uno) {
  if (typeof uno !== 'string' || !uno.trim()) return '';
  const ws = uno.split(/(\s+)/);
  if (ws.filter((x) => x.trim()).length > 1) {
    // 4.15.19: nombre propio tras la primera palabra (mayúscula inicial y no sigla) no cambia: «tienda Liverpool» → «tiendas
    // Liverpool» (antes «tiendas Liverpooles»), salvo que todo venga en tipo título («Pedido Detenido» → «Pedidos Detenidos»).
    let prev = '', i = 0; const pal = ws.filter((x) => x.trim()), titulo = pal.every((x) => SIN_PLURAL.has(x.toLowerCase()) || /^\p{Lu}/u.test(x));
    return ws.map((x) => {
      if (!x.trim()) return x; const l = x.toLowerCase(), propio = i++ > 0 && !titulo && /^\p{Lu}/u.test(x) && x !== x.toUpperCase();
      const r = SIN_PLURAL.has(l) || TRAS_DE.has(prev) || propio ? x : pluralPalabra(x); prev = l; return r;
    }).join('');
  }
  return uno.replace(/\S+/, pluralPalabra);
}
// 4.15.18: palabras llanas en -n sin tilde se vuelven esdrújulas al hacer plural y la ganan en la vocal fuerte de la penúltima
// sílaba («examen» → «exámenes», «volumen» → «volúmenes», «orden» → «órdenes», «imagen» → «imágenes»; antes «examenes»).
// Monosílabos («tren», «bien») no cambian; «qu»/«gu» ante e/i no cuentan la «u». Irregulares que mueven el acento, aparte.
const PLURAL_IRREG = { 'régimen': 'regímenes', 'espécimen': 'especímenes', 'carácter': 'caracteres' };
const CON_TILDE = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú' };
function esdrujulaEnN(w) {
  const nucleos = []; let cur = null;
  for (let i = 0; i < w.length; i++) {
    const c = w[i], l = c.toLowerCase();
    const voc = /[aeiouü]/.test(l) && !(l === 'u' && /[qg]/i.test(w[i - 1] || '') && /[ei]/i.test(w[i + 1] || ''));
    if (!voc) { cur = null; continue; }
    if (cur && !(/[aeo]/.test(l) && cur.some((j) => /[aeo]/i.test(w[j])))) cur.push(i);
    else nucleos.push(cur = [i]);
  }
  if (nucleos.length < 2) return null;
  const nu = nucleos[nucleos.length - 2], k = nu.find((j) => /[aeo]/i.test(w[j])) ?? nu[nu.length - 1];
  if (!CON_TILDE[w[k]]) return null;
  return `${w.slice(0, k)}${CON_TILDE[w[k]]}${w.slice(k + 1)}es`;
}
function pluralPalabra(w) {
  const ult = w.slice(-1), May = w === w.toUpperCase() && /[A-ZÑ]/.test(w);
  const irr = PLURAL_IRREG[w.toLocaleLowerCase('es-MX')];
  if (irr) return w[0] === w[0].toLocaleUpperCase('es-MX') && w[0] !== w[0].toLocaleLowerCase('es-MX') ? irr[0].toLocaleUpperCase('es-MX') + irr.slice(1) : irr;
  let p;
  if (!/[aeiouáéíóúü]/i.test(w)) p = w; // abreviatura sin vocal («pz», «km», «kg») no cambia
  else if (May && w.length > 1 && /[SX]$/.test(w)) p = w; // 4.15.19: sigla en S/X igual («CEDIS», «UPS»; antes «CEDISs»)
  else if (May || /[aeiouáéíóúAEIOUÁÉÍÓÚ]$/.test(w) || !/[a-záéíóúüñ]$/i.test(w)) p = `${w}s`;
  else if (/[^aeiou][áéíóú][ns]$/i.test(w)) p = `${w.slice(0, -2)}${SIN_TILDE[w.slice(-2, -1)]}${w.slice(-1)}es`; // «autobuses»; «país» (hiato) cae abajo
  else if (ult === 'z' || ult === 'Z') p = `${w.slice(0, -1)}${ult === 'z' ? 'ces' : 'CES'}`;
  else if (/[sx]$/i.test(w)) p = /[áéíóú]s$/i.test(w) || (w.match(/[aeiouáéíóú]+/gi) || []).length < 2 ? `${w}es` : w;
  else if (/[áéíóú]n$/i.test(w)) p = `${w.slice(0, -2)}${SIN_TILDE[w.slice(-2, -1)]}nes`;
  else if (/[aeiou]n$/.test(w) && !/[áéíóú]/i.test(w) && !/\p{Lu}/u.test(w.slice(1)) && esdrujulaEnN(w)) p = esdrujulaEnN(w);
  // 4.12.134: consonante final rara en español (c, f, g, k, p, t, v, w; préstamos) → + s como pide la RAE («racks», «tickets»,
  // «chats», «robots», «clics», «blocs»); antes «rackes» / «ticketes» / «clices». l, r, n, d, j, y, ch siguen + es.
  else if (/[cfgkptvw]$/i.test(w)) p = `${w}s`;
  else p = `${w}es`;
  return p;
}
export function plural(n, uno, varios) {
  // 4.7.62: palabra que no es texto o vacía → sólo el número (antes «0 undefineds» / «2 null»); `varios` ausente → `pluralEs(uno)`.
  const u = typeof uno === 'string' && uno.trim() ? uno : '', vs = typeof varios === 'string' && varios.trim() ? varios : u ? pluralEs(u) : '';
  // 4.7.55: «1,200» / « 3 » en texto se leen (antes «0 pedidos»); booleanos y basura → 0 (antes true = «1 barco»).
  // 4.12.96: el texto se lee con `leeNum()` (unidad al final, «$», «K»/«mil»): «3 días» / «12 pz» / «1.2 K» → 3 / 12 / 1,200
  // (antes «0 días» / «0 piezas»).
  const k = typeof n === 'string' ? Math.round(leeNum(n) ?? NaN) : typeof n === 'number' ? Math.round(n) : NaN; const v = Number.isFinite(k) ? k + 0 : 0; // 4.7.56: + 0 quita el «-0» (-0.4 → «0 días», antes «-0 días»)
  const w = Math.abs(v) === 1 ? u : vs; return w ? `${v.toLocaleString('es-MX')} ${w}` : v.toLocaleString('es-MX');
}
// Texto con «$», comas de miles o espacios («$1,200», « 2,500 ») se lee como número; ≥ mil millones sale «1.2 B» como el
// `moneyCompact` del dashboard (antes «1000.0 M»). Booleanos y basura → '0'.
export function cifraCorta(v) {
  const n = typeof v === 'string' ? textoNum(v, /[\s$,]/g) : typeof v === 'number' ? v : NaN; if (!Number.isFinite(n)) return '0';
  const a = Math.abs(n); const s = n < 0 && Math.round(a) > 0 ? '-' : '';
  // 4.12.68: los miles de millones con miles es-MX («1,000.0 B»; antes «1000000.0 B» con montos enormes).
  // 4.12.175: desde 100 M (y 100 B) sale entero, como los K desde 10 K: «950 M», «100 M», «1,200 B» (antes «950.0 M» /
  // «1,200.0 B»: el decimal no dice nada a esa escala y alarga la etiqueta). Debajo de 100 sigue con un decimal («15.4 M»).
  if (a >= 99.95e9) return `${s}${Math.round(a / 1e9).toLocaleString('es-MX')} B`;
  if (a >= 999.5e6) return `${s}${(a / 1e9).toFixed(1)} B`;
  if (a >= 99.95e6) return `${s}${Math.round(a / 1e6)} M`;
  if (a >= 999500) return `${s}${(a / 1e6).toFixed(1)} M`;
  // 4.12.148: debajo de 10 K lleva un decimal (1,200 → «1.2 K», 2,500 → «2.5 K»; antes «1 K» / «3 K» perdían casi la mitad);
  // sin «.0» (1,000 → «1 K») y desde 9,950 sigue entero («10 K»).
  if (a >= 9950) return `${s}${Math.round(a / 1e3)} K`;
  if (a >= 999.5) return `${s}${(a / 1e3).toFixed(1).replace(/\.0$/, '')} K`;
  // 4.12.164: un positivo chico que redondea a 0 (residuo de centavos de cartera, 0.4 pz) dice «<1» (pesos «<$1»), como
  // `porcentaje()`; antes «0» / «$0», como si no hubiera nada («cartera vencida $0» en el panel). Negativos chicos y 0 siguen «0».
  if (n > 0 && Math.round(a) === 0) return '<1';
  return `${s}${Math.round(a)}`;
}
export const pesosCorto = (v) => { const c = cifraCorta(v); return c[0] === '-' ? `-$${c.slice(1)}` : c[0] === '<' ? `<$${c.slice(1)}` : `$${c}`; };

// Barra superior tipo recursos (3.90.42): toma la salida de `calcular()` de Inicio (mismos números) y arma los 4 recursos,
// cada uno con el edificio al que lleva al tocarlo. Lo que no venga se omite. Cobertura sin ritmo (NaN/∞) → sin «d» (3.90.86).
// POs en tránsito: número (o texto numérico) > 0, redondeado y en singular para 1; «0», NaN o basura → sin texto (antes «0 POs» / «NaN POs»).
// 4.7.34: conteos en texto con comas/espacios («1,200») se leen (antes «1,200» → sin POs) y salen con miles es-MX y `plural()`
// («1,200 POs»; antes «1200 POs»); cobertura «1,200» en texto también (antes sin días). Basura, booleanos, ≤ 0 → nada.
const leeNum = (v) => { const k = typeof v === 'string' ? textoNum(v, /[\s$,]/g) : typeof v === 'number' ? v : NaN; return Number.isFinite(k) ? k : null; };
// 4.12.104: días escritos en semanas («2 semanas», «1 sem», «1,5 semanas») = ×7 (antes «sin ETA» / vacío en el puerto, los
// barcos, la cadena y «hace N d»); lo demás como `leeNum()`.
const SEMANAS = /^\s*([-+]?\d+(?:[.,]\d+)?)\s*(?:semanas?|sem|sems)\.?\s*$/i;
// 4.12.110: también meses (× 30.4) y años (× 365): «2 meses» → «hace 2 meses», «1 año» → «en 1 año» (antes ilegibles: sin texto).
const MESES_ANIOS = /^\s*([-+]?\d+(?:[.,]\d+)?)\s*(mes(?:es)?|años?|anios?)\.?\s*$/i;
// 4.12.111: cantidad en palabras al inicio («una semana», «un mes», «medio año», «dos semanas», «tres días»; hasta doce) se
// pasa a número antes de leer (antes «sin ETA» / sin texto en el puerto, los barcos, la cadena y la antigüedad).
// 4.12.120: también trece, catorce, quince, veinte, treinta, cuarenta y sesenta («quince días», «treinta días», «veinte minutos»).
const PALABRAS_NUM = { un: 1, una: 1, uno: 1, medio: 0.5, media: 0.5, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, sesenta: 60 };
const NUM_PALABRA = /^\s*(un|una|uno|medio|media|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|veinte|treinta|cuarenta|sesenta)\s+(?=\S)/i;
// 4.12.120: quincenas (× 15): «una quincena», «2 quincenas» (antes «sin ETA» / sin texto).
const QUINCENAS = /^\s*([-+]?\d+(?:[.,]\d+)?)\s*quincenas?\.?\s*$/i;
const FUTURO_REL = /^\s*(?:(?:la|el)\s+)?(?:pr[óo]xim[ao]\s+(?:semana|mes)|(?:semana|mes)\s+que\s+(?:entra|viene))\.?\s*$/i;
// 4.12.200: plazos en inglés (navieras, forwarders, hojas de proveedores) y dos frases en español se pasan a como los lee
// `leeDias()`: «in 3 days», «within 2 weeks», «5 business days», «a week», «tomorrow», «today», «next week», «3 days ago»,
// «hoy mismo», «un par de días» (antes sin texto / «sin ETA»). El español ya legible no cambia.
const PLAZO_INGLES = [
  [/\bhoy\s+mismo\b/gi, 'hoy'], [/\b(?:un|a)\s+(?:par|couple)\s+(?:de|of)\s+(?=\S)/gi, '2 '],
  [/\b(?:the\s+)?day\s+after\s+tomorrow\b/gi, 'pasado mañana'], [/\btomorrow\b/gi, 'mañana'], [/\btoday\b/gi, 'hoy'],
  [/\b(?:the\s+)?day\s+before\s+yesterday\b/gi, 'antier'], [/\byesterday\b/gi, 'ayer'],
  [/\bnext\s+week\b/gi, 'la próxima semana'], [/\bnext\s+month\b/gi, 'el próximo mes'],
  [/^\s*(?:in|within)\s+(?=\S)/i, 'en '], [/\s+ago\.?\s*$/i, ' atrás'],
  [/\ban?\s+(?=(?:day|week|month|year)\b)/gi, '1 '], [/\b(?:business|working|calendar)\s+(?=days?\b)/gi, ''],
  [/\bdays?\b/gi, 'días'], [/\b(?:weeks?|wks?)\b/gi, 'semanas'], [/\bmonths?\b/gi, 'meses'], [/\b(?:years?|yrs?)\b/gi, 'años'], [/\bhours?\b/gi, 'horas'],
];
export const plazoEsp = (v) => typeof v === 'string' ? PLAZO_INGLES.reduce((t, [re, s]) => t.replace(re, s), v) : v;
const leeDias = (v) => {
  if (typeof v !== 'string') return leeNum(v);
  v = plazoEsp(v).replace(TOLERANCIA, '$1'); // 4.12.197: «45 días ± 5» → 45 días
  // 4.12.114: aproximaciones («~5 días», «≈ 3 semanas», «aprox. 10 días», «unos 5 días», «cerca de 4 días», «5 días aprox.») se
  // leen como la cantidad (antes «sin ETA» / sin texto).
  // 4.12.115: plazo con «en», «dentro de», «faltan», «llega en», «sale en» al inicio («en 5 días», «dentro de 2 semanas»,
  // «faltan 3 días») se lee como la cantidad (antes «sin ETA» / sin texto).
  // 4.12.178: etiqueta al inicio («ETA: 5 días», «ETA 5», «Días: 5», «Plazo = 2 semanas», «Tránsito: 20 d») se aparta y
  // «entre 5 y 7 días» es rango como «5-7 días» (antes «sin ETA» / sin texto).
  v = v.replace(/^\s*(?:eta\b\s*[:=]?|(?:d[ií]as|plazo|tr[aá]nsito|tiempo(?:\s+de\s+(?:entrega|tr[aá]nsito))?)\s*[:=])\s*(?=\S)/i, '');
  // 4.12.193: «quedan 3 días», «restan 2 semanas», «le quedan 5 d», «aún faltan 4 días» también son plazo (antes sin texto).
  v = v.replace(/^\s*(?:(?:a[uú]n|todav[ií]a)\s+)?(?:(?:llega|sale)\s+en|dentro\s+de|faltan?|(?:(?:le|les|nos|me)\s+)?(?:quedan?|restan?)|en)\s+(?=\S)/i, '').replace(/^\s*entre\s+(\d+(?:[.,]\d+)?)\s+y\s+(?=\d)/i, '$1-');
  // 4.12.120: días relativos de plazo: «hoy» = 0, «mañana» = 1, «pasado mañana» = 2 (antes «sin ETA»). «Ayer»/«antier» sólo
  // valen como antigüedad (`haceDias()`): en una ETA no son plazo.
  const rel = /^\s*(hoy|ma[ñn]ana|pasado\s+ma[ñn]ana)\.?\s*$/i.exec(v); if (rel) return /^hoy/i.test(rel[1]) ? 0 : /^pasado/i.test(rel[1]) ? 2 : 1;
  // 4.12.149: «la próxima semana», «la semana que entra/viene» = 7 d y «el próximo mes», «el mes que entra/viene» = 30.4 d
  // (antes «sin ETA» / sin texto); «(aprox.)» entre paréntesis al final también se quita.
  const prox = FUTURO_REL.exec(v); if (prox) return /semana/i.test(prox[0]) ? 7 : 30.4;
  v = v.replace(/^\s*(?:~|≈|aprox(?:imadamente|\.)?|unos|unas|cerca\s+de|alrededor\s+de|como)\s*(?=[\d\p{L}])/iu, '').replace(/\s*\(\s*(?:aprox(?:imadamente|\.)?|aprox|~)\s*\)\s*$/i, '').replace(/\s+(?:aprox(?:imadamente|\.)?|aprox)\s*$/i, '');
  // 4.15.17: lo que es de hace o en un rato («un momento», «unos minutos», «un rato», «ahorita», «recién», «just now», «a few
  // minutes») vale 0 días: «hoy» (antes sin texto en la antigüedad y en las ETAs).
  if (/^\s*(?:(?:un|una|a|a\s+few|few|unos\s+pocos|pocos)\s+)?(?:momentos?|rato|ratito|instante|minutos|segundos|moments?|minutes|seconds)\.?\s*$|^\s*(?:ahorita|ahora(?:\s+mismo)?|reci[eé]n|just\s+now|right\s+now|now)\.?\s*$/i.test(v)) return 0;
  const w = NUM_PALABRA.exec(v); if (w) v = `${PALABRAS_NUM[w[1].toLowerCase()]} ${v.slice(w[0].length)}`;
  // 4.12.112: «y medio/a» al final suma media unidad («1 año y medio» = 1.5 años, «2 semanas y media» = 17.5 d).
  const y = /^\s*(\d+)\s+(\S+)\s+y\s+medi[oa]\.?\s*$/i.exec(v); if (y) v = `${Number(y[1]) + 0.5} ${y[2]}`;
  // 4.12.113: rango «3-5 días», «15–20 dias», «3 a 5 semanas» toma el mayor (a más tardar) y horas «48 horas», «24 h», «12 hrs»
  // valen ÷ 24 (antes «sin ETA» / sin texto en el puerto, los barcos, la cadena y la antigüedad).
  const r = /^\s*(\d+(?:[.,]\d+)?)\s*(?:-|–|—|a|al)\s*(\d+(?:[.,]\d+)?)(?=\s*\D|\s*$)/i.exec(v);
  if (r) v = `${Math.max(Number(r[1].replace(',', '.')), Number(r[2].replace(',', '.')))}${v.slice(r[0].length)}`;
  // 4.12.205: plazo compuesto «1 semana y 2 días», «2 semanas 3 días», «1 mes, 5 días», «3 días + 12 h» suma las partes
  // (antes «sin ETA» / sin texto); cada parte debe leerse sola con su unidad.
  const cmp = /^\s*(\d+(?:[.,]\d+)?\s*(?:d[ií]as?|d|semanas?|sem\.?|meses|mes|a[ñn]os?|quincenas?|horas?|hrs?|h))\s*(?:,|\+|\b(?:y|and)\b)?\s*(\d+(?:[.,]\d+)?\s*\p{L}+\.?)\s*$/iu.exec(v);
  if (cmp) { const a = leeDias(cmp[1]), b = leeDias(cmp[2]); if (a != null && b != null && Number.isFinite(a) && Number.isFinite(b)) return a + b; }
  const h = /^\s*([-+]?\d+(?:[.,]\d+)?)\s*(?:horas?|hrs?|h)\.?\s*$/i.exec(v); if (h) return Number(h[1].replace(',', '.')) / 24;
  // 4.15.17: minutos y segundos («5 minutos», «30 min», «45 seg», «10 minutes»; la «m» sola no: puede ser mes) → fracción de día.
  const mi = /^\s*([-+]?\d+(?:[.,]\d+)?)\s*(?:minutos?|mins?|minutes?)\.?\s*$/i.exec(v); if (mi) return Number(mi[1].replace(',', '.')) / 1440;
  const sg = /^\s*([-+]?\d+(?:[.,]\d+)?)\s*(?:segundos?|segs?|seconds?|secs?)\.?\s*$/i.exec(v); if (sg) return Number(sg[1].replace(',', '.')) / 86400;
  const q = QUINCENAS.exec(v); if (q) return Number(q[1].replace(',', '.')) * 15;
  const s = SEMANAS.exec(v); if (s) return Number(s[1].replace(',', '.')) * 7;
  const m = MESES_ANIOS.exec(v); if (m) return Number(m[1].replace(',', '.')) * (m[2][0].toLowerCase() === 'm' ? 30.4 : 365);
  return leeNum(v);
};
// 4.12.46: porcentaje en texto con «%» al final («12 %», «70%») se lee para los semáforos (antes ilegible: cartera roja y cuota sin tono).
const leePct = (v) => leeNum(typeof v === 'string' ? v.replace(/\s*%\s*$/, '') : v);
const posTexto = (p) => { const n = leeNum(p); return n != null && Math.round(n) > 0 ? plural(n, 'PO') : null; };
// 4.7.58: cobertura -0.4 ya no dice «-0 d» (redondea a «0 d») y una negativa (inventario negativo) no da días: sin texto.
// 4.7.83: días de inventario del CEDIS como «Inventario» del dashboard (`dias_inv` null = sin medida: «sin medida de días»).
// Antes `N(null)` daba 0 y el CEDIS decía «0 días» en verde en el globo, la tarjeta, el panel y la cadena. Ilegible o negativo → null.
// 4.12.196: también en semanas o meses («6 semanas» = 42, «1.5 meses» = 46, con `leeDias()`) y con cola «de inventario» /
// «de cobertura» («45 dias de inventario»); antes «sin medida de días» en el globo, la tarjeta, el panel y la cadena.
const COLA_INV = /\s+de\s+(?:inventario|inv\.?|cobertura|stock|existencias?)\.?\s*$/i;
// 4.19.118: SKUs agotados con demanda (`v_vision_inventario_global.skus_agotados`, el renglón «Agotados con demanda» de Inicio).
// null, vacío, ilegible o negativo → null (sin renglón en la tarjeta); texto «12 SKUs» se lee.
// 4.19.122: «Tiendas activas» de la tarjeta de la ciudad sin los «Clientes en …» (reparto de clientes finales, 3.90.56), como los KPIs
// y la cinta de la ciudad (`cintasCiudad`); la venta sí los suma (es venta real en esa ciudad). Si la ciudad sólo tiene reparto, cuenta ésos.
// Pulido: las tiendas que cuenta la tarjeta de una ciudad (sin reparto; si sólo hay reparto, ésas). El KPI «Tiendas» y el tramo
// «Tiendas» de la Cadena sumaban siempre sin reparto: con una ciudad que sólo tiene «Clientes en …» las tarjetas sumaban más que el KPI.
export function tiendasQueCuentan(tiendas) {
  const todas = comoLista(tiendas).filter((t) => t && typeof t === 'object'), reales = todas.filter((t) => !t.reparto);
  return reales.length ? reales : todas;
}
export function tiendasCiudad(tiendas) {
  const todas = comoLista(tiendas).filter((t) => t && typeof t === 'object'), ts = tiendasQueCuentan(todas);
  return { activas: ts.filter((t) => t.vendio).length, total: ts.length, venta: todas.reduce((s, t) => s + numero(t.importe), 0) };
}
// 4.19.138: el globo del piso de la ciudad (hover) y el buscador decían «3 de 5 tiendas vendieron» contando las de reparto
// «Clientes en …» y «6 vendedores» con la lista recortada a 6; la tarjeta y los KPIs ya no. Mismas cuentas que la tarjeta.
export function pisoCiudadTexto(d) {
  const o = d && typeof d === 'object' ? d : {}, { activas, total } = tiendasCiudad(o.tiendas);
  const nv = Math.max(Number.isFinite(numero(o.nVendedores)) ? numero(o.nVendedores) : 0, comoLista(o.vendedores).length);
  return { tiendas: plural(total, 'tienda'), sub: `${activas.toLocaleString('es-MX')} de ${plural(total, 'tienda')} vendieron este mes · ${plural(comoLista(o.cuentas).length, 'cliente')}${nv ? ` · ${plural(nv, 'vendedor', 'vendedores')}` : ''}` };
}
// 4.19.148: el renglón 🏬 de «Hoy en Acteck» («Mérida: 3 de 5 tiendas activas») contaba las tiendas de reparto «Clientes en …»;
// la tarjeta de la ciudad, su globo y los KPIs ya no (4.19.122, 4.19.138). Mismas cuentas que la tarjeta (`tiendasCiudad`).
export function hoyCiudadTexto(d) {
  const { activas, total } = tiendasCiudad(d && typeof d === 'object' ? d.tiendas : null);
  return `${activas.toLocaleString('es-MX')} de ${plural(total, 'tienda activa', 'tiendas activas')}`;
}
// Pulido: los 🏬 de «Hoy en Acteck» eran las 3 primeras de `modelo.distritos`, ordenadas por importe de venta (tamaño del
// cliente), mientras el acceso rápido del minimapa ya ordena por actividad (tiendas activas + camiones llegando). Ahora las mismas
// `n` de `ciudadesTop()` y en su orden; sin actividad no salen. Texto como la tarjeta (`hoyCiudadTexto`).
export function hoyCiudadesFilas(modelo, n = 3) {
  const ds = comoLista(modelo?.distritos).filter(Boolean);
  // 4.20.3: el orden cuenta los camiones llegando pero el texto no; una ciudad arriba sólo por camiones decía «0 de 5 tiendas
  // activas» sin razón visible. Ahora agrega «· N camiones llegando» (como el título del acceso rápido y el pin).
  return ciudadesTop(modelo, n).map((c) => { const d = ds.find((x) => x.ciudad === c.ciudad);
    return { ciudad: c.ciudad, nombre: c.nombre, texto: hoyCiudadTexto(d) + (c.llegando ? ` · ${plural(c.llegando, 'camión', 'camiones')} llegando` : '') }; });
}
// Pulido: los 🏬 de «Hoy en Acteck» salían las 3 con más actividad sin decir cuántas más tenían actividad (👤, 🚢 y 🚩 ya dicen
// «y N más»); con 12 ciudades vendiendo parecía que sólo había 3. Cuenta, con el mismo criterio que `ciudadesTop()`, las que quedan fuera.
export function hoyCiudadesResto(modelo, n = 3) {
  let lim = Math.floor(Number(n)); if (!Number.isFinite(lim) || lim < 0) lim = 3;
  return Math.max(0, ciudadesTop(modelo, 1e9).length - lim);
}
// Pulido: «Hoy en Acteck» listaba personas, barcos, cartera y ciudades pero ningún camión; con sólo camiones en ruta el panel
// quedaba vacío (sin «Sin movimiento registrado hoy», que sí los ve). Los `max` que salieron más recientemente (como
// `enviosDibujados`) sobre TODOS (`camionesEnRuta`: la lista dibujada se recorta), con cliente y destino, y cuántos más (`resto`).
export function hoyCamionesFilas(m, max = 3) {
  let lim = Math.floor(Number(max)); if (!Number.isFinite(lim) || lim < 0) lim = 3;
  const todos = camionesEnRuta(m && typeof m === 'object' ? m : null);
  // Pulido: varios camiones al mismo cliente y destino salían en renglones idénticos («🚚 Liverpool rumbo a Mérida» ×3) y
  // tapaban a los demás. Se agrupan por cliente + destino (en el orden del más reciente), con «· N camiones», y `resto` cuenta
  // los camiones (no los grupos) que quedan fuera.
  // Pulido: un envío con más de 5 días en camino sale ámbar en su tarjeta y en la Cadena («N envíos con más de 5 días en
  // camino»), pero aquí no se notaba. Mismo criterio que `cadenaSuministro` (sólo envíos del Tracking, días desde que salió > 5).
  const hoyIso = m && typeof m === 'object' ? m.hoyIso : null;
  const lento = (c) => !!(c.envio && hoyIso && c.fecha && dias(c.fecha, hoyIso) > 5);
  const grupos = new Map();
  for (const c of enviosDibujados(todos, todos.length)) {
    const cliente = sinRelleno(c.cliente) || 'Cliente', destino = nombreCiudad(c.ciudad), k = `${norm(cliente)}|${destino}`, l = lento(c) ? 1 : 0;
    const g = grupos.get(k); if (g) { g.n += 1; g.lentos += l; } else grupos.set(k, { folio: unirTexto(c.folio), cliente, destino, n: 1, lentos: l });
  }
  const filas = [...grupos.values()].slice(0, lim).map((g, i) => ({
    id: `${g.folio || 'camion'}-${i}`, cliente: g.cliente, n: g.n, lentos: g.lentos,
    texto: `${g.destino ? `rumbo a ${g.destino}` : 'en ruta'}${g.n > 1 ? ` · ${plural(g.n, 'camión', 'camiones')}` : ''}${!g.lentos ? '' : g.n > 1 ? ` · ${g.lentos.toLocaleString('es-MX')} con más de 5 días` : ' · más de 5 días en camino'}`,
  }));
  // Pulido: «🚚 y N camiones más en ruta» no decía si entre ésos había envíos con más de 5 días (la Cadena sí los cuenta todos);
  // con los 3 renglones al día parecía que nada iba atrasado. `restoLentos` = los lentos que quedan fuera de los renglones.
  const lentosTodos = todos.filter((c) => c && lento(c)).length;
  return { filas, resto: Math.max(0, todos.length - filas.reduce((a, f) => a + f.n, 0)), restoLentos: Math.max(0, lentosTodos - filas.reduce((a, f) => a + f.lentos, 0)) };
}
// Pulido: los 🚩 de cartera de «Hoy en Acteck» salían todos, en el orden en que llegó la vista y con la clave cruda («Pcel», «Ct»);
// con muchas cuentas vencidas el panel se alargaba y la más grande podía quedar al final. Ahora la de más vencido primero, máximo
// `max`, con el nombre de la cuenta del dashboard (sin nombre, la clave capitalizada) y cuántas quedan fuera (`resto`).
export function hoyCarteraFilas(cartera, max = 3) {
  const lim = Number.isFinite(numero(max)) && numero(max) >= 0 ? Math.floor(numero(max)) : 3;
  const vencidas = comoLista(cartera).filter((c) => c && typeof c === 'object' && N(c.vencido) > 0)
    .map((c) => ({ cuenta: unirTexto(c.cuenta), nombre: sinRelleno(c.nombre) || unirTexto(c.cuenta).toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase()) || 'Cuenta', vencido: N(c.vencido), dso: c.dso ?? null }))
    .sort((a, b) => b.vencido - a.vencido);
  // Pulido: «🚩 y N cuentas más con cartera vencida» no decía cuánto suman; `restoVencido` = vencido de las que quedan fuera.
  const fuera = vencidas.slice(lim);
  return { filas: vencidas.slice(0, lim), resto: fuera.length, restoVencido: fuera.reduce((a, c) => a + c.vencido, 0) };
}
// Pulido · «Hoy en Acteck» (👤): salían todas las personas con actividad, con la primera palabra del nombre crudo («Lic.»,
// dos «Juan» iguales) y el texto de la tarea aunque estuviera en reunión, mientras su globo decía «en reunión: …». Ahora el
// texto es el del globo de afuera (`globoPersona`, sin «ahora:»), el nombre es el de pila de `nombreCorto` (nombre y apellido si
// se repite), sin genéricos, máximo `max` y «y N más».
// Pulido · etiquetas de los escritorios: decían la primera palabra del nombre crudo («Lic.», «Ing.», dos «Juan»). Mismo criterio
// que «Hoy en Acteck»: nombre de pila de `nombreCorto`, nombre y apellido si el de pila se repite en la oficina.
export function nombresEscritorio(personas) {
  const lista = comoLista(personas).map((p) => { const corto = (p && typeof p === 'object' && nombreCorto(p.nombre)) || ''; return { corto, pila: corto.split(' ')[0] }; });
  const veces = new Map(); for (const f of lista) if (f.pila) veces.set(f.pila, (veces.get(f.pila) || 0) + 1);
  return lista.map((f) => (veces.get(f.pila) > 1 ? f.corto : f.pila));
}
export function hoyPersonasFilas(personas, max = 4) {
  const lim = Number.isFinite(numero(max)) && numero(max) >= 0 ? Math.floor(numero(max)) : 4;
  // Pulido: el nombre se desambigua contra TODA la oficina, como la etiqueta del escritorio (`nombresEscritorio`); antes sólo contra
  // quienes tenían actividad, así que con dos «Juan» (uno sin tarea) el panel decía «Juan» y su escritorio «Juan Pérez».
  const lista = comoLista(personas), nombres = nombresEscritorio(lista);
  const con = lista.map((p, i) => [p, nombres[i]]).filter(([p]) => p && typeof p === 'object' && !p.generico && tituloTarea(textoGlobo(p.actividad)))
    .map(([p, nom]) => ({ id: p.id, nombre: nom || 'Alguien', texto: globoPersona(p).replace(/^ahora:\s*/, ''), reunion: estadoPresencia(p) === 'reunion' }))
    .filter((f) => f.texto);
  const filas = con.slice(0, lim).map((f, i) => ({ id: f.id ?? `p${i}`, nombre: f.nombre, texto: f.texto }));
  // Pulido: «👤 y N personas más trabajando» no decía si alguna de ésas estaba en reunión (su globo sí: «en reunión: …»); con los
  // 4 renglones en su tarea parecía que nadie estaba en junta. `restoReunion` = las que quedan fuera y están en reunión.
  return { filas, resto: Math.max(0, con.length - lim), restoReunion: con.slice(lim).filter((f) => f.reunion).length };
}
export function agotadosCedis(v) { const k = leeNum(v); return k == null || !Number.isFinite(k) || k < 0 ? null : Math.round(k) + 0; }
export function diasCedis(v) { const k = leeDias(typeof v === 'string' ? v.replace(COLA_INV, '') : v); return k == null || !Number.isFinite(k) || k < 0 ? null : Math.round(k) + 0; }
export function diasTexto(v) { const d = diasCedis(v); return d == null ? 'sin medida de días' : plural(d, 'día'); }
// 4.12.13: el color sigue el semáforo «Días de Inv» de Inicio (`estadoCobertura` con `PERFILES.direccion`: < 30 bajo en rojo,
// > 120 alto en naranja, lo demás verde). Antes la Ciudad pintaba verde 10 días (Inicio: rojo «Bajo») y ámbar 100 (Inicio: sano).
export function estadoDias(v) { const d = diasCedis(v); return d == null ? null : estadoCobertura(d, PERFILES.direccion); }
export function tonoDias(v) { const e = estadoDias(v); return e == null ? null : e === 'critico' ? 'rojo' : e === 'sobre' ? 'ambar' : 'verde'; }
export function motivoDias(v) { const d = diasCedis(v), e = estadoDias(v); return e === 'critico' ? `Sólo ${plural(d, 'día')} de inventario` : e === 'sobre' ? `${plural(d, 'día')} de inventario (alto)` : null; }
const diasCobertura = (c) => { const k = leeNum(c); return k == null || Math.round(k) < 0 ? null : `${(Math.round(k) + 0).toLocaleString('es-MX')} d`; };
export function recursosBarra(r) {
  if (!r) return [];
  // 4.7.14: montos en texto con «$», comas o espacios («$5,000») se leen como número (antes 0: cartera «verde» y % de ventas 0).
  const n = N, out = [];
  // 4.7.25: `pctTexto` con `porcentaje()` («1,250 %»; antes «1250%» pegado) y días de cobertura con miles es-MX («1,200 d»).
  // 4.12.35: el tono sale del avance sin redondear, como la píldora de cuota de Inicio (`toneCuota(c.pct)`): 99.6 % ya no sale
  // verde ni 84.6 % sin tono (antes se redondeaba a 100 % / 85 % antes de pintar).
  if (r.cur) { const v = n(r.cur.fact_neta), q = n(r.cuotaPeriodo), crudo = q > 0 ? (v / q) * 100 : null, pct = crudo == null ? null : Math.round(crudo); out.push({ clave: 'ventas', icono: '💰', etiqueta: 'Ventas del mes', valor: v, pct, pctTexto: pct == null ? null : porcentaje(pct), tono: tonoCuota(crudo), ir: { tipo: 'oficina' } }); }
  // 4.12.16: los días de cobertura llevan el semáforo «Días de Inv» de Inicio (`tonoDias`: < 30 rojo, > 120 ámbar), como el CEDIS;
  // antes salían siempre en gris. Sin medida (null, ilegible, negativo) → sin tono.
  if (r.inv) out.push({ clave: 'inventario', icono: '📦', etiqueta: 'Inventario', valor: n(r.inv.valor), extra: diasCobertura(r.inv.cobertura), tono: diasCobertura(r.inv.cobertura) ? tonoDias(r.inv.cobertura) : null, ir: { tipo: 'cedis' } });
  if (r.cartera) out.push({ clave: 'cartera', icono: '🏦', etiqueta: 'Cartera vencida', valor: n(r.cartera.vencido), tono: tonoCartera(r.cartera.vencido, r.cartera.pctVencido), ir: { tipo: 'banco' } }); // 4.12.17: semáforo de Inicio
  if (r.enCamino) out.push({ clave: 'embarques', icono: '🚢', etiqueta: 'En tránsito', valor: n(r.enCamino.valor), extra: posTexto(r.enCamino.pos), ir: { tipo: 'puerto' } });
  return out;
}

// Burbujas de atención (etapa 4, paso 1, 3.90.43): qué edificio pide atención y por qué, con reglas sobre el modelo ya armado.
// Cartera o pagos vencidos → banco; contenedor con ETA vencida o que llega en ≤ 3 días → puerto; reunión que empieza en
// ≤ 15 min → oficina. Rojo primero. Cada una trae el `tag` para abrir la tarjeta del edificio.
export function burbujasAtencion(m, hoy = new Date()) {
  hoy = fechaHoy(hoy);
  if (!m) return [];
  const pesos = pesosCorto; // 4.7.8: antes 999 600 salía «$1000 K» y los negativos «$-5000»
  const out = []; const b = m.banco;
  // 4.12.17: la cartera vencida usa el semáforo de Inicio (rojo > 15 % del saldo, si no ámbar); un pago vencido (rojo) gana a la cartera ámbar.
  const tonoC = b ? tonoCartera(b.carteraVencida, b.pctVencido) : 'verde';
  if (b && tonoC === 'rojo') out.push({ lugar: 'banco', icono: '🏦', nivel: 'rojo', texto: `Cartera vencida ${pesos(b.carteraVencida)}` });
  else if (b && numero(b.pagosVencidos) > 0) out.push({ lugar: 'banco', icono: '🏦', nivel: 'rojo', texto: plural(b.pagosVencidos, 'pago vencido', 'pagos vencidos') }); // 4.7.9: «1» en texto ya no dice «1 pagos vencidos»
  else if (tonoC === 'ambar') out.push({ lugar: 'banco', icono: '🏦', nivel: 'ambar', texto: `Cartera vencida ${pesos(b.carteraVencida)}` });
  // 4.3.3/4.7.59: renglones nulos o algo que no es lista no truenan; 4.19.119: cuenta todos los contenedores, no sólo los 12 dibujados.
  const { tarde, pronto3: pronto } = conteoDe(m.puerto);
  if (tarde) out.push({ lugar: 'puerto', icono: '🚢', nivel: 'rojo', texto: `${plural(tarde, 'contenedor', 'contenedores')} con ETA vencida` });
  else if (pronto) out.push({ lugar: 'puerto', icono: '🚢', nivel: 'ambar', texto: `${pronto === 1 ? '1 contenedor llega' : `${plural(pronto, 'contenedor', 'contenedores')} llegan`} en ≤ 3 días` });
  const oc = Math.round(numero(m.ocDetenidas)); // 4.7.19: «1,200» en texto cuenta; alerta `oc_detenida` (pedidos de cliente detenidos) → CEDIS
  if (oc > 0) out.push({ lugar: 'cedis', /* 4.7.59: negativo ya no da «-3 pedidos …» en rojo */ icono: '📦', nivel: 'rojo', texto: plural(oc, 'pedido de cliente detenido', 'pedidos de cliente detenidos') /* 4.7.10: oc decimal/texto con plural() */ });
  const ahora = hoy.getHours() * 60 + hoy.getMinutes();
  const prox = comoLista(m.oficina?.agenda).find((r) => r && r.estado === 'próxima' && r.ini - ahora <= 15 && r.ini - ahora >= 0);
  if (prox) out.push({ lugar: 'oficina', icono: '📅', nivel: 'ambar', texto: `${unirTexto(prox.titulo) || 'Reunión'} ${enMinutos(prox.ini - ahora)}` });
  return out.map((x) => ({ ...x, tag: { tipo: x.lugar } })).sort((a, c) => (a.nivel === 'rojo' ? 0 : 1) - (c.nivel === 'rojo' ? 0 : 1));
}

const RELLENO_MARCA = /^(?:N\s*\/?\s*D|N\.\s*D\.?|POR\s+DEFINIR|NO\s+(?:APLICA|DISPONIBLE)|SIN\s+MARCA|[^\p{L}1-9]*)$/u;
export function racksPorMarca(filas = [], marcas = null, n = 8, demanda = null) {
  n = cuantos(n, 8);
  // SKU limpio (3.110.3): « abc» y «ABC» son el mismo SKU (cuenta una vez y encuentra su marca y su demanda).
  const get = (k) => (marcas instanceof Map ? marcas.get(k) : marcas?.[k]);
  // 4.19.8: marca de relleno del ERP/Sheets («N/A», «-», «0», «???», «N/D», «Por definir», «[N/A]») cae en «SIN MARCA»
  // en vez de abrir un rack «N/A» aparte.
  // 4.19.129: como la composición por marca de Inventario (`mixesInventario`): variantes a la etiqueta oficial (`normalizarMarca`:
  // «BALAM», «Balam Rush Spectrum» → BALAM RUSH) y, sin marca en el catálogo, la del prefijo del SKU (`marcaDeSku`: AC-/BR-/AV-).
  // Antes «BALAM» abría su propio rack y un AC-… sin renglón en `roadmap_sku` caía en «SIN MARCA».
  const marcaDe = (raw, k) => { const t = norm(normalizarMarca(sinRelleno(get(raw) ?? get(String(raw).trim()) ?? get(k)).replace(/^[[(]\s*|\s*[\])]$/g, ''))); if (t && !RELLENO_SUC.test(t) && !RELLENO_MARCA.test(t)) return t; return norm(marcaDeSku(k) || marcaDeSku(raw)) || 'SIN MARCA'; };
  const por = new Map();
  for (const r of comoLista(filas)) {
    const k = claveSku(r?.articulo);
    if (!k || !(N(r.inventario) > 0)) continue;
    const m = marcaDe(r.articulo, k); const g = por.get(m) || { marca: m, valor: 0, piezas: 0, skus: new Set() };
    g.valor += N(r.costoinventario); g.piezas += N(r.inventario); g.skus.add(k); por.set(m, g);
  }
  // Días de inventario por marca (3.90.32): piezas / demanda en piezas de los 3 meses cerrados × 90 (la medida del director, en
  // piezas porque el pivote de sell in las trae); sin demanda → null. `demanda`: Map SKU (mayúsculas) → piezas de los 3 meses.
  const dem = (g) => { let s2 = 0; for (const k of g.skus) s2 += N(demanda?.get?.(String(k).toUpperCase())); return s2; };
  const conDias = (o, d3) => ({ ...o, demanda3: d3, dias: d3 > 0 ? Math.round(o.piezas / d3 * 90) : null });
  const todas = [...por.values()].map((g) => conDias({ marca: g.marca, valor: g.valor, piezas: g.piezas, skus: g.skus.size }, demanda ? dem(g) : 0)).sort((a, b) => b.valor - a.valor || b.piezas - a.piezas || a.marca.localeCompare(b.marca));
  const top = todas.slice(0, n), resto = todas.slice(n);
  if (resto.length) { const o = resto.reduce((o2, g) => ({ ...o2, valor: o2.valor + g.valor, piezas: o2.piezas + g.piezas, skus: o2.skus + g.skus, marcas: o2.marcas + 1, d3: o2.d3 + g.demanda3 }), { marca: 'OTRAS', valor: 0, piezas: 0, skus: 0, marcas: 0, d3: 0 }); const { d3, ...rest } = o; top.push(conDias(rest, d3)); }
  return top;
}

/** Demanda de los 3 meses cerrados anteriores a `hoy` por SKU (piezas, suma), desde el pivote `v_sellin_global_sku_anio`
 *  ({ sku, anio, piezas[12] }), igual que Inventario: Map SKU en mayúsculas → piezas. */
/** Piezas por mes del pivote de sell in (4.7.33): lista tal cual; texto «[1,2]» (JSON) o «{1,2}» (arreglo de Postgres) → lista;
 *  cualquier otra cosa → []. */
export function piezasMes(x) {
  if (Array.isArray(x)) return x;
  if (typeof x !== 'string') return [];
  const s = x.trim(); if (!/^[[{].*[\]}]$/s.test(s)) return [];
  if (s[0] === '{') return /[:"]/.test(s) ? [] : s.slice(1, -1).split(',').map((v) => (/^\s*null\s*$/i.test(v) ? 0 : v.trim()));
  try { const a = JSON.parse(s); return Array.isArray(a) ? a : []; } catch { return []; }
}

export function demanda3Meses(rows = [], hoy = new Date()) {
  hoy = fechaHoy(hoy);
  const cerrados = [1, 2, 3].map((i) => { const f = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1); return { anio: f.getFullYear(), mes: f.getMonth() + 1 }; });
  const m = new Map();
  for (const r of comoLista(rows)) {
    const sku = claveSku(r?.sku); if (!sku) continue;
    // Pulido (4.7.33): `piezas` que no es lista se lee con `piezasMes()` (texto JSON «[10,20]» o «{10,20}» de Postgres; antes se
    // indexaban sus caracteres y «[10,20,30]» sumaba dígitos sueltos); null, objeto o basura → sin demanda. Piezas negativas no restan.
    const pz = piezasMes(r.piezas); let s2 = 0; for (const c of cerrados) if (N(r.anio) === c.anio) s2 += Math.max(0, N(pz[c.mes - 1]));
    if (s2) m.set(sku, (m.get(sku) || 0) + s2);
  }
  return m;
}

/** Acomodo de los racks dentro de la nave del CEDIS (interior, 3.90.31): rejilla de `cols` columnas centrada en la nave
 *  (`ancho` × `largo`, centro 0,0) y `niveles` de cajas según el valor de la marca frente a la mayor (1…`maxNiveles`).
 *  Nada escala por tamaño de cliente: aquí escala el inventario propio de Acteck por marca, que es lo que se ve en Inventario. */
export function acomodoRacks(racks = [], op) {
  const { ancho = 14, largo = 9, cols = 3, maxNiveles = 5 } = op && typeof op === 'object' ? op : {}; // (4.3.19) opciones null → omisión
  // (4.3.11) Acepta algo que no es lista, cols 0/decimal (antes NaN/Infinity en x) y maxNiveles inválido; valor negativo = 1 nivel.
  // 4.12.45: marca que es objeto, lista, booleano o NaN se salta (antes `String()` dibujaba un rack «[object Object]» / «true»); la marca sale limpia.
  const rs = (Array.isArray(racks) ? racks : []).filter((r) => r && typeof r === 'object' && claveTexto(r.marca)).map((r) => ({ ...r, marca: claveTexto(r.marca) })); if (!rs.length) return [];
  const c = Math.max(1, Math.floor(Number(cols)) || 1), tope = Math.max(1, Math.floor(Number(maxNiveles)) || 1);
  const max = Math.max(...rs.map((r) => N(r.valor))); const filas = Math.ceil(rs.length / c);
  const dx = ancho / c, dz = largo / filas;
  return rs.map((r, i) => ({ ...r, x: -ancho / 2 + dx * ((i % c) + .5), z: -largo / 2 + dz * (Math.floor(i / c) + .5), niveles: max > 0 ? Math.max(1, Math.min(tope, Math.ceil(N(r.valor) / max * tope))) : 1 }));
}

/** Tarjeta del edificio (una sola plantilla, estilo Hay Day): de un tag tocado → { titulo, sub, estado: 'verde'|'ambar'|'rojo'|null,
 *  numeros: [[etiqueta, valor]] (máx. 4), pagina }. Los números salen del mismo modelo (mismas vistas que el dashboard). */
// 4.19.123: vendedores de la tienda para su tarjeta: los del mes si ya vende; si no, los del mes anterior (marcados). Conteos ≥ 0 enteros.
export function vendedoresTienda(s) {
  const o = s && typeof s === 'object' ? s : {}, c = (v) => Math.max(0, Math.round(numero(v)) || 0);
  return numero(o.actual) > 0 ? { vendedores: c(o.vendMes), vendedoresPrevio: false } : { vendedores: c(o.vendPrev), vendedoresPrevio: c(o.vendPrev) > 0 };
}
// 4.19.139: el coche del vendedor lleva su lugar en `vendedoresRuta` (`idx`); antes la tarjeta buscaba por el nombre corto y
// dos vendedores con el mismo («Juan Pérez» de JUAN PEREZ GARCIA y JUAN PEREZ LOPEZ) abrían los números del primero.
// Si el lugar no cuadra con el nombre (modelo recargado o tag viejo), busca por nombre como antes.
export function vendedorDeTag(lista, tag) {
  const l = Array.isArray(lista) ? lista : []; if (!tag) return undefined;
  const i = Number.isInteger(tag.idx) ? tag.idx : -1, v = l[i];
  if (v && (unirTexto(v.nombre) || 'Vendedor') === tag.titulo) return v;
  return l.find((x) => x && x.nombre === tag.titulo);
}

export function tarjetaDe(tag, modelo) {
  if (!tag) return null;
  // 4.3.9: mismo formato que el resto (999 600 → «$1.0 M», no «$1000 K»; negativos «-$5 K») y listas sin nulos.
  const pesos = pesosCorto, sn = (l) => (Array.isArray(l) ? l : []).filter(Boolean);
  // 4.12.48: todos los `num()` de las tarjetas son conteos, piezas o días: se redondean (antes «2.5» personas, «1,202.6» pendientes; -0.4 → «0»).
  const num = (v) => (Math.round(numero(v)) + 0).toLocaleString('es-MX');
  const t = { titulo: tag.titulo || '', sub: tag.sub || '', estado: null, numeros: [], pagina: tag.pagina || null };
  const m = modelo || {};
  if (tag.tipo === 'oficina' && m.oficina) {
    // 4.12.1: conteos como número ≥ 0 (antes «2» en texto se concatenaba: «0 2 1» → «21» pendientes; negativos restaban).
    const c0 = (v) => Math.max(0, numero(v)), o = m.oficina, uno = (k) => (Number.isFinite(o[k]) ? c0(o[k]) : sn(o.personas).reduce((s, p) => s + c0(p[k]), 0)), pend = uno('pendientes'), hechas = uno('hechas'); // 4.19.142: tareas compartidas una vez (`tareasOficina`); modelo viejo: suma por persona
    t.numeros = [['Personas', num(sn(o.personas).length + c0(o.genericos))], ['Reuniones hoy', (() => { const p = sn(o.agenda).find((r) => r.estado !== 'hecha'); return p ? `${num(o.reuniones)} · ${p.estado === 'en curso' ? 'en curso' : `próxima ${p.hora}`}` : num(o.reuniones); })()], ['Pendientes', num(pend)], ['Hechas', num(hechas)]];
    t.estado = o.reunionEnCurso ? 'ambar' : 'verde';
  } else if (tag.tipo === 'sala' && m.oficina) {
    // Sala de juntas (interior de la oficina, 3.90.38): las reuniones de hoy en orden; en curso = ámbar.
    const ag = sn(m.oficina.agenda);
    // 4.19.121: con más de 4 reuniones (la tarjeta lleva 4 renglones) la ventana arranca en la anterior a la primera sin terminar (`ventanaAgenda`); antes salían
    // las 4 primeras y, con la mañana ya hecha, la reunión en curso y las próximas no aparecían.
    t.numeros = ag.length ? ventanaAgenda(ag, 4).map((r) => [`${r.hora}${r.estado === 'en curso' ? ' · ahora' : r.estado === 'hecha' ? ' · ✓' : ''}`, r.titulo]) : [['Reuniones hoy', 'ninguna']];
    t.estado = ag.some((r) => r.estado === 'en curso') ? 'ambar' : 'verde';
  } else if ((tag.tipo === 'cedis' || tag.tipo === 'montacargas') && m.cedis) {
    const c = m.cedis, d = diasCedis(c.dias), ag = agotadosCedis(c.agotados); // 4.19.118: «Agotados con demanda» de Inicio junto a los SKUs (la tarjeta lleva 4 renglones)
    t.numeros = [['Inventario', pesos(c.valor)], ['Días de inventario', d == null ? 'sin medida' : num(d)], ['Piezas', num(c.piezas)], ['SKUs con stock', unirTexto(num(c.skus), ag == null ? null : `${num(ag)} agotados con demanda`)]];
    t.estado = tonoDias(d);
  } else if (tag.tipo === 'rack') {
    const r = sn(m.cedis?.racksMarca).find((x) => x.marca === tag.marca);
    if (r) {
      const tot = sn(m.cedis.racksMarca).reduce((s2, x) => s2 + numero(x.valor), 0);
      t.numeros = [['Inventario', `${pesos(r.valor)} · ${porcentaje(tot > 0 ? numero(r.valor) / tot * 100 : 0)}`], ['Días de inventario', r.dias == null ? 'sin demanda' : num(r.dias)], ['Piezas', num(r.piezas)], [r.marcas ? `SKUs · ${plural(r.marcas, 'marca')}` : 'SKUs con stock', num(r.skus)]];
      // 4.12.15: mismo semáforo que el CEDIS y «Días de Inv» de Inicio (`tonoDias()`: < 30 rojo, > 120 ámbar). Antes el rack seguía con
      // los umbrales viejos (> 120 rojo, > 90 ámbar): 10 días salían en verde y 900 en rojo mientras el CEDIS decía lo contrario.
      t.estado = tonoDias(r.dias);
    }
  } else if (tag.tipo === 'barco' && m.puerto) {
    // Contenedor en el mar (interior del puerto, 3.90.34): proveedor, ETA, piezas y POs (`v_embarques_contenedor`). ETA vencida sin arribo = rojo.
    const b = [...sn(m.puerto.barcos), ...sn(m.puerto.tarimas)].find((x) => x.id === tag.id);
    if (b) {
      const fc = fechaCorta(b.arribo, m.hoyIso) || fechaCorta(b.eta, m.hoyIso) || 's/f'; // 4.3.30: sin «Invalid Date»
      const est = estatusBarco(b.estatus); // 4.7.84: estatus con los nombres del Plan de compras («Por zarpar», «En el mar»)
      // 4.19.131: ya en el CEDIS (arribo pasado: lo que se está descargando, que abren «Hoy en Acteck» y la bitácora) no está
      // atrasado: «Llegó al CEDIS · 3 dic · hace 2 d» en verde, como el conteo del puerto (`tarde` sólo cuenta los que no tienen arribo).
      const llego = !!b.arribo && Number.isFinite(b.llegaEnDias) && b.llegaEnDias < 0;
      const cuando = llego ? `${fc} · ${haceDias(-b.llegaEnDias)}` : b.llegaEnDias == null ? (est ? `sin ETA · ${est.toLowerCase()}` : 'sin ETA') : `${fc} · ${llegaBarco(b.llegaEnDias).replace(/^llega /, '')}`; // 4.7.6: «mañana» (antes «en 1 d»)
      if (est && !t.sub.toLowerCase().includes(est.toLowerCase())) t.sub = unirTexto(t.sub, est);
      t.numeros = [['Proveedor', sinRelleno(b.supplier) || '—' /* 4.7.42: « » ya no sale vacío; 4.19.4: «N/A» / «Sin proveedor» tampoco */], [llego ? 'Llegó al CEDIS' : b.arribo ? 'Arribo CEDIS' : 'ETA puerto', cuando], ['Piezas', num(b.piezas)], ['POs', listaCorta(b.listaPos) || (b.pos ? num(b.pos) : '—')]];
      t.estado = b.llegaEnDias == null ? 'ambar' : b.llegaEnDias < 0 && !llego ? 'rojo' : 'verde';
    }
  } else if (tag.tipo === 'puerto' && m.puerto) {
    // 4.12.20: los atrasados ya no cuentan como «llegan en 7 días»; 4.19.119: conteos sobre todos los contenedores (`conteoPuerto`).
    const p = m.puerto, c = conteoDe(p), tarde = c.tarde;
    // 4.19.145: «Piezas en el mar» como la tira «Cadena» (`conteo.piezasMar`: sin el contenedor que llega hoy al puerto); antes
    // sumaba todos los barcos y no cuadraba con «En el mar». Sin conteo (modelo viejo o armado a mano), el total como antes.
    const mar = Number.isFinite(p.conteo?.piezasMar) ? p.conteo.piezasMar : p.totalPiezas;
    t.numeros = [['Navegando', num(navegandoDe(c)) /* 4.19.156 */], tarde ? ['ETA vencida', num(tarde)] : ['Piezas en el mar', num(mar)], ['Llegan en 7 días', num(c.pronto7)], ['Descargando', num(c.descargando)]];
    t.estado = tarde ? 'rojo' : c.sinEta > 0 ? 'ambar' : 'verde'; // 4.12.20: rojo como su globo «con ETA vencida» (antes verde)
  } else if (tag.tipo === 'banco' && m.banco) {
    const b = m.banco;
    // 4.7.81: como la cartera de Inicio, la vencida dice su % del saldo total y las cuentas el DSO ponderado (la tarjeta es de 4 renglones).
    const pct = b.pctVencido != null && numero(b.saldo) > 0 ? `${porcentaje(b.pctVencido)} del saldo` : '';
    // 4.12.27: y la parte a más de 90 días, como la frase de cartera de Inicio.
    const m90 = numero(b.mas90) > 0 ? `${pesosCorto(b.mas90)} a +90 días` : '';
    t.numeros = [['Cartera vencida', unirTexto(pesos(b.carteraVencida), pct, m90)], ['Cuentas con vencido', unirTexto(num(b.cuentasVencidas), dsoTexto(b.dso))], ['Pagos 7 días', `${num(b.pagosSemana)} · ${pesos(b.montoSemana)}`], ['Pagos vencidos', `${num(b.pagosVencidos)} · ${pesos(b.montoVencido)}`]];
    // 4.12.17: pagos vencidos rojo; la cartera vencida con el semáforo de Inicio (> 15 % del saldo rojo, si no ámbar).
    const tc = tonoCartera(b.carteraVencida, b.pctVencido);
    // 4.19.127: el subtítulo dice de qué corte es la cartera, como el encabezado de Inicio.
    const fc = b.corte ? fechaCorta(b.corte, m.hoyIso) : ''; if (fc) t.sub = unirTexto(t.sub, `corte ${fc}`);
    t.estado = numero(b.pagosVencidos) > 0 || tc === 'rojo' ? 'rojo' : tc === 'ambar' || numero(b.pagosSemana) > 0 ? 'ambar' : 'verde';
  } else if (tag.tipo === 'torre' && m.torre) {
    const r = m.torre;
    t.numeros = [['Propuestas abiertas', num(r.abiertas)], ['SKUs confirmados', `${num(r.confirmadas)} de ${num(r.lineas)}`], ['Comprados', num(r.compradas)], ['Arribos 7 días', `${num(r.arribos7)}${numero(r.atrasados) > 0 ? ` · ${plural(numero(r.atrasados), 'atrasado')}` : ''}`]]; // 4.7.23: «1» en texto = singular
    t.estado = numero(r.atrasados) > 0 ? 'rojo' : numero(r.arribos7) > 0 ? 'ambar' : 'verde';
  } else if (tag.tipo === 'area') {
    // Áreas de la oficina sin tarjeta propia (Etapa 11 · 2026-12-08): las cifras que ya tiene la Ciudad para esa sección;
    // si no hay, la tarjeta sólo explica qué es y abre la sección (`pagina`).
    const k = m.kpis || {};
    if (tag.area === 'analisisClientes') t.numeros = [['Clientes finales', num(k.clientesFinales)], ['Ciudades con tiendas', num(k.ciudades)], ['Tiendas', num(k.tiendas)]];
    else if (tag.area === 'sellOut') { t.numeros = [['Tiendas que vendieron', `${num(k.tiendasVendieron)} de ${num(k.tiendas)}`], ['Ciudades', num(k.ciudades)]]; t.estado = numero(k.tiendas) > 0 && numero(k.tiendasVendieron) / numero(k.tiendas) < .5 ? 'ambar' : null; }
    else if (tag.area === 'tracking') { t.numeros = [['Camiones en ruta', num(k.camiones ?? sn(m.camionesTodos).length)], ['OC detenidas', num(m.ocDetenidas)]]; t.estado = numero(m.ocDetenidas) > 0 ? 'ambar' : 'verde'; }
    else if (tag.area === 'interno') t.numeros = [['Personas en la oficina', num(sn(m.oficina?.personas).length)]];
    else if (tag.area === 'direccionGeneral') {
      // Etapa 11 · paso 4b: último libro del Estado de Resultados (`m.resultados`, de resultadosDelLibro). El semáforo es el
      // de la sección para ventas contra presupuesto del año: ≥ 100 % verde, ≥ 85 % ámbar, si no rojo. Sin libro, sin cifras.
      const r = m.resultados;
      if (r && r.mes) {
        const pp = (x) => (x == null ? '' : `${porcentaje(Math.round(x * 100))} del ppto`);
        const pc = (x) => (x == null ? '' : porcentaje(Math.round(x * 1000) / 10));
        t.sub = unirTexto(t.sub, `libro de ${r.mesNombre} ${r.anio}`);
        t.numeros = [];
        if (r.ventasMes != null) t.numeros.push([`Ventas de ${r.mesNombre}`, unirTexto(pesosCorto(r.ventasMes), pp(r.alcanceMes))]);
        if (r.ventasAcum != null) t.numeros.push([`Ventas ${r.anio}`, unirTexto(pesosCorto(r.ventasAcum), pp(r.alcanceAcum))]);
        if (r.utilidadNetaAcum != null) t.numeros.push([`Utilidad neta ${r.anio}`, unirTexto(pesosCorto(r.utilidadNetaAcum), r.margenNetoAcum == null ? '' : `margen ${pc(r.margenNetoAcum)}`)]);
        if (r.margenBrutoMes != null) t.numeros.push([`Margen bruto de ${r.mesNombre}`, pc(r.margenBrutoMes)]);
        if (r.alcanceAcum != null) t.estado = r.alcanceAcum >= 1 ? 'verde' : r.alcanceAcum >= 0.85 ? 'ambar' : 'rojo';
      }
    }
    else if (tag.area === 'acteckPcs') {
      // Etapa 11 · paso 4d: proyecto Acteck PCs (`m.pcs`, de pcsDelProyecto). Rojo si hay cobranza vencida, ámbar si hay
      // entregas tarde, verde si todo va al corriente. Sin pedidos (o sin permiso), sólo la descripción.
      const p = m.pcs;
      if (p && p.pedidos) {
        t.numeros = [
          ['Equipos vendidos', `${num(p.equipos)} en ${num(p.pedidos)} pedido${p.pedidos === 1 ? '' : 's'}`],
          ['Pedidos en curso', p.abiertos ? unirTexto(num(p.abiertos), p.enProduccion ? `${num(p.enProduccion)} equipos en producción` : '') : 'ninguno'],
        ];
        if (p.tarde) t.numeros.push(['Entregas tarde', num(p.tarde)]);
        if (p.porCobrar) t.numeros.push(['Por cobrar', unirTexto(pesos(p.porCobrar), p.vencido ? `${pesos(p.vencido)} vencido` : 'al corriente')]);
        t.estado = p.vencido > 0 ? 'rojo' : p.tarde ? 'ambar' : 'verde';
      }
    }
    else if (tag.area === 'estrategiaPrecios') {
      // Etapa 11 · paso 4c: cambios de precio del mes y SKUs con promo (`m.precios`, de preciosDelMes). Sin semáforo: subir o
      // bajar precios no es bueno ni malo por sí solo. Sin datos (o sin permiso), sólo la descripción.
      const p = m.precios;
      if (p && p.mes) {
        const pc = (x, signo) => (x == null ? '' : `${signo}${porcentaje(Math.round(Math.abs(x) * 10) / 10)} promedio`);
        t.numeros = [[`SKUs con cambio de precio en ${p.mesNombre}`, p.skusCambio ? num(p.skusCambio) : 'ninguno']];
        if (p.subieron) t.numeros.push(['Precios que subieron', unirTexto(num(p.subieron), pc(p.subePct, '+'))]);
        if (p.bajaron) t.numeros.push(['Precios que bajaron', unirTexto(num(p.bajaron), pc(p.bajaPct, '−'))]);
        t.numeros.push(['SKUs con promo este mes', num(p.conPromo)]);
      }
    }
    else if (tag.area === 'sellIn') {
      // Etapa 11 · paso 4a: venta facturada del mes (todos los clientes, `m.ventaMes`) y avance contra la cuota de las cuentas
      // con cuota (`cuotaRitmo` sobre todas las de `m.cuotas`), el mismo semáforo que la capa «Cuota». Sin datos, como antes.
      const cq = m.cuotas instanceof Map ? cuotaRitmo(m, [...m.cuotas.keys()]) : null;
      t.numeros = [];
      if (Number.isFinite(m.ventaMes)) t.numeros.push(['Venta del mes', pesos(m.ventaMes)]);
      if (cq) { t.numeros.push(['Cuota del mes', `${porcentaje(cq.pct)} · ritmo ${porcentaje(cq.ritmo)}`], ['Clientes con cuota', `${pesosCorto(cq.venta)} de ${pesosCorto(cq.cuota)}`]); t.cuota = cq.tono; t.estado = cq.tono; }
      t.numeros.push(['Vendedores en ruta', num(k.vendedores)]);
      if (t.numeros.length < 4) t.numeros.push(['Camiones en ruta', num(k.camiones)]);
    }
  } else if (tag.tipo === 'ciudad') {
    const d = sn(m.distritos).find((x) => x.ciudad === tag.ciudad) || tag.distrito;
    if (d) {
      const ts = sn(d.tiendas), { activas: act, total: tot, venta } = tiendasCiudad(ts); // 4.19.122: sin el reparto en «activas»
      t.numeros = [['Tiendas activas', `${num(act)} de ${num(tot)}`], ['Venta del mes', pesos(venta)], ['Clientes', num(sn(d.cuentas).length || new Set(ts.map((x) => x.cuenta)).size)], ['Vendedores', num(Math.max(Number.isFinite(numero(d.nVendedores)) ? numero(d.nVendedores) : 0, sn(d.vendedores).length))]];
      const cq = cuotaRitmo(m, ts.map((x) => x.cuenta)); if (cq) { t.numeros.splice(2, 0, ['Cuota del mes', `${porcentaje(cq.pct)} · ritmo ${porcentaje(cq.ritmo)}`]); t.cuota = cq.tono; } // 3.90.60
      t.estado = tonoActivas(act, tot); // 4.12.19: mismo semáforo que la cadena y sus cintas (antes 60 % / 30 %)
    }
  } else if (tag.tipo === 'tienda') {
    const d = sn(m.distritos).find((x) => x.ciudad === tag.ciudad);
    const s = sn(d?.tiendas).find((x) => x.cuenta === tag.cuenta && nombreTienda(x) === tag.titulo);
    if (s) {
      t.numeros = [['Este mes', pesos(s.importe)], ['Mes anterior', pesos(s.previo)]];
      // 4.12.23: con el % del saldo de la cuenta y el semáforo de Inicio (`tonoCartera()`): vencido ≤ 15 % del saldo es ámbar, no rojo.
      const venc = numero(s.cartera?.vencido), sal = numero(s.cartera?.saldo), pv = venc > 0 && sal > 0 ? (venc / sal) * 100 : null;
      if (venc > 0) t.numeros.push(['Cartera vencida', pv == null ? pesos(venc) : `${pesos(venc)} · ${porcentaje(pv)} del saldo`]); // 4.7.23: «$5,000» en texto ya cuenta
      // 4.19.130: los vendedores van después de la cartera: la tarjeta lleva 4 renglones y con cuota + vendedores la «Cartera vencida»
      // (la que la pone en rojo) se caía; ahora el que sobra es «Vendedores».
      if (numero(s.vendedores) > 0) t.numeros.push([s.vendedoresPrevio ? 'Vendedores (mes anterior)' : 'Vendedores', num(s.vendedores)]); // 4.19.123
      const cq = cuotaRitmo(m, [s.cuenta]); if (cq) { t.numeros.splice(2, 0, ['Cuota de la cuenta', `${porcentaje(cq.pct)} · ritmo ${porcentaje(cq.ritmo)}`]); t.cuota = cq.tono; } // 3.90.60
      const tv = s.vendioMes ? 'verde' : s.vendio ? 'ambar' : 'rojo', tc = tonoCartera(venc, pv); // gana el peor de venta y cartera
      t.estado = tv === 'rojo' || tc === 'rojo' ? 'rojo' : tv === 'ambar' || tc === 'ambar' ? 'ambar' : 'verde';
    }
  } else if (tag.tipo === 'persona' && tag.persona && !tag.persona.generico) {
    // 4.12.55: conteos negativos cuentan 0, como su globo (`pendientesTexto()`); antes «Hechas -2» y el semáforo se invertía.
    const p = tag.persona, pend = conteoTareas(p.pendientes), hech = conteoTareas(p.hechas); // 4.12.172: «Pendientes: 3»
    t.numeros = [['Pendientes hoy', num(pend)], ['Hechas', num(hech)]];
    const pr = p.presencia; if (pr) t.numeros.unshift(['Ahora', pr.estado === 'viaje' ? unirTexto('De viaje', pr.titulo) : pr.estado === 'reunion' ? unirTexto('En reunión', pr.titulo) : 'Disponible']);
    t.estado = p.actividad ? 'verde' : pend > hech ? 'ambar' : 'verde';
  } else if (tag.tipo === 'camion') {
    // Camión (etapa 5, 3.90.54): factura (cliente, monto, piezas) o envío del Tracking (paquetería), cuándo salió y destino.
    // Envío con más de 5 días en camino = ámbar.
    const c = sn(m.camiones).find((x) => x.folio === tag.folio);
    if (c) {
      // 4.18.4: fecha centinela («1900-01-01», «9999-12-31»: `fechaCorta()` vacía) = sin fecha: «—» y sin ámbar (antes «hace 127 años»).
      const fs = fechaCorta(c.fecha, m.hoyIso) ? fechaIso(c.fecha) : null; // 4.7.23: un Date ya no sale «Wed Oct 07»; ilegible → «—»
      const nd = fs ? dias(c.fecha, m.hoyIso || diaLocal().iso) : null, n = Number.isFinite(nd) ? nd : null; // fecha mala: sin «hace NaN d»
      // 4.12.12: con fecha futura (factura/envío fechado adelante) el renglón dice «Sale · 26 nov · mañana» / «· en 3 d» (antes «Salió · 26 nov · hoy»).
      const futuro = n != null && n < 0, cuando = futuro ? faltanDias(-n) : haceDias(n); // 4.12.61: «en 3 meses» (antes «en 400 d»)
      const salio = fs ? unirTexto([fechaCorta(fs, m.hoyIso), cuando]) || fechaCorta(fs, m.hoyIso) : '—'; // 4.7.43: «6 oct · ayer» (antes «2026-10-06» crudo)
      const rSalio = [futuro ? 'Sale' : 'Salió', salio];
      // 4.7.41: destino con `nombreCiudad()` («LEON» → «León», «SAN LUIS POTOSI» → «San Luis Potosí», CDMX; antes «Leon»)
      // y cliente/paquetería con `unirTexto()` (« » o «null» ya no salen como texto: «—»).
      const destino = nombreCiudad(c.ciudad) || '—', txt = (x) => sinRelleno(x) || '—'; // 4.19.10: cliente «N/A» → «—»
      t.numeros = c.envio ? [['Cliente', txt(c.cliente)], ['Paquetería', sinRelleno(c.paqueteria) || '—'], rSalio, ['Destino', destino]] : [['Cliente', txt(c.cliente)], ['Factura', pesos(c.monto)], ['Piezas', num(c.piezas)], rSalio];
      t.estado = c.envio && n != null && n > 5 ? 'ambar' : 'verde';
    }
  } else if (tag.tipo === 'vendedorErp') {
    // Vendedor del ERP en ruta (etapa 5, 3.90.53): ventas del mes y del año (`v_ventas_vendedor_cliente_mes`) y a quién visita.
    const v = vendedorDeTag(m.vendedoresRuta, tag); // 4.19.139: por su lugar en la lista (dos con el mismo nombre corto ya no comparten tarjeta)
    if (v) { t.numeros = [['Ventas del mes', pesos(v.totalMes)], ['Ventas del año', pesos(v.total)], v.clientesMes == null ? ['Clientes', num(v.clientes)] : ['Clientes del mes', unirTexto(num(v.clientesMes), `${num(v.clientes)} en el año`)] /* 4.19.120: como Equipo comercial */, ['Ruta', sn(v.destinos).map((x) => unirTexto(x.cliente)).filter(Boolean).slice(0, 3).join(' → ') || '—']]; t.estado = numero(v.totalMes) > 0 ? 'verde' : 'ambar'; }
  } else if (tag.tipo === 'barco' && tag.barco) {
    const b = tag.barco; t.numeros = [['Piezas', num(b.piezas)], ['ETA puerto', fechaCorta(b.eta, m.hoyIso) || '—'], ['Llega a CEDIS', fechaCorta(b.arribo, m.hoyIso) || '—']] /* 4.7.42: «23 nov» (antes «2026-11-23» crudo) */;
    const est = estatusBarco(b.estatus); if (est) t.numeros.push(['Estatus', est]); // 4.7.41: « » / «null» ya no salen; 4.7.84: «En el mar» como el Plan de compras
    t.estado = b.llegaEnDias == null ? 'ambar' : b.llegaEnDias < 0 && !b.arribo ? 'rojo' : 'verde'; // 4.12.20: atrasado en rojo como la tarjeta por id
  }
  t.numeros = t.numeros.slice(0, 4);
  return t;
}
export function vistaMapa(op) { // op null/no objeto → omisión (antes la desestructuración lanzaba error)
  const { ang = Math.PI / 4, aspecto = 1.6 } = op && typeof op === 'object' ? op : {};
  return encuadre(EXTREMOS_MEXICO.map((c) => ({ ...posDe(c), r: 4 })), { ang, aspecto, margen: 1.05, min: ZOOM_MIN, max: ZOOM_MAX });
}

/** Color de cada cuenta (toldo y letrero de sus tiendas, sus vendedores, la leyenda). */
export const COLOR_CUENTA = { ct: 0x0A84FF, cva: 0xFF9F0A, dicotech: 0x30D158, digitalife: 0xBF5AF2, pcel: 0xFF453A, ingram: 0x5AC8FA, pch: 0xFFD60A, loma: 0x64D2FF, guc: 0xFF6482, kabik: 0xA2845E, dcmayorista: 0x7D8BFF, exel: 0x30B0C7, techsmart: 0xAC8E68, arroba: 0xD4A5FF, ingram_retail: 0x5AC8FA, directo: 0x8E8E93 };
// 4.12.42: el color se busca con la cuenta sin espacios ni mayúsculas (« PCEL » → rojo de pcel; antes la tienda, su vendedor y
// la leyenda salían grises). Cuenta vacía, objeto, NaN o desconocida → gris de omisión.
export function colorCuenta(cuenta, omision = 0x8E8E93) { const k = unirTexto(cuenta).toLowerCase(); return (k && Object.hasOwn(COLOR_CUENTA, k) && COLOR_CUENTA[k]) || omision; }
// Color inválido (undefined, texto, negativo, > 0xFFFFFF) → gris de omisión; antes salía «#000NaN» (CSS inválido).
// Sólo enteros 0..0xFFFFFF: un decimal (255.7, -0.4) es dato roto y va gris, no un color redondeado.
export const hexCss = (n) => { const h = typeof n === 'string' ? /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(n.trim()) : null; if (h) return `#${(h[1].length === 3 ? h[1].replace(/./g, '$&$&') : h[1]).toLowerCase()}`; const v = typeof n === 'number' || (typeof n === 'string' && n.trim() !== '') ? Number(n) : NaN; return `#${(Number.isInteger(v) && v >= 0 && v <= 0xFFFFFF ? v : 0x8E8E93).toString(16).padStart(6, '0')}`; };

/** Sede de cada cuenta de sell out (de dónde es el cliente). Las que reportan estado en el sell out lo usan primero. */
export const SEDE_POR_CUENTA = {
  ct: 'HERMOSILLO', cva: 'GUADALAJARA', dicotech: 'ZACATECAS', digitalife: 'GUADALAJARA', pcel: 'MONTERREY',
  ingram: 'CIUDAD DE MEXICO', ingram_retail: 'CIUDAD DE MEXICO', pch: 'CIUDAD DE MEXICO', loma: 'MONTERREY', guc: 'MONTERREY',
  kabik: 'MERIDA', dcmayorista: 'PUEBLA', exel: 'MONTERREY', techsmart: 'GUADALAJARA', arroba: 'GUADALAJARA', directo: 'GUADALAJARA',
};
// 4.12.41: la sede se busca con la cuenta sin espacios ni mayúsculas (« PCEL » → Monterrey; antes caía en la de omisión y
// la cartera de la cuenta no encontraba su tienda). Cuenta vacía, objeto o NaN → la de omisión.
export function sedeDeCuenta(cuenta, omision = 'GUADALAJARA') { const k = unirTexto(cuenta).toLowerCase(); return (k && Object.hasOwn(SEDE_POR_CUENTA, k) && SEDE_POR_CUENTA[k]) || omision; }
// Alias de nombres de sucursal → ciudad del catálogo (lo que no cae aquí se busca por coincidencia de palabras).
export const ALIAS = {
  CDMX: 'CIUDAD DE MEXICO', MEXICO: 'CIUDAD DE MEXICO', 'CD DE MEXICO': 'CIUDAD DE MEXICO', AZCAPOTZALCO: 'CIUDAD DE MEXICO', VALLEJO: 'CIUDAD DE MEXICO',
  CEYLAN: 'CIUDAD DE MEXICO', AEROPUERTO: 'CIUDAD DE MEXICO', 'FACTURACION AEROPUERTO': 'CIUDAD DE MEXICO', NAUCALPAN: 'CIUDAD DE MEXICO', TLALNEPANTLA: 'CIUDAD DE MEXICO',
  GDL: 'GUADALAJARA', ZAPOPAN: 'GUADALAJARA', TLAQUEPAQUE: 'GUADALAJARA', 'NUEVO LEON': 'MONTERREY', MTY: 'MONTERREY', 'SAN NICOLAS': 'MONTERREY', GUADALUPE: 'MONTERREY', APODACA: 'MONTERREY', ESCOBEDO: 'MONTERREY',
  'BAJA CALIFORNIA NORTE': 'TIJUANA', 'BAJA CALIFORNIA': 'TIJUANA', 'BAJA CALIFORNIA SUR': 'LA PAZ', COAHUILA: 'SALTILLO', JALISCO: 'GUADALAJARA', SONORA: 'HERMOSILLO',
  SINALOA: 'CULIACAN', YUCATAN: 'MERIDA', 'QUINTANA ROO': 'CANCUN', 'JUAREZ': 'CIUDAD JUAREZ', 'CD JUAREZ': 'CIUDAD JUAREZ', 'SLP': 'SAN LUIS POTOSI', TUXTLA: 'TUXTLA GUTIERREZ',
  VERACRUZ: 'VERACRUZ', 'EDO MEX': 'TOLUCA', 'ESTADO DE MEXICO': 'TOLUCA', PUEBLA: 'PUEBLA', MERIDA: 'MERIDA', 'SAN LUIS': 'SAN LUIS POTOSI',
  // 4.12.5: municipios conurbados y abreviaturas comunes (antes «San Pedro Garza García», «Tonalá», «Metepec», «QRO» o «AGS» no
  // caían en ninguna ciudad y la tienda no salía en el mapa). Sólo nombres sin ambigüedad: «San Pedro» solo no (hay en Cholula).
  'SAN PEDRO GARZA GARCIA': 'MONTERREY', 'GARZA GARCIA': 'MONTERREY', 'SANTA CATARINA': 'MONTERREY', 'STA CATARINA': 'MONTERREY',
  TONALA: 'GUADALAJARA', TLAJOMULCO: 'GUADALAJARA', METEPEC: 'TOLUCA', ECATEPEC: 'CIUDAD DE MEXICO', NEZAHUALCOYOTL: 'CIUDAD DE MEXICO',
  CUAUTITLAN: 'CIUDAD DE MEXICO', COACALCO: 'CIUDAD DE MEXICO', ATIZAPAN: 'CIUDAD DE MEXICO', HUIXQUILUCAN: 'CIUDAD DE MEXICO',
  'GOMEZ PALACIO': 'TORREON', CHOLULA: 'PUEBLA', QRO: 'QUERETARO', AGS: 'AGUASCALIENTES', CHIH: 'CHIHUAHUA', HMO: 'HERMOSILLO',
  // 4.12.6: más conurbados (antes «Boca del Río», «Cd. Madero», «Coyoacán», «El Marqués» o «Ramos Arizpe» no salían en el mapa).
  // Sólo nombres de municipio/alcaldía sin calle homónima común (no «Miguel Hidalgo», «Benito Juárez», «Corregidora»).
  COYOACAN: 'CIUDAD DE MEXICO', IZTAPALAPA: 'CIUDAD DE MEXICO', TLALPAN: 'CIUDAD DE MEXICO', XOCHIMILCO: 'CIUDAD DE MEXICO', CUAJIMALPA: 'CIUDAD DE MEXICO',
  IZTACALCO: 'CIUDAD DE MEXICO', TLAHUAC: 'CIUDAD DE MEXICO', 'GUSTAVO A MADERO': 'CIUDAD DE MEXICO', CHIMALHUACAN: 'CIUDAD DE MEXICO', IXTAPALUCA: 'CIUDAD DE MEXICO',
  TECAMAC: 'CIUDAD DE MEXICO', TULTITLAN: 'CIUDAD DE MEXICO', 'NICOLAS ROMERO': 'CIUDAD DE MEXICO', ZINACANTEPEC: 'TOLUCA',
  'BOCA DEL RIO': 'VERACRUZ', 'CIUDAD MADERO': 'TAMPICO', 'CD MADERO': 'TAMPICO', ALTAMIRA: 'TAMPICO', 'EL MARQUES': 'QUERETARO',
  'RAMOS ARIZPE': 'SALTILLO', ROSARITO: 'TIJUANA', 'SOLEDAD DE GRACIANO SANCHEZ': 'SAN LUIS POTOSI', 'MINERAL DE LA REFORMA': 'PACHUCA',
  JIUTEPEC: 'CUERNAVACA', 'VILLA DE ALVAREZ': 'COLIMA',
  // 4.12.10: nombres comunes de las ciudades nuevas del catálogo; «Álvaro Obregón» es alcaldía de CDMX, no Cd. Obregón.
  'ALVARO OBREGON': 'CIUDAD DE MEXICO', 'CABO SAN LUCAS': 'LOS CABOS', 'SAN JOSE DEL CABO': 'LOS CABOS', 'CD OBREGON': 'CIUDAD OBREGON', 'CD DEL CARMEN': 'CIUDAD DEL CARMEN',
  'PLAYA DEL CARMEN': 'PLAYA DEL CARMEN', 'NVO LAREDO': 'NUEVO LAREDO',
  // 4.12.69: más municipios conurbados (antes «Texcoco», «Valle de Chalco», «Plaza Satélite», «Interlomas», «Neza», «Temixco»,
  // «Kanasín»… no salían en el mapa). «Satélite» solo no (hay colonias así en otras ciudades); tampoco «Lerma» ni «Lerdo» (calles).
  TEXCOCO: 'CIUDAD DE MEXICO', CHALCO: 'CIUDAD DE MEXICO', 'VALLE DE CHALCO': 'CIUDAD DE MEXICO', HUEHUETOCA: 'CIUDAD DE MEXICO',
  ZUMPANGO: 'CIUDAD DE MEXICO', TULTEPEC: 'CIUDAD DE MEXICO', ACOLMAN: 'CIUDAD DE MEXICO', CHICOLOAPAN: 'CIUDAD DE MEXICO',
  'LOS REYES LA PAZ': 'CIUDAD DE MEXICO', NEZA: 'CIUDAD DE MEXICO', 'CIUDAD SATELITE': 'CIUDAD DE MEXICO', 'CD SATELITE': 'CIUDAD DE MEXICO',
  'PLAZA SATELITE': 'CIUDAD DE MEXICO', INTERLOMAS: 'CIUDAD DE MEXICO', 'SAN MATEO ATENCO': 'TOLUCA', CUAUTLANCINGO: 'PUEBLA',
  TEMIXCO: 'CUERNAVACA', KANASIN: 'MERIDA', TARIMBARO: 'MORELIA',
  // 4.19.33: abreviaturas de las ciudades nuevas; «Vallarta» solo no (es avenida de Guadalajara: «Walmart Vallarta»).
  // 4.19.114: «DGO» y «ZAC» como «AGS»/«QRO» (siglas de la capital, se apartan si hay otra ciudad), «TIJ» y «Jalapa, Ver.» (antes sin ciudad).
  DGO: 'DURANGO', ZAC: 'ZACATECAS', TIJ: 'TIJUANA', 'JALAPA VER': 'XALAPA', 'JALAPA VERACRUZ': 'XALAPA', 'JALAPA ENRIQUEZ': 'XALAPA', 'SAN PEDRO NL': 'MONTERREY',
  'PTO VALLARTA': 'PUERTO VALLARTA', 'NUEVO VALLARTA': 'PUERTO VALLARTA', 'CD VICTORIA': 'CIUDAD VICTORIA', COATZA: 'COATZACOALCOS', AHOME: 'LOS MOCHIS',
  // 4.19.34: abreviaturas y nombres largos de las ciudades nuevas.
  'SN JUAN DEL RIO': 'SAN JUAN DEL RIO', SJR: 'SAN JUAN DEL RIO', 'ZAMORA DE HIDALGO': 'ZAMORA', 'POZA RICA DE HIDALGO': 'POZA RICA',
  'CHILPANCINGO DE LOS BRAVO': 'CHILPANCINGO', 'NOGALES SONORA': 'NOGALES', 'NOGALES SON': 'NOGALES',
  // 4.19.35: nombres largos de las ciudades nuevas. «San Cristóbal» no (también hay en Ecatepec) ni «Delicias» (colonias).
  'IGUALA DE LA INDEPENDENCIA': 'IGUALA', 'COMITAN DE DOMINGUEZ': 'COMITAN', 'TULANCINGO DE BRAVO': 'TULANCINGO', 'HEROICA GUAYMAS': 'GUAYMAS',
  // 4.19.36: abreviaturas y nombres largos de las ciudades nuevas. «Ixtapa» solo no (también es delegación de Puerto Vallarta).
  'HIDALGO DEL PARRAL': 'PARRAL', 'LA PIEDAD DE CABADAS': 'LA PIEDAD', 'CD MANTE': 'CIUDAD MANTE', 'EL MANTE': 'CIUDAD MANTE',
  'CD VALLES': 'CIUDAD VALLES', 'JUCHITAN DE ZARAGOZA': 'JUCHITAN', 'IXTAPA ZIHUATANEJO': 'ZIHUATANEJO', 'TECATE BC': 'TECATE',
  // 4.19.37: abreviaturas y nombres largos; «Matehuala» como alias para ganarle a «SLP» (→ San Luis Potosí) en «Matehuala SLP».
  'CD GUZMAN': 'CIUDAD GUZMAN', 'ZAPOTLAN EL GRANDE': 'CIUDAD GUZMAN', 'CD ACUNA': 'CIUDAD ACUNA',
  MATEHUALA: 'MATEHUALA', 'LAGOS DE MORENO JAL': 'LAGOS DE MORENO', 'FRESNILLO ZAC': 'FRESNILLO',
  // 4.19.38: nombres largos y abreviaturas de las ciudades nuevas.
  'TEPATITLAN DE MORELOS': 'TEPATITLAN', 'SILAO DE LA VICTORIA': 'SILAO', 'APATZINGAN DE LA CONSTITUCION': 'APATZINGAN',
  'HEROICA CABORCA': 'CABORCA', 'BAHIAS DE HUATULCO': 'HUATULCO', 'SANTA CRUZ HUATULCO': 'HUATULCO', 'PTO ESCONDIDO': 'PUERTO ESCONDIDO',
  // 4.19.39: nombres largos de las ciudades nuevas; «Huajuapan de León» como alias para que no caiga en León por «LEON».
  'HUAJUAPAN DE LEON': 'HUAJUAPAN', 'SAN JUAN BAUTISTA TUXTEPEC': 'TUXTEPEC', 'AUTLAN DE NAVARRO': 'AUTLAN', 'HEROICA ZITACUARO': 'ZITACUARO',
  'PAPANTLA DE OLARTE': 'PAPANTLA', 'MINATITLAN VER': 'MINATITLAN',
  // 4.19.40: conurbado, abreviaturas y nombres largos; «Rioverde» como alias para ganarle a «SLP» en «Rioverde SLP».
  URIANGATO: 'MOROLEON', 'SAN MARTIN TEXMELUCAN': 'TEXMELUCAN', 'SN MARTIN TEXMELUCAN': 'TEXMELUCAN', RIOVERDE: 'RIOVERDE',
  'RIO VERDE SLP': 'RIOVERDE', 'TEZIUTLAN PUE': 'TEZIUTLAN',
  // 4.19.41: abreviaturas y nombres largos de las ciudades nuevas.
  'PTO PENASCO': 'PUERTO PENASCO', 'HEROICA CANANEA': 'CANANEA', 'HUEJUTLA DE REYES': 'HUEJUTLA', 'IXMIQUILPAN HGO': 'IXMIQUILPAN',
  'MONTEMORELOS NL': 'MONTEMORELOS', 'TIZIMIN YUC': 'TIZIMIN',
  // 4.19.42: «Ojinaga» y «Nuevo Casas Grandes» como alias para ganarle a «CHIH» (→ Chihuahua) en «Ojinaga Chih.»; nombres largos.
  OJINAGA: 'OJINAGA', 'NUEVO CASAS GRANDES': 'NUEVO CASAS GRANDES', 'NVO CASAS GRANDES': 'NUEVO CASAS GRANDES', 'CASAS GRANDES': 'NUEVO CASAS GRANDES',
  'SALVADOR ALVARADO': 'GUAMUCHIL', 'TENOSIQUE DE PINO SUAREZ': 'TENOSIQUE', 'PALENQUE CHIS': 'PALENQUE', 'AMECA JAL': 'AMECA',
  // 4.19.43: nombres largos y abreviaturas de las ciudades nuevas.
  'COSAMALOAPAN DE CARPIO': 'COSAMALOAPAN', 'HUAMANTLA TLAX': 'HUAMANTLA', 'CD APIZACO': 'APIZACO', 'APIZACO TLAX': 'APIZACO',
  'PATZCUARO MICH': 'PATZCUARO', 'ZACAPU MICH': 'ZACAPU', 'NAVOLATO SIN': 'NAVOLATO', 'PEROTE VER': 'PEROTE',
  // 4.19.44: nombres largos de las ciudades nuevas («Jiquilpan de Juárez» para no caer en Ciudad Juárez por «JUAREZ»).
  'SANTO DOMINGO TEHUANTEPEC': 'TEHUANTEPEC', 'TAXCO DE ALARCON': 'TAXCO', 'TLAPA DE COMONFORT': 'TLAPA', 'HEROICA CIUDAD DE TLAXIACO': 'TLAXIACO',
  'OCOSINGO CHIS': 'OCOSINGO', 'JIQUILPAN DE JUAREZ': 'JIQUILPAN', 'TEPEJI DEL RIO': 'TEPEJI', 'TEPEJI DEL RIO DE OCAMPO': 'TEPEJI', 'TAXCO GRO': 'TAXCO',
  // 4.19.45: nombres largos y abreviaturas de las ciudades nuevas («Xicotepec de Juárez» para no caer en Ciudad Juárez por «JUAREZ»).
  'ZACATLAN DE LAS MANZANAS': 'ZACATLAN', 'ZACATLAN PUE': 'ZACATLAN', 'TECAMACHALCO PUE': 'TECAMACHALCO', 'CHILAPA DE ALVAREZ': 'CHILAPA',
  'CHILAPA GRO': 'CHILAPA', 'COATEPEC VER': 'COATEPEC', 'SOMBRERETE ZAC': 'SOMBRERETE', 'COMPOSTELA NAY': 'COMPOSTELA',
  'XICOTEPEC DE JUAREZ': 'XICOTEPEC', 'XICOTEPEC PUE': 'XICOTEPEC',
  // 4.19.46: nombres largos y abreviaturas («Izúcar de Matamoros» para no caer en Matamoros; «Jojutla de Juárez» en Ciudad Juárez).
  'IZUCAR DE MATAMOROS': 'IZUCAR', 'IZUCAR PUE': 'IZUCAR', 'JOJUTLA DE JUAREZ': 'JOJUTLA', 'JOJUTLA MOR': 'JOJUTLA',
  'ATLACOMULCO DE FABELA': 'ATLACOMULCO', 'IXTLAHUACA DE RAYON': 'IXTLAHUACA', 'TEPEACA PUE': 'TEPEACA', 'COMALCALCO TAB': 'COMALCALCO',
  'MACUSPANA TAB': 'MACUSPANA', 'HUIXTLA CHIS': 'HUIXTLA',
  // 4.19.47: «Delicias» como alias para ganarle a «CHIH» (→ Chihuahua) en «Delicias Chih.»; nombres largos y abreviaturas. «Tulum»
  // solo no es alias (le ganaría a Cancún en «Plaza Av. Tulum Cancún»). «Ajijic» es del municipio de Chapala.
  DELICIAS: 'DELICIAS', 'CD DELICIAS': 'DELICIAS', 'TULUM QROO': 'TULUM', 'TULUM Q ROO': 'TULUM', 'TULUM QUINTANA ROO': 'TULUM',
  'OCOTLAN JAL': 'OCOTLAN', 'CHAPALA JAL': 'CHAPALA', AJIJIC: 'CHAPALA', 'JEREZ DE GARCIA SALINAS': 'JEREZ', 'JEREZ ZAC': 'JEREZ',
  'HUATABAMPO SON': 'HUATABAMPO',
  'TULA DE ALLENDE': 'TULA', 'TULA HGO': 'TULA',
  // 4.19.48: abreviaturas con estado y nombres largos («Pánuco» y «Tantoyuca» para ganarle a «VER» → Veracruz; «Motul» y «Ticul»
  // a «YUC» → Mérida; «Huetamo» a «MICH» → Morelia; «Teapa» y «Cunduacán» a «TAB» → Villahermosa).
  'TEAPA TAB': 'TEAPA', 'CUNDUACAN TAB': 'CUNDUACAN', 'PANUCO VER': 'PANUCO', 'TANTOYUCA VER': 'TANTOYUCA', 'MOTUL YUC': 'MOTUL',
  'MOTUL DE CARRILLO PUERTO': 'MOTUL', 'TICUL YUC': 'TICUL', 'HUETAMO MICH': 'HUETAMO', 'HUETAMO DE NUNEZ': 'HUETAMO',
  // 4.19.49: abreviaturas con estado y nombres largos («Amecameca de Juárez» para no caer en Ciudad Juárez; «Tamazunchale SLP»
  // para ganarle a «SLP» → San Luis Potosí; «Champotón Camp.» y «Calkiní Camp.» a Campeche).
  'CHAMPOTON CAMP': 'CHAMPOTON', 'CALKINI CAMP': 'CALKINI', CHOAPAS: 'LAS CHOAPAS', 'LAS CHOAPAS VER': 'LAS CHOAPAS',
  'ACAPONETA NAY': 'ACAPONETA', 'TAMAZUNCHALE SLP': 'TAMAZUNCHALE', 'AMECAMECA DE JUAREZ': 'AMECAMECA', 'AMECAMECA MEX': 'AMECAMECA',
  'HUEJOTZINGO PUE': 'HUEJOTZINGO',
  // 4.19.50: abreviaturas con estado y nombres largos («Tekax Yuc.», «Oxkutzcab Yuc.», «Izamal Yuc.» para ganarle a «YUC» → Mérida;
  // «Tamuín SLP» a «SLP» → San Luis Potosí; «Hecelchakán Camp.» a Campeche; «Tlaltenango de Sánchez Román», «Nochistlán de Mejía»).
  'TEKAX YUC': 'TEKAX', 'TEKAX DE ALVARO OBREGON': 'TEKAX', 'OXKUTZCAB YUC': 'OXKUTZCAB', 'IZAMAL YUC': 'IZAMAL',
  'HECELCHAKAN CAMP': 'HECELCHAKAN', 'TAMUIN SLP': 'TAMUIN', 'TLALTENANGO DE SANCHEZ ROMAN': 'TLALTENANGO', 'TLALTENANGO ZAC': 'TLALTENANGO',
  'NOCHISTLAN DE MEJIA': 'NOCHISTLAN', 'NOCHISTLAN ZAC': 'NOCHISTLAN',
  // 4.19.51: abreviaturas con «Jal.» y nombres largos («Yahualica de González Gallo», «Zacoalco de Torres», «Barra de Navidad» = Cihuatlán).
  'SAYULA JAL': 'SAYULA', 'TEOCALTICHE JAL': 'TEOCALTICHE', 'YAHUALICA DE GONZALEZ GALLO': 'YAHUALICA', 'YAHUALICA JAL': 'YAHUALICA',
  'CIHUATLAN JAL': 'CIHUATLAN', 'BARRA DE NAVIDAD': 'CIHUATLAN', 'MASCOTA JAL': 'MASCOTA', 'ZACOALCO DE TORRES': 'ZACOALCO', 'ZACOALCO JAL': 'ZACOALCO',
  // 4.19.52: abreviaturas con estado (para ganarle a «GTO», «MICH», «COAH», «HGO», «MOR», «VER») y nombres largos.
  'SALVATIERRA GTO': 'SALVATIERRA', 'CORTAZAR GTO': 'CORTAZAR', 'PURUANDIRO MICH': 'PURUANDIRO', 'PURUANDIRO DE CALDERON': 'PURUANDIRO',
  'PARRAS DE LA FUENTE': 'PARRAS', 'PARRAS COAH': 'PARRAS', 'HUICHAPAN HGO': 'HUICHAPAN', 'ZACATEPEC MOR': 'ZACATEPEC',
  'ZACATEPEC DE HIDALGO': 'ZACATEPEC', 'TLAPACOYAN VER': 'TLAPACOYAN',
  // 4.19.53: nombres largos («Tlacolula de Matamoros» para no caer en Matamoros, «Tecpan de Galeana») y abreviaturas con estado.
  'PINOTEPA NACIONAL': 'PINOTEPA', 'SANTIAGO PINOTEPA NACIONAL': 'PINOTEPA', 'PINOTEPA OAX': 'PINOTEPA', 'MIAHUATLAN DE PORFIRIO DIAZ': 'MIAHUATLAN',
  'MIAHUATLAN OAX': 'MIAHUATLAN', 'TLACOLULA DE MATAMOROS': 'TLACOLULA', 'TLACOLULA OAX': 'TLACOLULA', 'OMETEPEC GRO': 'OMETEPEC',
  'PETATLAN GRO': 'PETATLAN', 'TECPAN DE GALEANA': 'TECPAN', 'TECPAN GRO': 'TECPAN',
  // 4.19.54: nombres largos de Chiapas («Cintalapa de Figueroa», «Motozintla de Mendoza», «Ocozocoautla de Espinosa»).
  'CINTALAPA DE FIGUEROA': 'CINTALAPA', 'MOTOZINTLA DE MENDOZA': 'MOTOZINTLA', 'OCOZOCOAUTLA DE ESPINOSA': 'OCOZOCOAUTLA',
  // 4.19.55: nombres largos («Mixquiahuala de Juárez» para no caer en Ciudad Juárez), abreviaturas con estado (para ganarle a «MICH»,
  // «HGO», «PUE», «VER») y Jacona, conurbada de Zamora.
  'TACAMBARO DE CODALLOS': 'TACAMBARO', 'TACAMBARO MICH': 'TACAMBARO', 'MARAVATIO DE OCAMPO': 'MARAVATIO', 'MARAVATIO MICH': 'MARAVATIO',
  'YURECUARO MICH': 'YURECUARO', 'PARACHO MICH': 'PARACHO', 'PARACHO DE VERDUZCO': 'PARACHO', 'APAN HGO': 'APAN', 'TIZAYUCA HGO': 'TIZAYUCA',
  'MIXQUIAHUALA DE JUAREZ': 'MIXQUIAHUALA', 'MIXQUIAHUALA HGO': 'MIXQUIAHUALA', 'CHIGNAHUAPAN PUE': 'CHIGNAHUAPAN',
  'HUATUSCO DE CHICUELLAR': 'HUATUSCO', 'HUATUSCO VER': 'HUATUSCO', JACONA: 'ZAMORA', 'JACONA DE PLANCARTE': 'ZAMORA',
  // 4.19.56: nombres largos y abreviaturas con estado (para ganarle a «MEX», «QRO», «GTO», «HIDALGO»).
  'VALLE DE BRAVO MEX': 'VALLE DE BRAVO', 'TENANCINGO DE DEGOLLADO': 'TENANCINGO', 'TENANCINGO MEX': 'TENANCINGO',
  'TEJUPILCO DE HIDALGO': 'TEJUPILCO', 'TEJUPILCO MEX': 'TEJUPILCO', IXTAPAN: 'IXTAPAN DE LA SAL', 'IXTAPAN MEX': 'IXTAPAN DE LA SAL',
  'TEQUISQUIAPAN QRO': 'TEQUISQUIAPAN', 'DOLORES HIDALGO': 'DOLORES HIDALGO', 'DOLORES HIDALGO CUNA DE LA INDEPENDENCIA NACIONAL': 'DOLORES HIDALGO',
  'DOLORES HGO': 'DOLORES HIDALGO', 'DOLORES HIDALGO GTO': 'DOLORES HIDALGO', 'SAN JOSE ITURBIDE GTO': 'SAN JOSE ITURBIDE',
  'SN JOSE ITURBIDE': 'SAN JOSE ITURBIDE', 'VALLE DE SANTIAGO GTO': 'VALLE DE SANTIAGO', 'YURIRIA GTO': 'YURIRIA', IXTAPA: 'ZIHUATANEJO',
  // 4.19.57: nombres largos y abreviaturas con estado (para ganarle a «TAB», «VER», «TLAX», «MOR», «HGO», «CHIS», «MICH») y conurbadas.
  'HUIMANGUILLO TAB': 'HUIMANGUILLO', 'CATEMACO VER': 'CATEMACO', 'BACALAR Q ROO': 'BACALAR', 'BACALAR QROO': 'BACALAR',
  'CALPULALPAN TLAX': 'CALPULALPAN', 'YAUTEPEC DE ZARAGOZA': 'YAUTEPEC', 'YAUTEPEC MOR': 'YAUTEPEC', 'ZIMAPAN HGO': 'ZIMAPAN',
  'ZIMAPAN DE ZAVALA': 'ZIMAPAN', 'PIJIJIAPAN CHIS': 'PIJIJIAPAN', 'ZINAPECUARO DE FIGUEROA': 'ZINAPECUARO', 'ZINAPECUARO MICH': 'ZINAPECUARO',
  CHIAUTEMPAN: 'TLAXCALA', 'SANTA ANA CHIAUTEMPAN': 'TLAXCALA', UMAN: 'MERIDA', 'UMAN YUC': 'MERIDA',
  // 4.19.58: abreviaturas con estado (para ganarle a «Q ROO», «BCS», «JAL», «COL», «CAMP») y nombres largos.
  'ISLA MUJERES Q ROO': 'ISLA MUJERES', 'ISLA MUJERES QROO': 'ISLA MUJERES', 'STA ROSALIA': 'SANTA ROSALIA', 'SANTA ROSALIA BCS': 'SANTA ROSALIA',
  'STA ROSALIA BCS': 'SANTA ROSALIA', 'ZAPOTLANEJO JAL': 'ZAPOTLANEJO', 'ARMERIA COL': 'ARMERIA', 'CD DE ARMERIA': 'ARMERIA',
  'CIUDAD DE ARMERIA': 'ARMERIA', 'ETZATLAN JAL': 'ETZATLAN', 'HOPELCHEN CAMP': 'HOPELCHEN', 'TALPA DE ALLENDE': 'TALPA', 'TALPA JAL': 'TALPA',
  'TALPA DE ALLENDE JAL': 'TALPA', 'EL GRULLO JAL': 'EL GRULLO',
  // 4.19.59: abreviaturas con estado (para ganarle a «JAL», «OAX», «GRO», «MICH») y nombres largos.
  'LA BARCA JAL': 'LA BARCA', 'JOCOTEPEC JAL': 'JOCOTEPEC', 'ZAPOTILTIC JAL': 'ZAPOTILTIC', 'TECALITLAN JAL': 'TECALITLAN',
  'SAN PEDRO POCHUTLA': 'POCHUTLA', 'POCHUTLA OAX': 'POCHUTLA', 'ASUNCION NOCHIXTLAN': 'NOCHIXTLAN', 'NOCHIXTLAN OAX': 'NOCHIXTLAN',
  'TELOLOAPAN GRO': 'TELOLOAPAN', 'COTIJA DE LA PAZ': 'COTIJA', 'COTIJA MICH': 'COTIJA', 'TEPALCATEPEC MICH': 'TEPALCATEPEC',
  // 4.19.60: abreviaturas con estado (para ganarle a «JAL», «GTO», «GRO», «NAY») y nombres largos.
  'TEQUILA JAL': 'TEQUILA', 'SANTIAGO DE TEQUILA': 'TEQUILA', 'JALOSTOTITLAN JAL': 'JALOSTOTITLAN', 'PONCITLAN JAL': 'PONCITLAN',
  'TAPALPA JAL': 'TAPALPA', 'MAZAMITLA JAL': 'MAZAMITLA', 'ROMITA GTO': 'ROMITA', 'ARCELIA GRO': 'ARCELIA', 'TECUALA NAY': 'TECUALA',
  // 4.19.61: abreviaturas con estado (para ganarle a «AGS», «ZAC», «SLP», «NAY») y nombres cortos.
  'CALVILLO AGS': 'CALVILLO', 'RINCON DE ROMOS AGS': 'RINCON DE ROMOS', 'PABELLON AGS': 'PABELLON DE ARTEAGA', 'PABELLON DE ARTEAGA AGS': 'PABELLON DE ARTEAGA',
  'TEPEZALA AGS': 'TEPEZALA', 'JUCHIPILA ZAC': 'JUCHIPILA', 'VALPARAISO ZAC': 'VALPARAISO', 'XILITLA SLP': 'XILITLA', 'IXTLAN NAY': 'IXTLAN DEL RIO', 'IXTLAN DEL RIO NAY': 'IXTLAN DEL RIO',
  // 4.19.62: abreviaturas con estado (para ganarle a «HGO», «VER», «MOR», «COAH», «EDO MEX», «DGO») y nombres largos.
  'ACTOPAN HGO': 'ACTOPAN', 'ZACUALTIPAN HGO': 'ZACUALTIPAN', 'ZACUALTIPAN DE ANGELES': 'ZACUALTIPAN', 'JALTIPAN VER': 'JALTIPAN', 'JALTIPAN DE MORELOS': 'JALTIPAN',
  'CERRO AZUL VER': 'CERRO AZUL', 'TEPOZTLAN MOR': 'TEPOZTLAN', 'XOCHITEPEC MOR': 'XOCHITEPEC', 'MUZQUIZ COAH': 'MUZQUIZ', 'MELCHOR MUZQUIZ': 'MUZQUIZ',
  'JILOTEPEC MEX': 'JILOTEPEC', 'JILOTEPEC EDO MEX': 'JILOTEPEC', 'JILOTEPEC DE MOLINA ENRIQUEZ': 'JILOTEPEC', 'STGO PAPASQUIARO': 'SANTIAGO PAPASQUIARO', 'PAPASQUIARO': 'SANTIAGO PAPASQUIARO',
  'SANTIAGO PAPASQUIARO DGO': 'SANTIAGO PAPASQUIARO', 'CANATLAN DGO': 'CANATLAN',
  // 4.19.63: abreviaturas con estado (para ganarle a «MEX», «MICH», «DGO», «SLP», «SIN») y nombres largos.
  'TEPOTZOTLAN MEX': 'TEPOTZOTLAN', 'TEPOTZOTLAN EDO MEX': 'TEPOTZOTLAN', 'ACAMBAY MEX': 'ACAMBAY', 'ACAMBAY DE RUIZ CASTANEDA': 'ACAMBAY', 'TEMASCALCINGO MEX': 'TEMASCALCINGO',
  'TANGANCICUARO MICH': 'TANGANCICUARO', 'TANGANCICUARO DE ARISTA': 'TANGANCICUARO', 'TLAHUALILO DGO': 'TLAHUALILO', 'TLAHUALILO DE ZARAGOZA': 'TLAHUALILO', 'MAPIMI DGO': 'MAPIMI',
  'CHARCAS SLP': 'CHARCAS', 'CEDRAL SLP': 'CEDRAL', 'ELOTA SIN': 'ELOTA', 'LA CRUZ DE ELOTA': 'ELOTA',
  // 4.19.64: abreviaturas con estado (para ganarle a «NL», «COAH», «SIN», «JAL», «DGO») y nombres largos.
  'SABINAS HIDALGO NL': 'SABINAS HIDALGO', 'SABINAS HGO NL': 'SABINAS HIDALGO', 'SABINAS COAH': 'SABINAS',
  'NUEVA ROSITA COAH': 'NUEVA ROSITA', 'SAN JUAN DE SABINAS': 'NUEVA ROSITA', 'CUATROCIENEGAS': 'CUATRO CIENEGAS', 'CUATRO CIENEGAS DE CARRANZA': 'CUATRO CIENEGAS', 'CUATRO CIENEGAS COAH': 'CUATRO CIENEGAS',
  'EL FUERTE SIN': 'EL FUERTE',
  'ARANDAS JAL': 'ARANDAS', 'COLOTLAN JAL': 'COLOTLAN', 'CUENCAME DGO': 'CUENCAME', 'CUENCAME DE CENICEROS': 'CUENCAME',
  // 4.19.65: abreviaturas con estado (para ganarle a «PUE», «JAL», «MEX», «CHIH», «CHIS») y nombres largos.
  'ZACAPOAXTLA PUE': 'ZACAPOAXTLA', 'TLATLAUQUITEPEC PUE': 'TLATLAUQUITEPEC', 'TOTOTLAN JAL': 'TOTOTLAN', 'SAN MIGUEL EL ALTO JAL': 'SAN MIGUEL EL ALTO',
  'OJUELOS DE JALISCO': 'OJUELOS', 'OJUELOS JAL': 'OJUELOS', 'JOCOTITLAN MEX': 'JOCOTITLAN', 'JOCOTITLAN EDO MEX': 'JOCOTITLAN', 'TEMOAYA MEX': 'TEMOAYA', 'TEMOAYA EDO MEX': 'TEMOAYA',
  'GUACHOCHI CHIH': 'GUACHOCHI', 'ARRIAGA CHIS': 'ARRIAGA',
  // 4.19.66: abreviaturas con estado (para ganarle a «VER», «OAX», «SIN», «TLAX», «PUE», «MICH», «HGO») y nombres largos.
  'TLACOTALPAN VER': 'TLACOTALPAN', 'TEZONAPA VER': 'TEZONAPA', 'CIUDAD IXTEPEC': 'IXTEPEC', 'CD IXTEPEC': 'IXTEPEC', 'IXTEPEC OAX': 'IXTEPEC',
  'MOCORITO SIN': 'MOCORITO', 'ZACATELCO TLAX': 'ZACATELCO', 'ACATZINGO PUE': 'ACATZINGO', 'ACATZINGO DE HIDALGO': 'ACATZINGO',
  'CUITZEO MICH': 'CUITZEO', 'CUITZEO DEL PORVENIR': 'CUITZEO', 'TLAXCOAPAN HGO': 'TLAXCOAPAN',
  // 4.19.67: abreviaturas con estado (para ganarle a «JAL», «ZAC», «HGO», «VER», «PUE») y nombres largos.
  'JAMAY JAL': 'JAMAY', 'CHALCHIHUITES ZAC': 'CHALCHIHUITES', 'TECOZAUTLA HGO': 'TECOZAUTLA', 'ALTOTONGA VER': 'ALTOTONGA', 'NAOLINCO VER': 'NAOLINCO',
  'NAOLINCO DE VICTORIA': 'NAOLINCO', 'ZONGOLICA VER': 'ZONGOLICA', 'CUETZALAN PUE': 'CUETZALAN', 'CUETZALAN DEL PROGRESO': 'CUETZALAN',
  // 4.19.68: abreviaturas con estado (para ganarle a «VER», «OAX» y al alias «TUXTLA» de Tuxtla Gutiérrez), nombres largos y Metepec (conurbada de Toluca).
  'MISANTLA VER': 'MISANTLA', 'TIERRA BLANCA VER': 'TIERRA BLANCA', 'SAN ANDRES TUXTLA VER': 'SAN ANDRES TUXTLA', 'SAN ANDRES TUXTLA': 'SAN ANDRES TUXTLA',
  'SN ANDRES TUXTLA': 'SAN ANDRES TUXTLA', 'LOMA BONITA OAX': 'LOMA BONITA', 'MATIAS ROMERO OAX': 'MATIAS ROMERO', 'MATIAS ROMERO AVENDANO': 'MATIAS ROMERO',
  'CD MATIAS ROMERO': 'MATIAS ROMERO', 'CIUDAD MATIAS ROMERO': 'MATIAS ROMERO', 'VILLA DE ZAACHILA': 'ZAACHILA', 'ZAACHILA OAX': 'ZAACHILA',
  'EJUTLA DE CRESPO': 'EJUTLA', 'EJUTLA OAX': 'EJUTLA', 'PUTLA VILLA DE GUERRERO': 'PUTLA', 'PUTLA OAX': 'PUTLA', METEPEC: 'TOLUCA', 'METEPEC EDO MEX': 'TOLUCA',
  // 4.19.69: abreviaturas con estado (para ganarle a «MOR», «TLAX», «HGO», «VER», «CHIS», «GRO»), «Comalapa» y Chalco (conurbada).
  'AXOCHIAPAN MOR': 'AXOCHIAPAN', 'TLALTIZAPAN MOR': 'TLALTIZAPAN', 'TLALTIZAPAN DE ZAPATA': 'TLALTIZAPAN', 'PUENTE DE IXTLA MOR': 'PUENTE DE IXTLA',
  'TLAXCO TLAX': 'TLAXCO', 'TLAXCO DE MORELOS': 'TLAXCO', 'TEPEAPULCO HGO': 'TEPEAPULCO', 'TEOCELO VER': 'TEOCELO', 'MAPASTEPEC CHIS': 'MAPASTEPEC',
  'ESCUINTLA CHIS': 'ESCUINTLA', 'FRONTERA COMALAPA CHIS': 'FRONTERA COMALAPA', 'COMALAPA CHIS': 'FRONTERA COMALAPA', 'OLINALA GRO': 'OLINALA',
  CHALCO: 'CIUDAD DE MEXICO', 'CHALCO DE DIAZ COVARRUBIAS': 'CIUDAD DE MEXICO', 'CHALCO EDO MEX': 'CIUDAD DE MEXICO',
  // 4.19.70: abreviaturas con estado (para ganarle a «GRO», «PUE», «MICH») y nombres largos.
  'HUAMUXTITLAN GRO': 'HUAMUXTITLAN', 'COYUCA DE BENITEZ GRO': 'COYUCA DE BENITEZ', 'ATOYAC DE ALVAREZ GRO': 'ATOYAC DE ALVAREZ', 'ATOYAC GRO': 'ATOYAC DE ALVAREZ',
  'TIXTLA GRO': 'TIXTLA', 'TIXTLA DE GUERRERO': 'TIXTLA', 'CD ALTAMIRANO': 'CIUDAD ALTAMIRANO', 'ALTAMIRANO GRO': 'CIUDAD ALTAMIRANO',
  'PUNGARABATO': 'CIUDAD ALTAMIRANO', 'CHIETLA PUE': 'CHIETLA', 'AJALPAN PUE': 'AJALPAN', 'COALCOMAN MICH': 'COALCOMAN',
  'COALCOMAN DE VAZQUEZ PALLARES': 'COALCOMAN', 'TLALPUJAHUA MICH': 'TLALPUJAHUA', 'TLALPUJAHUA DE RAYON': 'TLALPUJAHUA',
  // 4.19.71: abreviaturas con estado (para ganarle a «VER», «SIN», «SON», «MICH») y nombres largos.
  'OZULUAMA VER': 'OZULUAMA', 'OZULUAMA DE MASCARENAS': 'OZULUAMA', 'TAMIAHUA VER': 'TAMIAHUA', 'TEMPOAL VER': 'TEMPOAL',
  'TEMPOAL DE SANCHEZ': 'TEMPOAL', 'CHICONTEPEC VER': 'CHICONTEPEC', 'CHICONTEPEC DE TEJEDA': 'CHICONTEPEC', 'TLALIXCOYAN VER': 'TLALIXCOYAN',
  'BADIRAGUATO SIN': 'BADIRAGUATO', 'CHOIX SIN': 'CHOIX', 'ETCHOJOA SON': 'ETCHOJOA', 'TANCITARO MICH': 'TANCITARO',
  // 4.19.72: abreviaturas con estado (para ganarle a «MICH», «MOR», «GRO», «MEX», «HGO») y nombres largos.
  'PERIBAN MICH': 'PERIBAN', 'PERIBAN DE RAMOS': 'PERIBAN', 'TOCUMBO MICH': 'TOCUMBO', 'TEPALCINGO MOR': 'TEPALCINGO',
  'JONACATEPEC MOR': 'JONACATEPEC', 'JONACATEPEC DE LEANDRO VALLE': 'JONACATEPEC', 'HUITZUCO GRO': 'HUITZUCO',
  'HUITZUCO DE LOS FIGUEROA': 'HUITZUCO', 'OTUMBA EDO MEX': 'OTUMBA', 'OTUMBA MEX': 'OTUMBA', 'OTUMBA DE GOMEZ FARIAS': 'OTUMBA',
  'METZTITLAN HGO': 'METZTITLAN', 'MOLANGO HGO': 'MOLANGO', 'MOLANGO DE ESCAMILLA': 'MOLANGO', 'KANTUNILKIN Q ROO': 'KANTUNILKIN',
  'KANTUNILKIN QROO': 'KANTUNILKIN',
  // 4.19.73: abreviaturas con estado (para ganarle a «JAL» y «GTO»).
  'TECOLOTLAN JAL': 'TECOLOTLAN', 'TOMATLAN JAL': 'TOMATLAN', 'PIHUAMO JAL': 'PIHUAMO', 'ACATIC JAL': 'ACATIC',
  'TEUCHITLAN JAL': 'TEUCHITLAN', 'TARIMORO GTO': 'TARIMORO', 'CUERAMARO GTO': 'CUERAMARO', 'HUANIMARO GTO': 'HUANIMARO',
  // 4.19.74: abreviaturas con estado (para ganarle a «GTO», «NAY», «JAL») y formas cortas.
  APASEO: 'APASEO EL GRANDE', 'APASEO GTO': 'APASEO EL GRANDE', 'APASEO EL GDE': 'APASEO EL GRANDE', 'APASEO EL ALTO GTO': 'APASEO EL ALTO', 'APASEO EL ALTO': 'APASEO EL ALTO',
  'CORONEO GTO': 'CORONEO', 'SANTIAGO IXCUINTLA NAY': 'SANTIAGO IXCUINTLA', 'STGO IXCUINTLA': 'SANTIAGO IXCUINTLA', IXCUINTLA: 'SANTIAGO IXCUINTLA',
  'TUXCUECA JAL': 'TUXCUECA', 'TONILA JAL': 'TONILA', 'ATOTONILCO EL ALTO JAL': 'ATOTONILCO EL ALTO', 'ATOTONILCO JAL': 'ATOTONILCO EL ALTO',
  'SAN JULIAN JAL': 'SAN JULIAN',
  // 4.19.75: abreviaturas con estado (para ganarle a «JAL», «GTO», «SLP») y nombres largos.
  'TALA JAL': 'TALA', 'ENCARNACION JAL': 'ENCARNACION DE DIAZ', ENCARNACION: 'ENCARNACION DE DIAZ', 'ENCARNACION DE DIAZ JAL': 'ENCARNACION DE DIAZ',
  'TIZAPAN JAL': 'TIZAPAN EL ALTO', 'TIZAPAN EL ALTO JAL': 'TIZAPAN EL ALTO', 'HUEJUQUILLA JAL': 'HUEJUQUILLA EL ALTO', HUEJUQUILLA: 'HUEJUQUILLA EL ALTO',
  'CUQUIO JAL': 'CUQUIO', 'JERECUARO GTO': 'JERECUARO', 'TARANDACUAO GTO': 'TARANDACUAO', 'MANUEL DOBLADO GTO': 'MANUEL DOBLADO',
  'CD MANUEL DOBLADO': 'MANUEL DOBLADO', 'CIUDAD MANUEL DOBLADO': 'MANUEL DOBLADO', 'PURISIMA DEL RINCON GTO': 'PURISIMA DEL RINCON',
  'PURISIMA GTO': 'PURISIMA DEL RINCON', 'SANTA CRUZ DE JUVENTINO ROSAS': 'JUVENTINO ROSAS', 'STA CRUZ DE JUVENTINO ROSAS': 'JUVENTINO ROSAS',
  'JUVENTINO ROSAS GTO': 'JUVENTINO ROSAS', 'VILLA DE REYES SLP': 'VILLA DE REYES',
  // 4.19.76: abreviaturas con estado (para ganarle a «JAL» y «ZAC») y nombres cortos («Acatlán Jal.», «Ixtlahuacán Jal.»).
  'AMATITAN JAL': 'AMATITAN', 'HOSTOTIPAQUILLO JAL': 'HOSTOTIPAQUILLO', 'ACATLAN JAL': 'ACATLAN DE JUAREZ', 'ACATLAN DE JUAREZ JAL': 'ACATLAN DE JUAREZ', 'ACATLAN DE JUAREZ JALISCO': 'ACATLAN DE JUAREZ',
  'VILLA CORONA JAL': 'VILLA CORONA', 'SAN MARTIN HIDALGO JAL': 'SAN MARTIN HIDALGO', 'UNION DE TULA JAL': 'UNION DE TULA',
  'TENAMAXTLAN JAL': 'TENAMAXTLAN', 'IXTLAHUACAN JAL': 'IXTLAHUACAN', 'IXTLAHUACAN DE LOS MEMBRILLOS': 'IXTLAHUACAN', 'IXTLAHUACAN DE LOS MEMBRILLOS JAL': 'IXTLAHUACAN',
  'JUANACATLAN JAL': 'JUANACATLAN', 'AYOTLAN JAL': 'AYOTLAN', 'OJOCALIENTE ZAC': 'OJOCALIENTE', 'MOYAHUA ZAC': 'MOYAHUA',
  'MOYAHUA DE ESTRADA': 'MOYAHUA',
  // 4.19.77: con estado (para ganarle a «JAL» y a «JUAREZ» → Cd. Juárez) y nombres largos; «El Salto Jal.» = Guadalajara (conurbado).
  'MEXTICACAN JAL': 'MEXTICACAN', 'TECHALUTA JAL': 'TECHALUTA', 'TECHALUTA DE MONTENEGRO': 'TECHALUTA', 'AMACUECA JAL': 'AMACUECA',
  'CHIQUILISTLAN JAL': 'CHIQUILISTLAN', 'MEZQUITIC JAL': 'MEZQUITIC', 'TOTATICHE JAL': 'TOTATICHE', 'QUITUPAN JAL': 'QUITUPAN',
  'VALLE DE JUAREZ': 'VALLE DE JUAREZ', 'VALLE DE JUAREZ JAL': 'VALLE DE JUAREZ','JILOTLAN JAL': 'JILOTLAN', 'JILOTLAN DE LOS DOLORES': 'JILOTLAN',
  'EL SALTO JAL': 'GUADALAJARA', 'EL SALTO JALISCO': 'GUADALAJARA',
  // 4.19.78: con estado (para ganarle a «JAL») y nombres cortos o largos; «Valle de Guadalupe» como alias para ganarle a «GUADALUPE» → Monterrey.
  'TONAYA JAL': 'TONAYA', 'TUXCACUESCO JAL': 'TUXCACUESCO', 'ATENGUILLO JAL': 'ATENGUILLO', 'ZAPOTLAN DEL REY JAL': 'ZAPOTLAN DEL REY',
  'UNION DE SAN ANTONIO JAL': 'UNION DE SAN ANTONIO', 'CANADAS DE OBREGON JAL': 'CANADAS DE OBREGON', 'CANADAS JAL': 'CANADAS DE OBREGON',
  'VALLE DE GUADALUPE': 'VALLE DE GUADALUPE', 'VALLE DE GUADALUPE JAL': 'VALLE DE GUADALUPE', 'CASIMIRO CASTILLO JAL': 'CASIMIRO CASTILLO', 'LA RESOLANA': 'CASIMIRO CASTILLO',
  'VILLA PURIFICACION JAL': 'VILLA PURIFICACION', 'PURIFICACION JAL': 'VILLA PURIFICACION',
  // 4.19.79: con estado (para ganarle a «JAL»); «El Tuito» = Cabo Corrientes (cabecera); «Atemajac Jal.» = Atemajac de Brizuela.
  'HUEJUCAR JAL': 'HUEJUCAR', 'CHIMALTITAN JAL': 'CHIMALTITAN', 'MIXTLAN JAL': 'MIXTLAN', 'GUACHINANGO JAL': 'GUACHINANGO',
  'CABO CORRIENTES JAL': 'CABO CORRIENTES', 'EL TUITO': 'CABO CORRIENTES', 'EL TUITO JAL': 'CABO CORRIENTES',
  'ATEMAJAC DE BRIZUELA JAL': 'ATEMAJAC DE BRIZUELA', 'ATEMAJAC JAL': 'ATEMAJAC DE BRIZUELA', 'JUCHITLAN JAL': 'JUCHITLAN', 'ATENGO JAL': 'ATENGO',
  // 4.19.80: con estado y nombres largos; «Ahualulco» suelto no (también SLP).
  'IXTLAHUACAN DEL RIO JAL': 'IXTLAHUACAN DEL RIO', 'AHUALULCO DE MERCADO JAL': 'AHUALULCO DE MERCADO', 'AHUALULCO JAL': 'AHUALULCO DE MERCADO',
  'BOLANOS JAL': 'BOLANOS', 'TEOCUITATLAN JAL': 'TEOCUITATLAN', 'TEOCUITATLAN DE CORONA': 'TEOCUITATLAN', 'TEOCUITATLAN DE CORONA JAL': 'TEOCUITATLAN',
  // 4.19.81: municipios de Jalisco que caían lejos por un homónimo: «Cuautitlán de García Barragán» caía en CDMX (alias «CUAUTITLAN»
  // de Cuautitlán Izcalli) y «Ejutla Jal.» en Ejutla (Oax.). Su nombre no cabe o choca como ciudad propia: van a la vecina más cercana
  // del catálogo (Casimiro Castillo, ~17 km; El Grullo, ~11 km). «Cuautitlán» y «Ejutla» sueltos no cambian.
  'CUAUTITLAN DE GARCIA BARRAGAN': 'CASIMIRO CASTILLO', 'CUAUTITLAN DE GARCIA BARRAGAN JAL': 'CASIMIRO CASTILLO', 'CUAUTITLAN DE GARCIA BARRAGAN JALISCO': 'CASIMIRO CASTILLO',
  'CUAUTITLAN JAL': 'CASIMIRO CASTILLO', 'CUAUTITLAN JALISCO': 'CASIMIRO CASTILLO', 'CUAUTITLAN DE GARCIA': 'CASIMIRO CASTILLO',
  'EJUTLA JAL': 'EL GRULLO', 'EJUTLA JALISCO': 'EL GRULLO',
  // 4.19.82: municipios de Jalisco con nombre > 20 letras o que chocaban («La Manzanilla de la Paz» caía en La Paz, BCS): van a la
  // vecina más cercana del catálogo (Mascota ~27 km, Mazamitla ~10/25 km, San Julián ~18 km). Sus palabras sueltas no cambian.
  'SAN SEBASTIAN DEL OESTE': 'MASCOTA', 'SAN SEBASTIAN DEL OESTE JAL': 'MASCOTA', 'SAN SEBASTIAN DEL OESTE JALISCO': 'MASCOTA',
  'CONCEPCION DE BUENOS AIRES': 'MAZAMITLA', 'CONCEPCION DE BUENOS AIRES JAL': 'MAZAMITLA', 'CONCEPCION DE BUENOS AIRES JALISCO': 'MAZAMITLA',
  'LA MANZANILLA DE LA PAZ': 'MAZAMITLA', 'LA MANZANILLA DE LA PAZ JAL': 'MAZAMITLA', 'MANZANILLA DE LA PAZ': 'MAZAMITLA', 'LA MANZANILLA JAL': 'MAZAMITLA',
  'SAN DIEGO DE ALEJANDRIA': 'SAN JULIAN', 'SAN DIEGO DE ALEJANDRIA JAL': 'SAN JULIAN', 'SAN DIEGO DE ALEJANDRIA JALISCO': 'SAN JULIAN',
  // 4.19.83: los municipios de Jalisco que aún no caían en ninguna ciudad. Nombre largo (> 20 letras) → vecina más cercana del catálogo;
  // homónimos de otros estados («Cocula», «Atoyac», «Tuxpan», «Magdalena», «Jesús María»…) sólo con «Jal.» / «Jalisco» (sueltos no cambian).
  // «San Juanito de Escobedo» antes caía en Monterrey por el alias «ESCOBEDO».
  'SAN JUAN DE LOS LAGOS': 'JALOSTOTITLAN', 'SAN JUAN DE LOS LAGOS JAL': 'JALOSTOTITLAN', 'SAN JUAN DE LOS LAGOS JALISCO': 'JALOSTOTITLAN', 'SN JUAN DE LOS LAGOS': 'JALOSTOTITLAN',
  'SAN JUANITO DE ESCOBEDO': 'AHUALULCO DE MERCADO', 'SAN JUANITO DE ESCOBEDO JAL': 'AHUALULCO DE MERCADO', 'SAN JUANITO JAL': 'AHUALULCO DE MERCADO',
  'ZAPOTITLAN DE VADILLO': 'TUXCACUESCO', 'ZAPOTITLAN DE VADILLO JAL': 'TUXCACUESCO', 'ZAPOTITLAN JAL': 'TUXCACUESCO', 'ZAPOTITLAN JALISCO': 'TUXCACUESCO',
  'SAN IGNACIO CERRO GORDO': 'ARANDAS', 'SAN IGNACIO CERRO GORDO JAL': 'ARANDAS',
  'SAN CRISTOBAL DE LA BARRANCA': 'IXTLAHUACAN DEL RIO', 'SAN CRISTOBAL DE LA BARRANCA JAL': 'IXTLAHUACAN DEL RIO',
  'SANTA MARIA DE LOS ANGELES': 'COLOTLAN', 'SANTA MARIA DE LOS ANGELES JAL': 'COLOTLAN',
  'TAMAZULA JAL': 'TAMAZULA DE GORDIANO', 'TAMAZULA JALISCO': 'TAMAZULA DE GORDIANO',
  'COCULA JAL': 'VILLA CORONA', 'COCULA JALISCO': 'VILLA CORONA', 'ATOYAC JAL': 'SAYULA', 'ATOYAC JALISCO': 'SAYULA',
  'DEGOLLADO JAL': 'AYOTLAN', 'DEGOLLADO JALISCO': 'AYOTLAN', 'EL ARENAL JAL': 'AMATITAN', 'EL ARENAL JALISCO': 'AMATITAN',
  'GOMEZ FARIAS JAL': 'CIUDAD GUZMAN', 'GOMEZ FARIAS JALISCO': 'CIUDAD GUZMAN', 'JESUS MARIA JAL': 'ARANDAS', 'JESUS MARIA JALISCO': 'ARANDAS',
  'LA HUERTA JAL': 'CASIMIRO CASTILLO', 'LA HUERTA JALISCO': 'CASIMIRO CASTILLO', 'MAGDALENA JAL': 'TEQUILA', 'MAGDALENA JALISCO': 'TEQUILA',
  'SAN GABRIEL JAL': 'TUXCACUESCO', 'SAN GABRIEL JALISCO': 'TUXCACUESCO', 'TUXPAN JAL': 'CIUDAD GUZMAN', 'TUXPAN JALISCO': 'CIUDAD GUZMAN',
  'TOLIMAN JAL': 'TUXCACUESCO', 'TOLIMAN JALISCO': 'TUXCACUESCO', 'VILLA GUERRERO JAL': 'TOTATICHE', 'VILLA GUERRERO JALISCO': 'TOTATICHE',
  'VILLA HIDALGO JAL': 'TEOCALTICHE', 'VILLA HIDALGO JALISCO': 'TEOCALTICHE', 'CUAUTLA JAL': 'ATENGO', 'CUAUTLA JALISCO': 'ATENGO',
  'AYUTLA JAL': 'ATENGO', 'AYUTLA JALISCO': 'ATENGO', 'SAN MARCOS JAL': 'ETZATLAN', 'SAN MARCOS JALISCO': 'ETZATLAN',
  'EL LIMON JAL': 'EL GRULLO', 'EL LIMON JALISCO': 'EL GRULLO',
  // 4.19.84: «Santa María del Oro» (homónimo en Jal., Nay. y Dgo.) sólo con estado: Jal. → Quitupan (vecina más cercana; antes «… Jalisco» caía en
  // Guadalajara por el estado) y Nay. → Tepic (a ~30 km). Suelto y el de Durango siguen sin ciudad. «Manuel M. Diéguez» es su nombre anterior (Jal.).
  'SANTA MARIA DEL ORO JAL': 'QUITUPAN', 'SANTA MARIA DEL ORO JALISCO': 'QUITUPAN', 'STA MARIA DEL ORO JAL': 'QUITUPAN', 'MANUEL M DIEGUEZ': 'QUITUPAN',
  'SANTA MARIA DEL ORO NAY': 'TEPIC', 'SANTA MARIA DEL ORO NAYARIT': 'TEPIC', 'STA MARIA DEL ORO NAY': 'TEPIC',
  // 4.19.85: municipios de Guanajuato a la vecina más cercana del catálogo. Antes «San Luis de la Paz» caía en San Luis Potosí,
  // «Santa Catarina Gto.» en Monterrey y «Tierra Blanca Gto.» en Tierra Blanca (Ver.); el resto no caía en ninguna ciudad.
  // «San Miguel de Allende» no cabe como ciudad propia (21 letras) → Dolores Hidalgo. Homónimos sólo con «Gto.»/«Guanajuato».
  'SAN LUIS DE LA PAZ': 'SAN JOSE ITURBIDE', 'SAN MIGUEL DE ALLENDE': 'DOLORES HIDALGO', 'SAN MIGUEL ALLENDE': 'DOLORES HIDALGO', 'SN MIGUEL DE ALLENDE': 'DOLORES HIDALGO',
  'SAN DIEGO DE LA UNION': 'DOLORES HIDALGO', 'SAN FELIPE TORRES MOCHAS': 'DOLORES HIDALGO', 'SAN FELIPE GTO': 'DOLORES HIDALGO', 'SAN FELIPE GUANAJUATO': 'DOLORES HIDALGO',
  'SAN FRANCISCO DEL RINCON': 'PURISIMA DEL RINCON', 'SAN FCO DEL RINCON': 'PURISIMA DEL RINCON', 'SN FCO DEL RINCON': 'PURISIMA DEL RINCON',
  'DOCTOR MORA': 'SAN JOSE ITURBIDE', 'DR MORA': 'SAN JOSE ITURBIDE', 'SANTA CATARINA GTO': 'SAN JOSE ITURBIDE', 'SANTA CATARINA GUANAJUATO': 'SAN JOSE ITURBIDE',
  'TIERRA BLANCA GTO': 'SAN JOSE ITURBIDE', 'TIERRA BLANCA GUANAJUATO': 'SAN JOSE ITURBIDE', 'VICTORIA GTO': 'SAN JOSE ITURBIDE', 'VICTORIA GUANAJUATO': 'SAN JOSE ITURBIDE',
  'ABASOLO GTO': 'HUANIMARO', 'ABASOLO GUANAJUATO': 'HUANIMARO', 'COMONFORT GTO': 'CELAYA', 'COMONFORT GUANAJUATO': 'CELAYA',
  'VILLAGRAN GTO': 'CORTAZAR', 'VILLAGRAN GUANAJUATO': 'CORTAZAR', 'JARAL DEL PROGRESO': 'VALLE DE SANTIAGO',
  'PUEBLO NUEVO GTO': 'IRAPUATO', 'PUEBLO NUEVO GUANAJUATO': 'IRAPUATO', 'GUANAJUATO CAPITAL': 'SILAO',
  // 4.19.86: municipios de Querétaro a la vecina más cercana. Antes «Pedro Escobedo» caía en Monterrey (alias «ESCOBEDO») y «Landa de
  // Matamoros» en Matamoros (Tamps.); «Cadereyta Qro.», «Colón Qro.» y «San Joaquín Qro.» en la capital por el estado. Corregidora es conurbada
  // (sólo con estado: «Corregidora» suelto es calle común).
  'CORREGIDORA QRO': 'QUERETARO', 'CORREGIDORA QUERETARO': 'QUERETARO', 'EL PUEBLITO': 'QUERETARO', HUIMILPAN: 'QUERETARO', 'PEDRO ESCOBEDO': 'SAN JUAN DEL RIO',
  'EZEQUIEL MONTES': 'TEQUISQUIAPAN', 'CADEREYTA QRO': 'TEQUISQUIAPAN', 'CADEREYTA QUERETARO': 'TEQUISQUIAPAN', 'CADEREYTA DE MONTES': 'TEQUISQUIAPAN',
  'COLON QRO': 'TEQUISQUIAPAN', 'COLON QUERETARO': 'TEQUISQUIAPAN', 'TOLIMAN QRO': 'TEQUISQUIAPAN', 'TOLIMAN QUERETARO': 'TEQUISQUIAPAN', /* «Tolimán» suelto no: también hay uno en Jal. */
  'SAN JOAQUIN QRO': 'ZIMAPAN', 'SAN JOAQUIN QUERETARO': 'ZIMAPAN', 'LANDA DE MATAMOROS': 'JALPAN DE SERRA', 'PINAL DE AMOLES': 'JALPAN DE SERRA',
  'ARROYO SECO QRO': 'JALPAN DE SERRA', 'ARROYO SECO QUERETARO': 'JALPAN DE SERRA', PENAMILLER: 'JALPAN DE SERRA', 'JALPAN QRO': 'JALPAN DE SERRA',
  'JALPAN QUERETARO': 'JALPAN DE SERRA', 'AMEALCO DE BONFIL': 'AMEALCO', 'AMEALCO QRO': 'AMEALCO',
  // 4.19.87: municipios de Zacatecas a la vecina más cercana. Antes «Guadalupe Zac.» y «Monte Escobedo» caían en Monterrey, «Santa María de la
  // Paz» en La Paz (BCS) y «Benito Juárez Zac.» en Ciudad Juárez. Guadalupe, Vetagrande y Calera son conurbadas de Zacatecas. Homónimos
  // (Guadalupe, Calera, Villanueva, Loreto, Jalpa, Tabasco, Nieves, Juan Aldama, Benito Juárez) sólo con estado.
  'GUADALUPE ZAC': 'ZACATECAS', 'GUADALUPE ZACATECAS': 'ZACATECAS', VETAGRANDE: 'ZACATECAS', 'CALERA ZAC': 'ZACATECAS', 'CALERA ZACATECAS': 'ZACATECAS',
  'CALERA DE VICTOR ROSALES': 'ZACATECAS', 'VICTOR ROSALES': 'ZACATECAS', 'MONTE ESCOBEDO': 'VALPARAISO', 'SANTA MARIA DE LA PAZ': 'JUCHIPILA',
  'BENITO JUAREZ ZAC': 'TLALTENANGO', 'BENITO JUAREZ ZACATECAS': 'TLALTENANGO', TEPECHITLAN: 'TLALTENANGO', MOMAX: 'TLALTENANGO', ATOLINGA: 'TLALTENANGO',
  'JALPA ZAC': 'JUCHIPILA', 'JALPA ZACATECAS': 'JUCHIPILA', 'TABASCO ZAC': 'CALVILLO', 'TABASCO ZACATECAS': 'CALVILLO',
  'VILLANUEVA ZAC': 'JEREZ', 'VILLANUEVA ZACATECAS': 'JEREZ', 'LORETO ZAC': 'TEPEZALA', 'LORETO ZACATECAS': 'TEPEZALA', 'LUIS MOYA': 'OJOCALIENTE',
  'VILLA DE COS': 'FRESNILLO', 'RIO GRANDE ZAC': 'RIO GRANDE', 'SAIN ALTO': 'RIO GRANDE', 'MIGUEL AUZA': 'RIO GRANDE', 'JUAN ALDAMA ZAC': 'RIO GRANDE',
  'JUAN ALDAMA ZACATECAS': 'RIO GRANDE', 'NIEVES ZAC': 'RIO GRANDE', 'NIEVES ZACATECAS': 'RIO GRANDE',
  // 4.19.88: municipios de Aguascalientes a la vecina más cercana del catálogo (antes con estado caían todos en la capital, y sin estado
  // en ninguna). San Francisco de los Romo y Jesús María son conurbadas de Aguascalientes. Homónimos (Jesús María, Asientos, El Llano,
  // San José de Gracia, Pabellón) sólo con estado.
  'SAN FRANCISCO DE LOS ROMO': 'AGUASCALIENTES', 'SAN FCO DE LOS ROMO': 'AGUASCALIENTES', COSIO: 'RINCON DE ROMOS', 'COSIO AGS': 'RINCON DE ROMOS',
  'ASIENTOS AGS': 'TEPEZALA', 'ASIENTOS AGUASCALIENTES': 'TEPEZALA', 'SAN JOSE DE GRACIA AGS': 'PABELLON DE ARTEAGA',
  'SAN JOSE DE GRACIA AGUASCALIENTES': 'PABELLON DE ARTEAGA', 'PABELLON AGS': 'PABELLON DE ARTEAGA', 'JESUS MARIA AGS': 'AGUASCALIENTES',
  // 4.19.89: Colima y Nayarit a la vecina más cercana. Antes «Comala» caía en Frontera Comalapa (Chis.) por nombre parcial, «Minatitlán
  // Col.» en Minatitlán (Ver.) e «Ixtlahuacán Col.» en Ixtlahuacán de los Membrillos (Jal.). Comala, Coquimatlán, Villa de Álvarez y
  // Cuauhtémoc son conurbadas de Colima; Xalisco de Tepic; Bahía de Banderas de Puerto Vallarta. Homónimos (Cuauhtémoc, Minatitlán,
  // Ixtlahuacán, San Blas, Ahuacatlán, Jala, Tuxpan, Ruiz, Las Varas) sólo con estado. Del Nayar (sierra) queda sin ciudad.
  COMALA: 'COLIMA', 'COMALA COL': 'COLIMA', 'COMALA COLIMA': 'COLIMA', COQUIMATLAN: 'COLIMA', 'CUAUHTEMOC COL': 'COLIMA',
  'MINATITLAN COL': 'COLIMA', 'MINATITLAN COLIMA': 'COLIMA', 'IXTLAHUACAN COL': 'TECOMAN', 'IXTLAHUACAN COLIMA': 'TECOMAN',
  XALISCO: 'TEPIC', 'XALISCO NAY': 'TEPIC', 'BAHIA DE BANDERAS': 'PUERTO VALLARTA', BUCERIAS: 'PUERTO VALLARTA', SAYULITA: 'PUERTO VALLARTA',
  'VALLE DE BANDERAS': 'PUERTO VALLARTA', 'SAN BLAS NAY': 'SANTIAGO IXCUINTLA', 'SAN BLAS NAYARIT': 'SANTIAGO IXCUINTLA',
  'AHUACATLAN NAY': 'IXTLAN DEL RIO', 'AHUACATLAN NAYARIT': 'IXTLAN DEL RIO', 'AMATLAN DE CANAS': 'IXTLAN DEL RIO', 'JALA NAY': 'IXTLAN DEL RIO',
  'JALA NAYARIT': 'IXTLAN DEL RIO', 'SAN PEDRO LAGUNILLAS': 'COMPOSTELA', 'LAS VARAS NAY': 'COMPOSTELA', 'LA PENITA DE JALTEMBA': 'COMPOSTELA',
  'PENITA DE JALTEMBA': 'COMPOSTELA', 'RINCON DE GUAYABITOS': 'COMPOSTELA', GUAYABITOS: 'COMPOSTELA', ROSAMORADA: 'SANTIAGO IXCUINTLA',
  'RUIZ NAY': 'SANTIAGO IXCUINTLA', 'RUIZ NAYARIT': 'SANTIAGO IXCUINTLA', 'TUXPAN NAY': 'SANTIAGO IXCUINTLA', 'TUXPAN NAYARIT': 'SANTIAGO IXCUINTLA',
  HUAJICORI: 'ACAPONETA', 'LA YESCA': 'HOSTOTIPAQUILLO',
  // 4.19.90: San Luis Potosí a la vecina más cercana del catálogo. Antes «Villa de Arriaga» caía en Arriaga (Chis.), «Villa Juárez SLP» en
  // Cd. Juárez y «Villa de Guadalupe», «San Nicolás Tolentino», «Santa Catarina SLP» y «Tanquián de Escobedo» en Monterrey; homónimos
  // con estado («Huehuetlán SLP», «Lagunillas SLP»…) caían en la capital aunque estén en la Huasteca. Homónimos sólo con estado
  // («SLP», «S.L.P.», «San Luis Potosí»); los de nombre propio también sueltos.
  'CERRO DE SAN PEDRO': 'SAN LUIS POTOSI', MEXQUITIC: 'SAN LUIS POTOSI', 'MEXQUITIC DE CARMONA': 'SAN LUIS POTOSI', 'VILLA DE POZOS': 'SAN LUIS POTOSI',
  'SAN NICOLAS TOLENTINO': 'SAN LUIS POTOSI', 'ARMADILLO DE LOS INFANTE': 'SAN LUIS POTOSI', 'VILLA DE ARISTA': 'SAN LUIS POTOSI',
  'VILLA DE ARRIAGA': 'OJUELOS', 'VILLA DE RAMOS': 'OJOCALIENTE', 'SALINAS DE HIDALGO': 'OJOCALIENTE', 'SANTA MARIA DEL RIO': 'VILLA DE REYES',
  'TIERRA NUEVA SLP': 'VILLA DE REYES', 'REAL DE CATORCE': 'CEDRAL', VANEGAS: 'CEDRAL',
  'VILLA DE LA PAZ SLP': 'MATEHUALA', GUADALCAZAR: 'SAN LUIS POTOSI', 'CIUDAD FERNANDEZ': 'RIOVERDE', 'CD FERNANDEZ': 'RIOVERDE',
  'CIUDAD DEL MAIZ': 'RIOVERDE', 'CD DEL MAIZ': 'RIOVERDE', ALAQUINES: 'RIOVERDE', 'SAN CIRO DE ACOSTA': 'RIOVERDE', TAMASOPO: 'CIUDAD VALLES',
  'EL NARANJO SLP': 'CIUDAD MANTE', EBANO: 'PANUCO', 'EBANO SLP': 'PANUCO', 'SAN VICENTE TANCUAYALAB': 'TEMPOAL', TANCUAYALAB: 'TEMPOAL',
  'TANQUIAN DE ESCOBEDO': 'TEMPOAL', TANQUIAN: 'TEMPOAL', TANCANHUITZ: 'XILITLA', 'TANCANHUITZ DE SANTOS': 'XILITLA', AQUISMON: 'XILITLA',
  'AXTLA DE TERRAZAS': 'XILITLA', AXTLA: 'XILITLA', MATLAPA: 'TAMAZUNCHALE', 'SAN MARTIN CHALCHICUAUTLA': 'TAMAZUNCHALE', TAMPAMOLON: 'XILITLA',
  'TAMPAMOLON CORONA': 'XILITLA', TAMPACAN: 'TAMAZUNCHALE', TANLAJAS: 'XILITLA',
  ...(() => {
    const m = {}, vecina = { 'VILLA JUAREZ': 'RIOVERDE', 'VILLA DE GUADALUPE': 'MATEHUALA', 'SANTA CATARINA': 'CIUDAD VALLES', 'SANTO DOMINGO': 'CHARCAS',
      MOCTEZUMA: 'CHARCAS', CARDENAS: 'RIOVERDE', RAYON: 'RIOVERDE', LAGUNILLAS: 'JALPAN DE SERRA', HUEHUETLAN: 'XILITLA', COXCATLAN: 'XILITLA',
      'SAN ANTONIO': 'XILITLA', CERRITOS: 'RIOVERDE', SALINAS: 'OJOCALIENTE', 'TIERRA NUEVA': 'VILLA DE REYES', 'EL NARANJO': 'CIUDAD MANTE',
      'VILLA DE LA PAZ': 'MATEHUALA', VENADO: 'CHARCAS', CATORCE: 'CEDRAL', ZARAGOZA: 'SAN LUIS POTOSI', 'VILLA HIDALGO': 'SAN LUIS POTOSI', AHUALULCO: 'SAN LUIS POTOSI' };
    for (const [k, v] of Object.entries(vecina)) for (const e of ['SLP', 'S L P', 'SAN LUIS POTOSI', 'SAN LUIS']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.91: Durango a la vecina más cercana del catálogo. Antes «San Juan del Río Dgo.» caía en San Juan del Río (Qro.), «Pánuco de
  // Coronado» en Pánuco (Ver.), «San Luis del Cordero» en San Luis Potosí y «Guadalupe Victoria Dgo.» en Monterrey; Lerdo (conurbada
  // con Torreón) y la mayoría de los municipios no caían en ninguna. Homónimos sólo con estado («Dgo.», «Durango»).
  'CIUDAD LERDO': 'TORREON', 'CD LERDO': 'TORREON', 'NOMBRE DE DIOS': 'DURANGO', TEPEHUANES: 'SANTIAGO PAPASQUIARO', 'SANTIAGO PAPASQUIARO DURANGO': 'SANTIAGO PAPASQUIARO',
  'PENON BLANCO': 'CUENCAME', NAZAS: 'CUENCAME', POANAS: 'SOMBRERETE', SUCHIL: 'CHALCHIHUITES', TOPIA: 'CULIACAN', GUANACEVI: 'SANTIAGO PAPASQUIARO',
  'CONETO DE COMONFORT': 'CANATLAN', CONETO: 'CANATLAN', OTAEZ: 'SANTIAGO PAPASQUIARO', TAYOLTITA: 'ELOTA', BERMEJILLO: 'MAPIMI', 'NUEVO IDEAL': 'SANTIAGO PAPASQUIARO',
  'SAN PEDRO DEL GALLO': 'MAPIMI', 'SAN LUIS DEL CORDERO': 'MAPIMI', 'PANUCO DE CORONADO': 'CANATLAN', 'GENERAL SIMON BOLIVAR': 'CUENCAME',
  'GRAL SIMON BOLIVAR': 'CUENCAME', 'SAN JUAN DE GUADALUPE': 'RIO GRANDE', 'VILLA OCAMPO': 'PARRAL', 'VILLA HIDALGO DGO': 'PARRAL',
  ...(() => {
    const m = {}, vecina = { LERDO: 'TORREON', 'GUADALUPE VICTORIA': 'CUENCAME', 'VICENTE GUERRERO': 'CHALCHIHUITES', 'PUEBLO NUEVO': 'DURANGO', 'EL SALTO': 'DURANGO',
      TAMAZULA: 'CULIACAN', 'SANTA MARIA DEL ORO': 'SANTIAGO PAPASQUIARO', 'EL ORO': 'SANTIAGO PAPASQUIARO', RODEO: 'CANATLAN', MEZQUITAL: 'CHALCHIHUITES',
      'VILLA UNION': 'SOMBRERETE', HIDALGO: 'PARRAL', OCAMPO: 'PARRAL', INDE: 'SANTIAGO PAPASQUIARO', 'SIMON BOLIVAR': 'CUENCAME', CANELAS: 'CULIACAN',
      'SAN DIMAS': 'ELOTA', CEBALLOS: 'MAPIMI', 'FRANCISCO I MADERO': 'CANATLAN', 'SANTA CLARA': 'CUENCAME', 'SAN BERNARDO': 'PARRAL',
      'SAN JUAN DEL RIO': 'CANATLAN', 'SAN JUAN DE GUADALUPE': 'RIO GRANDE' };
    for (const [k, v] of Object.entries(vecina)) for (const e of ['DGO', 'DURANGO']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.92: Coahuila a la vecina más cercana del catálogo. Antes «Matamoros Coah.» caía en Matamoros (Tamps.), «Juárez Coah.» en
  // Cd. Juárez y «Escobedo Coah.» en Monterrey; San Pedro de las Colonias, Arteaga, Castaños, Frontera y la mayoría no caían en ninguna.
  // Homónimos sólo con estado («Coah.», «Coahuila»).
  'SAN PEDRO DE LAS COLONIAS': 'TORREON', 'GENERAL CEPEDA': 'SALTILLO', 'GRAL CEPEDA': 'SALTILLO', CASTANOS: 'MONCLOVA', 'SAN BUENAVENTURA': 'MONCLOVA',
  NADADORES: 'MONCLOVA', VIESCA: 'PARRAS', 'SIERRA MOJADA': 'TLAHUALILO', CANDELA: 'SABINAS HIDALGO', LAMADRID: 'CUATRO CIENEGAS', PALAU: 'MUZQUIZ',
  ...(() => {
    const m = {}, vecina = { 'SAN PEDRO': 'TORREON', MATAMOROS: 'TORREON', 'FRANCISCO I MADERO': 'TORREON', ARTEAGA: 'SALTILLO', FRONTERA: 'MONCLOVA',
      ALLENDE: 'PIEDRAS NEGRAS', MORELOS: 'PIEDRAS NEGRAS', ZARAGOZA: 'PIEDRAS NEGRAS', NAVA: 'PIEDRAS NEGRAS', OCAMPO: 'CUATRO CIENEGAS',
      PROGRESO: 'SABINAS', JUAREZ: 'SABINAS', ESCOBEDO: 'MONCLOVA', ABASOLO: 'MONCLOVA', SACRAMENTO: 'MONCLOVA', HIDALGO: 'NUEVO LAREDO',
      GUERRERO: 'PIEDRAS NEGRAS', 'VILLA UNION': 'PIEDRAS NEGRAS', JIMENEZ: 'CIUDAD ACUNA' };
    for (const [k, v] of Object.entries(vecina)) for (const e of ['COAH', 'COAHUILA']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.93: Michoacán a la vecina más cercana del catálogo. Antes «Gabriel Zamora» caía en Zamora (está junto a Uruapan),
  // «Álvaro Obregón Mich.» en CDMX y «Juárez Mich.» en Cd. Juárez; Ciudad Hidalgo, Los Reyes, Quiroga, Nueva Italia y casi todos
  // los demás no caían en ninguna. Homónimos (Hidalgo, Morelos, Tuxpan, Ocampo, Ixtlán, Vista Hermosa, Lázaro Cárdenas…) sólo con estado.
  INDAPARAPEO: 'ZINAPECUARO', QUERENDARO: 'ZINAPECUARO', TZINTZUNTZAN: 'PATZCUARO', ERONGARICUARO: 'PATZCUARO', 'SANTA CLARA DEL COBRE': 'PATZCUARO',
  'SALVADOR ESCALANTE': 'PATZCUARO', HUIRAMBA: 'PATZCUARO', 'ARIO DE ROSALES': 'TACAMBARO', TURICATO: 'TACAMBARO', NOCUPETARO: 'TACAMBARO',
  CARACUARO: 'TACAMBARO', 'LA HUACANA': 'TACAMBARO', CHURUMUCO: 'TACAMBARO', 'NUEVO PARANGARICUTIRO': 'URUAPAN', 'GABRIEL ZAMORA': 'URUAPAN',
  LOMBARDIA: 'URUAPAN', 'NUEVO URECHO': 'URUAPAN', ZIRACUARETIRO: 'URUAPAN', TARETAN: 'URUAPAN', TINGAMBATO: 'URUAPAN', CHERAN: 'PARACHO',
  NAHUATZEN: 'PARACHO', CHARAPAN: 'PARACHO', 'LOS REYES DE SALGADO': 'PERIBAN', TINGUINDIN: 'TOCUMBO', TANGAMANDAPIO: 'ZAMORA', CHAVINDA: 'ZAMORA',
  ECUANDUREO: 'ZAMORA', CHILCHOTA: 'TANGANCICUARO', PUREPERO: 'TANGANCICUARO', TLAZAZALCA: 'TANGANCICUARO', PENJAMILLO: 'LA PIEDAD', NUMARAN: 'LA PIEDAD',
  PANINDICUARO: 'ZACAPU', COENEO: 'ZACAPU', HUANIQUEO: 'PURUANDIRO', ANGAMACUTIRO: 'PURUANDIRO', 'PASTOR ORTIZ': 'HUANIMARO', 'JOSE SIXTO VERDUZCO': 'HUANIMARO',
  TANHUATO: 'YURECUARO', BRISENAS: 'LA BARCA', 'BRISENAS DE MATAMOROS': 'LA BARCA', VILLAMAR: 'JIQUILPAN', PAJACUARAN: 'SAHUAYO', COJUMATLAN: 'SAHUAYO',
  'COJUMATLAN DE REGULES': 'SAHUAYO', 'MARCOS CASTELLANOS': 'MAZAMITLA', 'NUEVA ITALIA': 'APATZINGAN', MUGICA: 'APATZINGAN', PARACUARO: 'APATZINGAN',
  TUMBISCATIO: 'APATZINGAN', AGUILILLA: 'COALCOMAN', CHINICUILA: 'COALCOMAN', COAHUAYANA: 'TECOMAN', TIQUICHEO: 'HUETAMO', TUZANTLA: 'ZITACUARO',
  SUSUPUATO: 'ZITACUARO', JUNGAPEO: 'ZITACUARO', ANGANGUEO: 'ZITACUARO', APORO: 'MARAVATIO', IRIMBO: 'MARAVATIO', SENGUIO: 'MARAVATIO',
  CONTEPEC: 'TLALPUJAHUA', 'EPITACIO HUERTA': 'CORONEO', ACUITZIO: 'MORELIA', TZITZIO: 'MORELIA', COPANDARO: 'CUITZEO', CHUCANDIRO: 'CUITZEO', 'SANTA ANA MAYA': 'CUITZEO',
  ...(() => {
    const m = {}, vecina = { 'LAZARO CARDENAS': 'ZIHUATANEJO', 'CIUDAD LAZARO CARDENAS': 'ZIHUATANEJO', HIDALGO: 'MARAVATIO', 'CIUDAD HIDALGO': 'MARAVATIO',
      CHARO: 'MORELIA', 'ALVARO OBREGON': 'MORELIA', QUIROGA: 'PATZCUARO', LAGUNILLAS: 'PATZCUARO', ARIO: 'TACAMBARO', MADERO: 'TACAMBARO', 'VILLA MADERO': 'TACAMBARO',
      'LOS REYES': 'PERIBAN', 'SAN JUAN NUEVO': 'URUAPAN', MORELOS: 'PURUANDIRO', 'VILLA MORELOS': 'PURUANDIRO', IXTLAN: 'YURECUARO', 'VISTA HERMOSA': 'LA BARCA',
      'VENUSTIANO CARRANZA': 'SAHUAYO', REGULES: 'SAHUAYO', 'SAN JOSE DE GRACIA': 'MAZAMITLA', BUENAVISTA: 'TEPALCATEPEC', AQUILA: 'COALCOMAN', ARTEAGA: 'APATZINGAN',
      'SAN LUCAS': 'HUETAMO', JUAREZ: 'ZITACUARO', 'BENITO JUAREZ': 'ZITACUARO', TUXPAN: 'ZITACUARO', OCAMPO: 'ZITACUARO' };
    for (const [k, v] of Object.entries(vecina)) for (const e of ['MICH', 'MICHOACAN']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.94: Nuevo León a la vecina más cercana del catálogo. Antes «Juárez NL» caía en Cd. Juárez y «General Terán/Zuazua/Bravo»
  // salían como virtuales; García, Cadereyta, Pesquería, Salinas Victoria, Ciénega de Flores y casi todo el resto no caían en ninguna.
  // Homónimos (Juárez, Santiago, Allende, García, Hidalgo, Anáhuac, China, Dr. González…) sólo con estado («NL», «Nuevo León»).
  'CADEREYTA JIMENEZ': 'MONTERREY', 'SALINAS VICTORIA': 'MONTERREY', 'CIENEGA DE FLORES': 'MONTERREY', 'GENERAL ZUAZUA': 'MONTERREY', 'GRAL ZUAZUA': 'MONTERREY',
  ZUAZUA: 'MONTERREY', PESQUERIA: 'MONTERREY', 'VILLA DE GARCIA': 'MONTERREY', 'CIUDAD BENITO JUAREZ NL': 'MONTERREY', 'GENERAL TERAN': 'MONTEMORELOS',
  'GRAL TERAN': 'MONTEMORELOS', 'GENERAL BRAVO': 'MONTEMORELOS', 'GRAL BRAVO': 'MONTEMORELOS', HUALAHUISES: 'MONTEMORELOS', RAYONES: 'MONTEMORELOS',
  'LOS RAMONES': 'MONTEMORELOS', 'LOS HERRERAS': 'MONTEMORELOS', 'DOCTOR COSS': 'REYNOSA', 'LOS ALDAMAS': 'REYNOSA', CERRALVO: 'SABINAS HIDALGO',
  AGUALEGUAS: 'SABINAS HIDALGO', VILLALDAMA: 'SABINAS HIDALGO', VALLECILLO: 'SABINAS HIDALGO', LAMPAZOS: 'SABINAS HIDALGO', 'LAMPAZOS DE NARANJO': 'SABINAS HIDALGO',
  ARAMBERRI: 'CIUDAD VICTORIA', 'DOCTOR ARROYO': 'MATEHUALA', 'MIER Y NORIEGA': 'MATEHUALA',
  // nombres del catálogo que llevan un homónimo con estado («Hidalgo N.L.», «Morelos Mich.») y si no perderían contra él.
  'SABINAS HIDALGO N L': 'SABINAS HIDALGO', 'SABINAS HIDALGO NL': 'SABINAS HIDALGO', 'SABINAS HIDALGO NUEVO LEON': 'SABINAS HIDALGO', 'SAHUAYO DE MORELOS MICH': 'SAHUAYO', 'SAHUAYO DE MORELOS MICHOACAN': 'SAHUAYO',
  ...(() => {
    const m = {}, vecina = { JUAREZ: 'MONTERREY', 'BENITO JUAREZ': 'MONTERREY', SANTIAGO: 'MONTERREY', CADEREYTA: 'MONTERREY', GARCIA: 'MONTERREY', 'EL CARMEN': 'MONTERREY',
      CARMEN: 'MONTERREY', HIDALGO: 'MONTERREY', ABASOLO: 'MONTERREY', MINA: 'MONTERREY', MARIN: 'MONTERREY', HIGUERAS: 'MONTERREY', 'DOCTOR GONZALEZ': 'MONTERREY',
      'DR GONZALEZ': 'MONTERREY', ALLENDE: 'MONTEMORELOS', 'CIUDAD ALLENDE': 'MONTEMORELOS', CHINA: 'MONTEMORELOS', GALEANA: 'MONTEMORELOS', ITURBIDE: 'MONTEMORELOS', LINARES: 'MONTEMORELOS',
      'DR COSS': 'REYNOSA', PARAS: 'SABINAS HIDALGO', BUSTAMANTE: 'SABINAS HIDALGO', 'MELCHOR OCAMPO': 'SABINAS HIDALGO', ANAHUAC: 'NUEVO LAREDO',
      'CIUDAD ANAHUAC': 'NUEVO LAREDO', ZARAGOZA: 'CIUDAD VICTORIA', 'DR ARROYO': 'MATEHUALA' };
    for (const [k, v] of Object.entries(vecina)) for (const e of ['NL', 'N L', 'NUEVO LEON']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.95: Tamaulipas a la vecina más cercana del catálogo. Antes «Tula Tamps.» caía en Tula (Hgo.), «Mante Tamps.» y casi todo
  // el resto (Río Bravo, Valle Hermoso, Miguel Alemán, Soto la Marina, Xicoténcatl…) no caían en ninguna. Homónimos y nombres de
  // calle (Tula, Aldama, Hidalgo, Jiménez, Camargo, Padilla, Xicoténcatl, Gómez Farías…) sólo con estado («Tamps.», «Tamaulipas»).
  'RIO BRAVO': 'REYNOSA', 'CIUDAD RIO BRAVO': 'REYNOSA', 'VALLE HERMOSO': 'MATAMOROS', 'CIUDAD MIGUEL ALEMAN': 'REYNOSA', 'CD MIGUEL ALEMAN': 'REYNOSA',
  'GUSTAVO DIAZ ORDAZ': 'REYNOSA', 'CIUDAD GUSTAVO DIAZ ORDAZ': 'REYNOSA', 'NUEVO GUERRERO': 'NUEVO LAREDO', 'ESTACION MANUEL': 'CIUDAD MANTE',
  'ANTIGUO MORELOS': 'CIUDAD MANTE', 'NUEVO MORELOS': 'CIUDAD MANTE', 'SOTO LA MARINA': 'CIUDAD VICTORIA', 'SANTANDER JIMENEZ': 'CIUDAD VICTORIA',
  'NUEVA CIUDAD PADILLA': 'CIUDAD VICTORIA', LLERA: 'CIUDAD VICTORIA', JAUMAVE: 'CIUDAD VICTORIA', GUEMEZ: 'CIUDAD VICTORIA', 'VILLA DE CASAS': 'CIUDAD VICTORIA',
  CRUILLAS: 'CIUDAD VICTORIA', MIQUIHUANA: 'CIUDAD VICTORIA', MAINERO: 'MONTEMORELOS',
  ...(() => {
    const m = {}, vecina = { MADERO: 'TAMPICO', ALDAMA: 'TAMPICO', 'SAN FERNANDO': 'MATAMOROS', 'MIGUEL ALEMAN': 'REYNOSA', CAMARGO: 'REYNOSA', 'DIAZ ORDAZ': 'REYNOSA',
      MIER: 'REYNOSA', MENDEZ: 'REYNOSA', GUERRERO: 'NUEVO LAREDO', XICOTENCATL: 'CIUDAD MANTE', GONZALEZ: 'CIUDAD MANTE', TULA: 'CIUDAD MANTE', OCAMPO: 'CIUDAD MANTE',
      'GOMEZ FARIAS': 'CIUDAD MANTE', MANTE: 'CIUDAD MANTE', 'EL MANTE': 'CIUDAD MANTE', ABASOLO: 'CIUDAD VICTORIA', JIMENEZ: 'CIUDAD VICTORIA', PADILLA: 'CIUDAD VICTORIA',
      HIDALGO: 'CIUDAD VICTORIA', VILLAGRAN: 'CIUDAD VICTORIA', CASAS: 'CIUDAD VICTORIA', 'SAN CARLOS': 'CIUDAD VICTORIA', 'SAN NICOLAS': 'CIUDAD VICTORIA',
      BUSTAMANTE: 'CIUDAD VICTORIA', PALMILLAS: 'CIUDAD VICTORIA', VICTORIA: 'CIUDAD VICTORIA', BURGOS: 'MONTEMORELOS' };
    for (const [k, v] of Object.entries(vecina)) for (const e of ['TAMPS', 'TAMAULIPAS']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.96: Sinaloa a la vecina más cercana del catálogo. Antes «Sinaloa de Leyva» caía en Culiacán (por el estado) y Rosario,
  // Concordia, Cosalá, Angostura, San Ignacio, Eldorado, Villa Unión, Topolobampo, Juan José Ríos… no caían en ninguna.
  // Homónimos y palabras comunes (Rosario, Concordia, Angostura, San Ignacio, Villa Unión, Costa Rica, La Cruz…) sólo con estado.
  'SINALOA DE LEYVA': 'GUASAVE', COSALA: 'ELOTA', ELDORADO: 'CULIACAN', TOPOLOBAMPO: 'LOS MOCHIS', 'JUAN JOSE RIOS': 'LOS MOCHIS',
  'HIGUERA DE ZARAGOZA': 'LOS MOCHIS', 'VILLA DE AHOME': 'LOS MOCHIS', TEACAPAN: 'ESCUINAPA', CHAMETLA: 'ESCUINAPA', ALTATA: 'NAVOLATO',
  ...(() => {
    const m = {}, vecina = { ROSARIO: 'ESCUINAPA', 'EL ROSARIO': 'ESCUINAPA', CONCORDIA: 'MAZATLAN', 'VILLA UNION': 'MAZATLAN', 'SAN IGNACIO': 'ELOTA',
      'LA CRUZ': 'ELOTA', 'LA CRUZ DE ELOTA': 'ELOTA', ANGOSTURA: 'GUAMUCHIL', 'COSTA RICA': 'CULIACAN', 'EL DORADO': 'CULIACAN', 'SAN BLAS': 'EL FUERTE',
      SINALOA: 'GUASAVE', 'SINALOA DE LEYVA': 'GUASAVE' };
    for (const [k, v] of Object.entries(vecina)) for (const e of ['SIN', 'SINALOA']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.97: Sonora a la vecina más cercana del catálogo. Antes «San Luis Río Colorado» caía en San Luis Potosí (→ Mexicali, 66 km;
  // su nombre no cabe en 20 letras), «Villa Juárez/Benito Juárez Son.» en Cd. Juárez (→ Etchojoa) y Empalme, Cajeme, Magdalena de
  // Kino, Álamos, Ures, Sonoyta, Nacozari… no caían en ninguna. La sierra (Bavispe, Bacerac, Huachinera, Nácori Chico, Granados,
  // Huásabas, Bacadéhuachi) va a la de Sonora aunque Nuevo Casas Grandes quede más cerca en línea recta: la Sierra Madre los separa.
  // Homónimos, calles y palabras comunes (Esperanza, Álamos, Magdalena, Santa Ana, Altar, Moctezuma, Rayón, Santa Cruz, Plutarco
  // Elías Calles, Arizpe —«Ramos Arizpe»—…) sólo con estado.
  'SAN LUIS RIO COLORADO': 'MEXICALI', 'SAN LUIS R C': 'MEXICALI', SLRC: 'MEXICALI', 'GOLFO DE SANTA CLARA': 'PUERTO PENASCO', SONOYTA: 'PUERTO PENASCO',
  EMPALME: 'GUAYMAS', 'EMPALME ESCOBEDO': 'CELAYA', CAJEME: 'CIUDAD OBREGON', BACUM: 'CIUDAD OBREGON', 'PUEBLO YAQUI': 'CIUDAD OBREGON', COCORIT: 'CIUDAD OBREGON',
  'SAN IGNACIO RIO MUERTO': 'CIUDAD OBREGON', 'ROSARIO TESOPACO': 'CIUDAD OBREGON', TESOPACO: 'CIUDAD OBREGON', YECORA: 'CIUDAD OBREGON', ONAVAS: 'CIUDAD OBREGON',
  'SUAQUI GRANDE': 'CIUDAD OBREGON', QUIRIEGO: 'NAVOJOA', URES: 'HERMOSILLO', 'BAHIA DE KINO': 'HERMOSILLO', 'SAN PEDRO DE LA CUEVA': 'HERMOSILLO',
  'SAN MIGUEL DE HORCASITAS': 'HERMOSILLO', SAHUARIPA: 'HERMOSILLO', ACONCHI: 'HERMOSILLO', BAVIACORA: 'HERMOSILLO', OPODEPE: 'HERMOSILLO', SOYOPA: 'HERMOSILLO',
  'VILLA PESQUEIRA': 'HERMOSILLO', ARIVECHI: 'HERMOSILLO', BACANORA: 'HERMOSILLO', HUEPAC: 'HERMOSILLO', IMURIS: 'NOGALES', SARIC: 'NOGALES',
  'MAGDALENA DE KINO': 'CANANEA', 'BENJAMIN HILL': 'CABORCA', PITIQUITO: 'CABORCA', TUBUTAMA: 'CABORCA', OQUITOA: 'CABORCA', NACOZARI: 'CANANEA',
  'NACOZARI DE GARCIA': 'CANANEA', CUMPAS: 'CANANEA', BACOACHI: 'CANANEA', BANAMICHI: 'CANANEA', BACADEHUACHI: 'CANANEA', HUASABAS: 'CANANEA',
  BAVISPE: 'AGUA PRIETA', BACERAC: 'AGUA PRIETA', HUACHINERA: 'AGUA PRIETA', 'NACORI CHICO': 'AGUA PRIETA',
  ...(() => {
    const m = {}, vecina = { 'SAN LUIS RIO COLORADO': 'MEXICALI', 'SAN LUIS': 'MEXICALI', 'PLUTARCO ELIAS CALLES': 'PUERTO PENASCO', 'GENERAL PLUTARCO ELIAS CALLES': 'PUERTO PENASCO',
      'GRAL PLUTARCO ELIAS CALLES': 'PUERTO PENASCO', EMPALME: 'GUAYMAS', 'SAN CARLOS': 'GUAYMAS', ESPERANZA: 'CIUDAD OBREGON', ALAMOS: 'NAVOJOA',
      'VILLA JUAREZ': 'ETCHOJOA', 'BENITO JUAREZ': 'ETCHOJOA', 'SAN JAVIER': 'CIUDAD OBREGON', 'MIGUEL ALEMAN': 'HERMOSILLO',
      CARBO: 'HERMOSILLO', MAZATAN: 'HERMOSILLO', RAYON: 'HERMOSILLO', 'LA COLORADA': 'HERMOSILLO', TEPACHE: 'HERMOSILLO', DIVISADEROS: 'HERMOSILLO',
      'SAN FELIPE DE JESUS': 'HERMOSILLO', MOCTEZUMA: 'HERMOSILLO', MAGDALENA: 'CANANEA', ARIZPE: 'CANANEA', 'VILLA HIDALGO': 'CANANEA', GRANADOS: 'CANANEA',
      'SANTA ANA': 'NOGALES', 'SANTA CRUZ': 'NOGALES', ALTAR: 'CABORCA', ATIL: 'CABORCA', TRINCHERAS: 'CABORCA', FRONTERAS: 'AGUA PRIETA', NACO: 'AGUA PRIETA' };
    for (const [k, v] of Object.entries(vecina)) for (const e of ['SON', 'SONORA']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.98: Chihuahua a la vecina más cercana del catálogo. Antes Ciudad Cuauhtémoc (~180 mil hab.) no caía en ninguna (ahora
  // tiene ciudad propia), «Guadalupe y Calvo» y «Guadalupe D.B.» caían en Monterrey, «Colonia Juárez» en Cd. Juárez y Camargo,
  // Jiménez, Meoqui, Creel, Madera, Ascensión, Janos, Ojinaga… no caían en ninguna. Las barrancas (Batopilas, Urique, Chínipas,
  // Témoris, Uruachi, Moris) se quedan en Chihuahua aunque Choix (Sin.) quede más cerca en línea recta: la sierra los separa.
  // Homónimos, apellidos y calles (Camargo, Jiménez, Aldama, Guerrero, Galeana, Anáhuac, Allende, Ocampo, Matamoros, Aquiles Serdán…)
  // sólo con «Chih.»/«Chihuahua».
  'CD CUAUHTEMOC': 'CIUDAD CUAUHTEMOC', 'CIUDAD JIMENEZ': 'PARRAL', 'CD JIMENEZ': 'PARRAL', MEOQUI: 'DELICIAS', SAUCILLO: 'DELICIAS', JULIMES: 'DELICIAS',
  'CIUDAD DELICIAS': 'DELICIAS', 'CD DELICIAS': 'DELICIAS', 'VALLE DE ALLENDE': 'PARRAL', 'SAN FRANCISCO DEL ORO': 'PARRAL', 'VALLE DE ZARAGOZA': 'PARRAL',
  HUEJOTITAN: 'PARRAL', BALLEZA: 'PARRAL', 'GUADALUPE Y CALVO': 'GUACHOCHI', NONOAVA: 'GUACHOCHI', BATOPILAS: 'GUACHOCHI', URIQUE: 'GUACHOCHI',
  CHINIPAS: 'GUACHOCHI', TEMORIS: 'GUACHOCHI', GUAZAPARES: 'GUACHOCHI', CREEL: 'CIUDAD CUAUHTEMOC', BOCOYNA: 'CIUDAD CUAUHTEMOC', CARICHI: 'CIUDAD CUAUHTEMOC',
  CUSIHUIRIACHI: 'CIUDAD CUAUHTEMOC', BACHINIVA: 'CIUDAD CUAUHTEMOC', NAMIQUIPA: 'CIUDAD CUAUHTEMOC', MATACHI: 'CIUDAD CUAUHTEMOC', TEMOSACHIC: 'CIUDAD CUAUHTEMOC',
  MAGUARICHI: 'CIUDAD CUAUHTEMOC', BASASEACHI: 'CIUDAD CUAUHTEMOC', URUACHI: 'CIUDAD CUAUHTEMOC', MORIS: 'CIUDAD CUAUHTEMOC', 'GRAN MORELOS': 'CIUDAD CUAUHTEMOC',
  'RIVA PALACIO': 'CIUDAD CUAUHTEMOC', SATEVO: 'DELICIAS', JANOS: 'NUEVO CASAS GRANDES', 'MATA ORTIZ': 'NUEVO CASAS GRANDES', SAMALAYUCA: 'CIUDAD JUAREZ',
  'VILLA AHUMADA': 'CIUDAD JUAREZ', 'PRAXEDIS G GUERRERO': 'CIUDAD JUAREZ', 'PRAXEDIS GUERRERO': 'CIUDAD JUAREZ', PRAXEDIS: 'CIUDAD JUAREZ',
  'GUADALUPE D B': 'CIUDAD JUAREZ', 'GUADALUPE DB': 'CIUDAD JUAREZ', 'GUADALUPE DISTRITO BRAVOS': 'CIUDAD JUAREZ', COYAME: 'OJINAGA', 'MANUEL BENAVIDES': 'OJINAGA',
  ...(() => {
    const m = {}, vecina = { CUAUHTEMOC: 'CIUDAD CUAUHTEMOC', 'CIUDAD CUAUHTEMOC': 'CIUDAD CUAUHTEMOC', ANAHUAC: 'CIUDAD CUAUHTEMOC', GUERRERO: 'CIUDAD CUAUHTEMOC',
      'CIUDAD GUERRERO': 'CIUDAD CUAUHTEMOC', 'VICENTE GUERRERO': 'CIUDAD CUAUHTEMOC', 'BELISARIO DOMINGUEZ': 'CIUDAD CUAUHTEMOC', 'DR BELISARIO DOMINGUEZ': 'CIUDAD CUAUHTEMOC',
      'LA JUNTA': 'CIUDAD CUAUHTEMOC', OCAMPO: 'CIUDAD CUAUHTEMOC', CAMARGO: 'DELICIAS', 'CIUDAD CAMARGO': 'DELICIAS', 'CD CAMARGO': 'DELICIAS', ROSALES: 'DELICIAS',
      'LAZARO CARDENAS': 'DELICIAS', JIMENEZ: 'PARRAL', 'SANTA BARBARA': 'PARRAL', MATAMOROS: 'PARRAL', ALLENDE: 'PARRAL', CORONADO: 'PARRAL', LOPEZ: 'PARRAL',
      'EL TULE': 'PARRAL', ROSARIO: 'PARRAL', MORELOS: 'GUACHOCHI', ALDAMA: 'CHIHUAHUA', 'SANTA ISABEL': 'CHIHUAHUA', 'AQUILES SERDAN': 'CHIHUAHUA',
      'SANTA EULALIA': 'CHIHUAHUA', ASCENSION: 'NUEVO CASAS GRANDES', MADERA: 'NUEVO CASAS GRANDES', BUENAVENTURA: 'NUEVO CASAS GRANDES',
      'SAN BUENAVENTURA': 'NUEVO CASAS GRANDES', 'IGNACIO ZARAGOZA': 'NUEVO CASAS GRANDES', 'GOMEZ FARIAS': 'NUEVO CASAS GRANDES', GALEANA: 'NUEVO CASAS GRANDES',
      'COLONIA JUAREZ': 'NUEVO CASAS GRANDES', AHUMADA: 'CIUDAD JUAREZ' };
    for (const [k, v] of Object.entries(vecina)) for (const e of ['CHIH', 'CHIHUAHUA']) m[`${k} ${e}`] = v;
    for (const e of ['CHIS', 'CHIAPAS']) m[`CIUDAD CUAUHTEMOC ${e}`] = 'FRONTERA COMALAPA';
    return m;
  })(),
  // 4.19.99: Baja California y BCS a la vecina más cercana del catálogo. Antes «Guadalupe BC» y «Guadalupe Victoria BC» caían en
  // Monterrey, y Loreto, Guerrero Negro, Mulegé, Todos Santos, Maneadero, San Felipe, La Rumorosa, Algodones… no caían en ninguna.
  // San Felipe va a Mexicali (su carretera; San Quintín queda más cerca en línea recta pero la sierra los separa) y Bahía de los
  // Ángeles a San Quintín (su municipio; Santa Rosalía queda enfrente, cruzando el golfo). Homónimos (San Felipe, Loreto, Santiago,
  // Miraflores, Valle de Guadalupe, Ciudad Morelos, Vicente Guerrero, Lázaro Cárdenas, El Rosario…) sólo con «BC»/«BCS».
  'CD CONSTITUCION': 'CIUDAD CONSTITUCION', 'VILLA CONSTITUCION': 'CIUDAD CONSTITUCION', COMONDU: 'CIUDAD CONSTITUCION',
  'CIUDAD INSURGENTES': 'CIUDAD CONSTITUCION', 'CD INSURGENTES': 'CIUDAD CONSTITUCION', 'PUERTO SAN CARLOS': 'CIUDAD CONSTITUCION',
  'PUERTO ADOLFO LOPEZ MATEOS': 'CIUDAD CONSTITUCION', MULEGE: 'SANTA ROSALIA', 'GUERRERO NEGRO': 'SANTA ROSALIA', VIZCAINO: 'SANTA ROSALIA',
  'EL VIZCAINO': 'SANTA ROSALIA', 'BAHIA TORTUGAS': 'SANTA ROSALIA', 'BAHIA ASUNCION': 'SANTA ROSALIA', 'TODOS SANTOS': 'LOS CABOS',
  'LOS BARRILES': 'LOS CABOS', 'CABO PULMO': 'LOS CABOS', 'EL SARGENTO': 'LA PAZ', 'SAN JUAN DE LOS PLANES': 'LA PAZ', MANEADERO: 'ENSENADA',
  'OJOS NEGRAS': 'ENSENADA', 'LA MISION': 'ENSENADA', 'PRIMO TAPIA': 'TIJUANA', 'VALLE DE LAS PALMAS': 'TECATE', 'LA RUMOROSA': 'TECATE',
  'LOS ALGODONES': 'MEXICALI', ALGODONES: 'MEXICALI', PUERTECITOS: 'MEXICALI', CAMALU: 'SAN QUINTIN', COLONET: 'SAN QUINTIN',
  'BAHIA DE LOS ANGELES': 'SAN QUINTIN',
  ...(() => {
    const m = {}, bc = { 'SAN QUINTIN': 'SAN QUINTIN', 'VICENTE GUERRERO': 'SAN QUINTIN', 'LAZARO CARDENAS': 'SAN QUINTIN', 'EL ROSARIO': 'SAN QUINTIN',
      'SAN VICENTE': 'ENSENADA', GUADALUPE: 'ENSENADA', 'VALLE DE GUADALUPE': 'ENSENADA', 'FRANCISCO ZARCO': 'ENSENADA', 'EL PORVENIR': 'ENSENADA',
      'SAN FELIPE': 'MEXICALI', 'CIUDAD MORELOS': 'MEXICALI', 'GUADALUPE VICTORIA': 'MEXICALI', 'EL HONGO': 'TECATE', ROSARITO: 'TIJUANA' };
    const bcs = { LORETO: 'CIUDAD CONSTITUCION', 'SAN IGNACIO': 'SANTA ROSALIA', SANTIAGO: 'LOS CABOS', MIRAFLORES: 'LOS CABOS', 'LA RIBERA': 'LOS CABOS',
      BUENAVISTA: 'LOS CABOS', 'EL PESCADERO': 'LOS CABOS', 'LOS PLANES': 'LA PAZ', 'LA VENTANA': 'LA PAZ', 'EL CARRIZAL': 'LA PAZ' };
    for (const [k, v] of Object.entries(bc)) for (const e of ['BC', 'B C', 'BCN', 'BAJA CALIFORNIA']) m[`${k} ${e}`] = v;
    for (const [k, v] of Object.entries(bcs)) for (const e of ['BCS', 'B C S', 'BAJA CALIFORNIA SUR']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.100: Hidalgo a la vecina más cercana del catálogo. Antes «Zapotlán de Juárez» y «Juárez Hgo.» caían en Cd. Juárez,
  // «Metepec Hgo.» en Toluca, «La Misión Hgo.» en Ensenada y «Yahualica Hgo.» en Yahualica, Jal.; Real del Monte, Ciudad Sahagún,
  // Huasca, Tepatepec, Jacala, Orizatlán… no caían en ninguna. Algunas vecinas están cruzando la línea (Huauchinango y Xicotepec,
  // Pue.; Chicontepec, Ver.; Tamazunchale y Xilitla, SLP; Calpulalpan, Tlax.). Homónimos (Acatlán, Metepec, Almoloya, Emiliano
  // Zapata, Huautla, Huehuetla, Yahualica, Eloxochitlán, Juárez, El Arenal, San Salvador, Francisco I. Madero…) sólo con «Hgo.».
  'MINERAL DEL MONTE': 'PACHUCA', 'REAL DEL MONTE': 'PACHUCA', 'MINERAL DEL CHICO': 'PACHUCA', EPAZOYUCAN: 'PACHUCA', 'OMITLAN DE JUAREZ': 'PACHUCA',
  'HUASCA DE OCAMPO': 'PACHUCA', 'ATOTONILCO EL GRANDE': 'PACHUCA', 'SAN AGUSTIN TLAXIACA': 'PACHUCA', ZEMPOALA: 'TEPEAPULCO',
  'ZAPOTLAN DE JUAREZ': 'TIZAYUCA', TOLCAYUCA: 'TIZAYUCA', 'VILLA DE TEZONTEPEC': 'TIZAYUCA', TLANALAPA: 'TEPEAPULCO', 'CIUDAD SAHAGUN': 'TEPEAPULCO',
  'CD SAHAGUN': 'TEPEAPULCO', 'FRAY BERNARDINO DE SAHAGUN': 'TEPEAPULCO', SINGUILUCAN: 'TULANCINGO', 'CUAUTEPEC DE HINOJOSA': 'TULANCINGO',
  'SANTIAGO TULANTEPEC': 'TULANCINGO', ACAXOCHITLAN: 'HUAUCHINANGO', 'TENANGO DE DORIA': 'HUAUCHINANGO', 'SAN BARTOLO TUTOTEPEC': 'XICOTEPEC',
  TLAHUELILPAN: 'TLAXCOAPAN', TETEPANGO: 'TLAXCOAPAN', AJACUBA: 'TLAXCOAPAN', ATITALAQUIA: 'TLAXCOAPAN', 'TEZONTEPEC DE ALDAMA': 'MIXQUIAHUALA',
  TEPATEPEC: 'MIXQUIAHUALA', 'PROGRESO DE OBREGON': 'MIXQUIAHUALA', CHILCUAUTLA: 'MIXQUIAHUALA', CHAPANTONGO: 'MIXQUIAHUALA',
  'SANTIAGO DE ANAYA': 'ACTOPAN', ALFAJAYUCAN: 'IXMIQUILPAN', TASQUILLO: 'IXMIQUILPAN', CARDONAL: 'IXMIQUILPAN', 'NICOLAS FLORES': 'ZIMAPAN',
  JACALA: 'ZIMAPAN', 'JACALA DE LEDEZMA': 'ZIMAPAN', CHAPULHUACAN: 'TAMAZUNCHALE', PISAFLORES: 'XILITLA', TEPEHUACAN: 'MOLANGO',
  'TEPEHUACAN DE GUERRERO': 'MOLANGO', TLANCHINOL: 'MOLANGO', LOLOTLA: 'MOLANGO', CALNALI: 'MOLANGO', XOCHICOATLAN: 'MOLANGO',
  TIANGUISTENGO: 'ZACUALTIPAN', ATLAPEXCO: 'HUEJUTLA', JALTOCAN: 'HUEJUTLA', ORIZATLAN: 'HUEJUTLA', 'SAN FELIPE ORIZATLAN': 'HUEJUTLA',
  XOCHIATIPAN: 'CHICONTEPEC', TEPETITLAN: 'TULA', 'NOPALA DE VILLAGRAN': 'HUICHAPAN',
  ...(() => {
    const m = {}, hgo = { ACATLAN: 'TULANCINGO', METEPEC: 'TULANCINGO', 'AGUA BLANCA': 'TULANCINGO', CUAUTEPEC: 'TULANCINGO', ALMOLOYA: 'APAN',
      'EMILIANO ZAPATA': 'CALPULALPAN', TENANGO: 'HUAUCHINANGO', HUEHUETLA: 'XICOTEPEC', HUAUTLA: 'CHICONTEPEC', YAHUALICA: 'HUEJUTLA',
      ELOXOCHITLAN: 'MOLANGO', JUAREZ: 'MOLANGO', 'SAN SALVADOR': 'ACTOPAN', 'EL ARENAL': 'ACTOPAN', ARENAL: 'ACTOPAN',
      'FRANCISCO I MADERO': 'MIXQUIAHUALA', PROGRESO: 'MIXQUIAHUALA', 'LA MISION': 'XILITLA', NOPALA: 'HUICHAPAN', ZEMPOALA: 'TEPEAPULCO' };
    for (const [k, v] of Object.entries(hgo)) for (const e of ['HGO', 'HIDALGO']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.101: Morelos a la vecina más cercana del catálogo. Antes «Tlalnepantla Mor.» caía en CDMX (alias de Tlalnepantla de Baz) y
  // Yecapixtla, Ayala, Huitzilac, Tlaquiltenango, Oaxtepec, Cocoyoc, Miacatlán, Amacuzac… no caían en ninguna. Oaxtepec y Cocoyoc van
  // a Yautepec (su municipio; Cuautla queda a la misma distancia). Homónimos (Tlalnepantla, Ayala, Emiliano Zapata, Hueyapan,
  // Zacualpan) sólo con «Mor.»/«Morelos».
  HUITZILAC: 'CUERNAVACA', TLAYACAPAN: 'YAUTEPEC', OAXTEPEC: 'YAUTEPEC', COCOYOC: 'YAUTEPEC', TOTOLAPAN: 'TEPOZTLAN', ATLATLAHUCAN: 'CUAUTLA',
  YECAPIXTLA: 'CUAUTLA', OCUITUCO: 'CUAUTLA', 'CIUDAD AYALA': 'CUAUTLA', 'CD AYALA': 'CUAUTLA', 'VILLA DE AYALA': 'CUAUTLA',
  'TETELA DEL VOLCAN': 'JONACATEPEC', 'ZACUALPAN DE AMILPAS': 'JONACATEPEC', TEMOAC: 'JONACATEPEC', JANTETELCO: 'JONACATEPEC',
  TLAQUILTENANGO: 'JOJUTLA', AMACUZAC: 'PUENTE DE IXTLA', TETECALA: 'PUENTE DE IXTLA', 'COATLAN DEL RIO': 'PUENTE DE IXTLA',
  MAZATEPEC: 'PUENTE DE IXTLA', MIACATLAN: 'XOCHITEPEC', COATETELCO: 'XOCHITEPEC', XOXOCOTLA: 'ZACATEPEC',
  ...(() => {
    const m = {}, mor = { TLALNEPANTLA: 'TEPOZTLAN', AYALA: 'CUAUTLA', 'EMILIANO ZAPATA': 'XOCHITEPEC', HUEYAPAN: 'JONACATEPEC', ZACUALPAN: 'JONACATEPEC' };
    for (const [k, v] of Object.entries(mor)) for (const e of ['MOR', 'MORELOS']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.102: Tlaxcala a la vecina más cercana del catálogo. Antes «Tenancingo Tlax.» caía en Tenancingo, Edomex, y «Benito Juárez
  // Tlax.» en Cd. Juárez; Tetla, Contla, Panotla, Papalotla, San Pablo del Monte, Nanacamilpa, Ixtacuixtla… no caían en ninguna. El
  // sur va a Puebla y el poniente a Texmelucan (más cerca que Tlaxcala). Homónimos (Tenancingo, Papalotla, Xaltocan, Zitlaltepec,
  // Nativitas, Cuapiaxtla, Benito Juárez, Emiliano Zapata, Lázaro Cárdenas) sólo con «Tlax.»/«Tlaxcala».
  TETLA: 'APIZACO', 'TETLA DE LA SOLIDARIDAD': 'APIZACO', YAUHQUEMEHCAN: 'APIZACO', XALOZTOC: 'APIZACO', TZOMPANTEPEC: 'APIZACO', CUAXOMULCO: 'APIZACO',
  'MUNOZ DE DOMINGO ARENAS': 'APIZACO', CONTLA: 'TLAXCALA', 'CONTLA DE JUAN CUAMATZI': 'TLAXCALA', PANOTLA: 'TLAXCALA', TOTOLAC: 'TLAXCALA',
  APETATITLAN: 'TLAXCALA', HUEYOTLIPAN: 'TLAXCALA', TEPEYANCO: 'ZACATELCO', XICOHTZINCO: 'ZACATELCO', TEOLOCHOLCO: 'ZACATELCO',
  ACUAMANALA: 'ZACATELCO', MAZATECOCHCO: 'ZACATELCO', HUACTZINCO: 'ZACATELCO', 'SAN PABLO DEL MONTE': 'PUEBLA', IXTACUIXTLA: 'TEXMELUCAN',
  TEPETITLA: 'TEXMELUCAN', TETLATLAHUCA: 'TEXMELUCAN', ESPANITA: 'TEXMELUCAN', SANCTORUM: 'CALPULALPAN', NANACAMILPA: 'CALPULALPAN',
  IXTENCO: 'HUAMANTLA', TOCATLAN: 'HUAMANTLA', TERRENATE: 'HUAMANTLA', ATLTZAYANCA: 'HUAMANTLA', ALTZAYANCA: 'HUAMANTLA',
  'EL CARMEN TEQUEXQUITLA': 'HUAMANTLA', TEQUEXQUITLA: 'HUAMANTLA', ATLANGATEPEC: 'TLAXCO',
  ...(() => {
    const m = {}, tlax = { TENANCINGO: 'PUEBLA', PAPALOTLA: 'ZACATELCO', NATIVITAS: 'ZACATELCO', XALTOCAN: 'TLAXCALA', ZITLALTEPEC: 'HUAMANTLA',
      CUAPIAXTLA: 'HUAMANTLA', 'BENITO JUAREZ': 'CALPULALPAN', 'EMILIANO ZAPATA': 'TLAXCO', 'LAZARO CARDENAS': 'TLAXCO' };
    for (const [k, v] of Object.entries(tlax)) for (const e of ['TLAX', 'TLAXCALA']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.103: Puebla a la vecina más cercana del catálogo. Antes «Tlaltenango Pue.» caía en Tlaltenango, Zac., «Tlaxco Pue.» en
  // Tlaxco, Tlax., «Santiago Miahuatlán» en Miahuatlán, Oax., «Tlacotepec de Benito Juárez» en Cd. Juárez, «Guadalupe Victoria
  // Pue.» y «Guadalupe Santa Ana» en Monterrey y «Mixtla Pue.» en Mixtlán, Jal.; Amozoc, Ciudad Serdán, Libres, Chignautla, Necaxa,
  // Acatlán de Osorio, Altepexi… no caían en ninguna. Algunas vecinas cruzan la línea (Perote, Orizaba, Zongolica, Tlapacoyan y
  // Poza Rica, Ver.; Huamantla y Tlaxco, Tlax.; Jonacatepec, Mor.). La Mixteca poblana se queda en Izúcar (por carretera) aunque
  // Huajuapan o Huamuxtitlán queden más cerca en línea recta. Homónimos sólo con «Pue.»/«Puebla».
  AMOZOC: 'PUEBLA', 'AMOZOC DE MOTA': 'PUEBLA', CORONANGO: 'PUEBLA', OCOYUCAN: 'PUEBLA', 'JUAN C BONILLA': 'HUEJOTZINGO',
  'DOMINGO ARENAS': 'HUEJOTZINGO', CHIAUTZINGO: 'HUEJOTZINGO', CALPAN: 'HUEJOTZINGO', NEALTICAN: 'HUEJOTZINGO', 'SAN SALVADOR EL VERDE': 'TEXMELUCAN',
  TLAHUAPAN: 'TEXMELUCAN', 'SAN FELIPE TEOTLALCINGO': 'TEXMELUCAN', TIANGUISMANALCO: 'ATLIXCO', ATZITZIHUACAN: 'ATLIXCO', TOCHIMILCO: 'ATLIXCO',
  HUAQUECHULA: 'ATLIXCO', TEPEOJUMA: 'IZUCAR', ATZALA: 'IZUCAR', TEPEXCO: 'JONACATEPEC', 'CHIAUTLA DE TAPIA': 'CHIETLA',
  'ACATLAN DE OSORIO': 'IZUCAR', TEHUITZINGO: 'IZUCAR', TECOMATLAN: 'IZUCAR', PIAXTLA: 'IZUCAR', 'CHILA DE LA SAL': 'IZUCAR', XICOTLAN: 'IZUCAR',
  'TEPEXI DE RODRIGUEZ': 'TECAMACHALCO', TEPEXI: 'TECAMACHALCO', MOLCAXAC: 'TECAMACHALCO', 'HUEHUETLAN EL GRANDE': 'PUEBLA', TECALI: 'TEPEACA',
  'TECALI DE HERRERA': 'TEPEACA', CUAUTINCHAN: 'TEPEACA', TZICATLACOYAN: 'TEPEACA', 'PALMAR DE BRAVO': 'TECAMACHALCO', QUECHOLAC: 'TECAMACHALCO',
  'CIUDAD SERDAN': 'TECAMACHALCO', 'CD SERDAN': 'TECAMACHALCO', 'CHALCHICOMULA DE SESMA': 'TECAMACHALCO', TLACHICHUCA: 'ACATZINGO',
  'SAN SALVADOR EL SECO': 'ACATZINGO', SOLTEPEC: 'ACATZINGO', 'RAFAEL LARA GRAJALES': 'HUAMANTLA', 'LARA GRAJALES': 'HUAMANTLA', NOPALUCAN: 'HUAMANTLA',
  'SAN JOSE CHIAPA': 'HUAMANTLA', TEPEYAHUALCO: 'PEROTE', CUYOACO: 'ZACAPOAXTLA', ZAUTLA: 'ZACAPOAXTLA', IXTACAMAXTITLAN: 'TLAXCO', AQUIXTLA: 'CHIGNAHUAPAN',
  'TETELA DE OCAMPO': 'ZACATLAN', XOCHIAPULCO: 'ZACAPOAXTLA', HUEYTAMALCO: 'TLAPACOYAN', TENAMPULCO: 'CUETZALAN', AYOTOXCO: 'CUETZALAN',
  'AYOTOXCO DE GUERRERO': 'CUETZALAN', ATEMPAN: 'TEZIUTLAN', CHIGNAUTLA: 'TEZIUTLAN', XIUTETELCO: 'TEZIUTLAN', 'ZAPOTITLAN DE MENDEZ': 'ZACAPOAXTLA',
  HUITZILAN: 'ZACAPOAXTLA', 'HUITZILAN DE SERDAN': 'ZACAPOAXTLA', 'TEPANGO DE RODRIGUEZ': 'ZACATLAN', ZONGOZOTLA: 'ZACAPOAXTLA', AMIXTLAN: 'ZACATLAN',
  ATLEQUIZAYAN: 'CUETZALAN', 'TUZAMAPAN DE GALEANA': 'CUETZALAN', JONOTLA: 'CUETZALAN', TLACUILOTEPEC: 'XICOTEPEC', 'JUAN GALINDO': 'HUAUCHINANGO',
  NECAXA: 'HUAUCHINANGO', 'NUEVO NECAXA': 'HUAUCHINANGO', NAUPAN: 'HUAUCHINANGO', TLAOLA: 'HUAUCHINANGO', CHICONCUAUTLA: 'HUAUCHINANGO',
  PAHUATLAN: 'HUAUCHINANGO', 'FRANCISCO Z MENA': 'POZA RICA', ZIHUATEUTLA: 'XICOTEPEC', JOPALA: 'CUETZALAN', 'GUADALUPE SANTA ANA': 'TECAMACHALCO',
  ZINACATEPEC: 'AJALPAN', ALTEPEXI: 'AJALPAN', 'SAN GABRIEL CHILAC': 'AJALPAN', CHILAC: 'AJALPAN', 'SANTIAGO MIAHUATLAN': 'TEHUACAN',
  'TLACOTEPEC DE BENITO JUAREZ': 'TECAMACHALCO', YEHUALTEPEC: 'TECAMACHALCO', TOCHTEPEC: 'TECAMACHALCO', 'CANADA MORELOS': 'TEHUACAN',
  CHAPULCO: 'TEHUACAN', ZOQUITLAN: 'AJALPAN', CALTEPEC: 'TEHUACAN', 'ZAPOTITLAN SALINAS': 'TEHUACAN',
  ...(() => {
    const m = {}, pue = { TLALTENANGO: 'HUEJOTZINGO', TLAXCO: 'XICOTEPEC', MIXTLA: 'TEPEACA', 'GUADALUPE VICTORIA': 'PEROTE', HUEYAPAN: 'TEZIUTLAN',
      ZARAGOZA: 'TLATLAUQUITEPEC', HUEHUETLA: 'CUETZALAN', AHUACATLAN: 'ZACATLAN', JALPAN: 'XICOTEPEC', TLAPACOYA: 'XICOTEPEC', PANTEPEC: 'XICOTEPEC',
      COXCATLAN: 'AJALPAN', 'VICENTE GUERRERO': 'AJALPAN', ELOXOCHITLAN: 'ZONGOLICA', ESPERANZA: 'ORIZABA', TETELA: 'ZACATLAN', LIBRES: 'HUAMANTLA',
      ORIENTAL: 'HUAMANTLA', 'VENUSTIANO CARRANZA': 'POZA RICA', TEPATLAXCO: 'TEPEACA', XOCHITLAN: 'ZACAPOAXTLA', ZOQUIAPAN: 'CUETZALAN',
      TILAPA: 'IZUCAR', CHILA: 'IZUCAR', ACATLAN: 'IZUCAR', CHIAUTLA: 'CHIETLA', TLACOTEPEC: 'TECAMACHALCO', HONEY: 'HUAUCHINANGO', SERDAN: 'TECAMACHALCO' };
    for (const [k, v] of Object.entries(pue)) for (const e of ['PUE', 'PUEBLA']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.104: Tabasco y Campeche a la vecina más cercana del catálogo. Antes Cárdenas, Nacajuca, Paraíso, Frontera/Centla, Jalpa de
  // Méndez, Balancán, Jonuta, Palizada, Xpujil, Seybaplaya, Sabancuy… no caían en ninguna, y «Carmen» suelto cae en Playa del Carmen.
  // Nacajuca va a Villahermosa (conurbada) y Frontera también (por carretera; Comalcalco queda igual de lejos). Algunas vecinas cruzan
  // la línea (Palenque, Chis.; Bacalar, Q. Roo, para Calakmul/Xpujil). Homónimos sólo con «Tab.»/«Tabasco» o «Camp.»/«Campeche».
  'H CARDENAS': 'HEROICA CARDENAS', NACAJUCA: 'VILLAHERMOSA', 'BOSQUES DE SALOYA': 'VILLAHERMOSA', TAMULTE: 'VILLAHERMOSA',
  'PLAYAS DEL ROSARIO': 'VILLAHERMOSA', CENTLA: 'VILLAHERMOSA', 'JALPA DE MENDEZ': 'CUNDUACAN', TACOTALPA: 'TEAPA', BALANCAN: 'TENOSIQUE',
  JONUTA: 'MACUSPANA', 'CIUDAD PEMEX': 'MACUSPANA', 'CD PEMEX': 'MACUSPANA', PALIZADA: 'CIUDAD DEL CARMEN', 'ISLA AGUADA': 'CIUDAD DEL CARMEN',
  XPUJIL: 'BACALAR', CALAKMUL: 'BACALAR', TENABO: 'HECELCHAKAN', POMUCH: 'HECELCHAKAN', SEYBAPLAYA: 'CAMPECHE', DZITBALCHE: 'CALKINI',
  BECAL: 'CALKINI', SABANCUY: 'ESCARCEGA',
  ...(() => {
    const m = {}, tab = { CARDENAS: 'HEROICA CARDENAS', 'HEROICA CARDENAS': 'HEROICA CARDENAS', PARAISO: 'COMALCALCO', FRONTERA: 'VILLAHERMOSA',
      CENTRO: 'VILLAHERMOSA', JALAPA: 'MACUSPANA', 'EMILIANO ZAPATA': 'PALENQUE', JALPA: 'CUNDUACAN' };
    for (const [k, v] of Object.entries(tab)) for (const e of ['TAB', 'TABASCO']) m[`${k} ${e}`] = v;
    const camp = { CANDELARIA: 'ESCARCEGA', CARMEN: 'CIUDAD DEL CARMEN', LERMA: 'CAMPECHE', CHINA: 'CAMPECHE' };
    for (const [k, v] of Object.entries(camp)) for (const e of ['CAMP', 'CAMPECHE']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.105: Yucatán y Quintana Roo a la vecina más cercana del catálogo. Antes Progreso, Hunucmá, Peto, Muna, Espita, Chemax,
  // Puerto Morelos, Holbox, Mahahual, José María Morelos… no caían en ninguna, «Benito Juárez Q. Roo» caía en Cd. Juárez y
  // «Álvaro Obregón Q. Roo» en CDMX. Algunas vecinas cruzan la línea (Calkiní, Camp., para Maxcanú y Halachó). Homónimos (Progreso,
  // San Felipe, Benito Juárez, Lázaro Cárdenas, Morelos…) sólo con «Yuc.»/«Yucatán» o «Q. Roo»/«Quintana Roo».
  CAUCEL: 'MERIDA', CONKAL: 'MERIDA', CHICXULUB: 'MERIDA', 'CHICXULUB PUERTO': 'MERIDA', 'CHICXULUB PUEBLO': 'MERIDA', HUNUCMA: 'MERIDA',
  CELESTUN: 'MERIDA', ACANCEH: 'MERIDA', TECOH: 'MERIDA', TIXKOKOB: 'MOTUL', DZIDZANTUN: 'MOTUL', MAXCANU: 'CALKINI', HALACHO: 'CALKINI',
  MUNA: 'TICUL', PETO: 'TEKAX', TZUCACAB: 'TEKAX', TEABO: 'OXKUTZCAB', AKIL: 'OXKUTZCAB', SOTUTA: 'IZAMAL', TEMAX: 'IZAMAL', BUCTZOTZ: 'IZAMAL',
  CENOTILLO: 'IZAMAL', ESPITA: 'TIZIMIN', 'RIO LAGARTOS': 'TIZIMIN', CHEMAX: 'VALLADOLID', PISTE: 'VALLADOLID', 'CHICHEN ITZA': 'VALLADOLID',
  TINUM: 'VALLADOLID', TIHOSUCO: 'VALLADOLID', 'PUERTO MORELOS': 'CANCUN', 'PUERTO AVENTURAS': 'PLAYA DEL CARMEN', AKUMAL: 'TULUM',
  HOLBOX: 'KANTUNILKIN', CHIQUILA: 'KANTUNILKIN', 'LEONA VICARIO': 'KANTUNILKIN', CALDERITAS: 'CHETUMAL', 'SUBTENIENTE LOPEZ': 'CHETUMAL',
  'OTHON P BLANCO': 'CHETUMAL', MAHAHUAL: 'BACALAR', XCALAK: 'BACALAR', 'NICOLAS BRAVO': 'BACALAR', 'JOSE MARIA MORELOS': 'CARRILLO PUERTO',
  DZIUCHE: 'CARRILLO PUERTO', 'F CARRILLO PUERTO': 'CARRILLO PUERTO', 'FELIPE CARRILLO PUERTO': 'CARRILLO PUERTO',
  ...(() => {
    const m = {}, yuc = { PROGRESO: 'MERIDA', 'SAN FELIPE': 'TIZIMIN', UMAN: 'MERIDA', KANASIN: 'MERIDA', VALLADOLID: 'VALLADOLID' };
    for (const [k, v] of Object.entries(yuc)) for (const e of ['YUC', 'YUCATAN']) m[`${k} ${e}`] = v;
    const qroo = { 'BENITO JUAREZ': 'CANCUN', SOLIDARIDAD: 'PLAYA DEL CARMEN', 'LAZARO CARDENAS': 'KANTUNILKIN', 
      'ALVARO OBREGON': 'CHETUMAL', 'JOSE MA MORELOS': 'CARRILLO PUERTO', MORELOS: 'CARRILLO PUERTO' };
    for (const [k, v] of Object.entries(qroo)) for (const e of ['QROO', 'Q ROO', 'QUINTANA ROO']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.106: Chiapas a la vecina más cercana del catálogo. Antes Berriozábal, Zinacantán, Chamula, Teopisca, Las Margaritas,
  // La Trinitaria, Cacahoatán, Tuxtla Chico, Jiquipilas, Yajalón, Villa Corzo… no caían en ninguna. Conurbadas a su ciudad
  // (Berriozábal → Tuxtla, Reforma → Villahermosa). Homónimos (Tonalá, Reforma, Juárez, Altamirano, Mazatán, Ciudad Hidalgo,
  // Venustiano Carranza, San Fernando, La Independencia, Las Rosas…) sólo con «Chis.»/«Chiapas».
  'SAN CRISTOBAL DE LAS CASAS': 'SAN CRISTOBAL', 'SAN CRISTOBAL DE LAS C': 'SAN CRISTOBAL', SCLC: 'SAN CRISTOBAL', 'SAN CRISTOBAL EDOMEX': 'CIUDAD DE MEXICO',
  'SAN CRISTOBAL EDO MEX': 'CIUDAD DE MEXICO', 'SAN CRISTOBAL MEX': 'CIUDAD DE MEXICO', ZINACANTAN: 'SAN CRISTOBAL', CHAMULA: 'SAN CRISTOBAL',
  'SAN JUAN CHAMULA': 'SAN CRISTOBAL', TEOPISCA: 'SAN CRISTOBAL', HUIXTAN: 'SAN CRISTOBAL', TENEJAPA: 'SAN CRISTOBAL', CHENALHO: 'SAN CRISTOBAL',
  LARRAINZAR: 'SAN CRISTOBAL', 'AMATENANGO DEL VALLE': 'SAN CRISTOBAL', SIMOJOVEL: 'SAN CRISTOBAL', BERRIOZABAL: 'TUXTLA GUTIERREZ',
  SUCHIAPA: 'TUXTLA GUTIERREZ', CHICOASEN: 'TUXTLA GUTIERREZ', COPAINALA: 'TUXTLA GUTIERREZ', TECPATAN: 'OCOZOCOAUTLA', ACALA: 'CHIAPA DE CORZO',
  CHIAPILLA: 'CHIAPA DE CORZO', OSUMACINTA: 'CHIAPA DE CORZO', SOYALO: 'CHIAPA DE CORZO', BOCHIL: 'CHIAPA DE CORZO', JIQUIPILAS: 'CINTALAPA',
  'VILLA CORZO': 'VILLAFLORES', VILLACORZO: 'VILLAFLORES', 'PUERTO ARISTA': 'ARRIAGA', OXCHUC: 'OCOSINGO', CANCUC: 'OCOSINGO', CHILON: 'OCOSINGO',
  YAJALON: 'OCOSINGO', TILA: 'OCOSINGO', 'SALTO DE AGUA': 'PALENQUE', CATAZAJA: 'PALENQUE', 'PLAYAS DE CATAZAJA': 'PALENQUE',
  'BENEMERITO DE LAS AMERICAS': 'PALENQUE', 'LAS MARGARITAS': 'COMITAN', 'LA TRINITARIA': 'COMITAN', TZIMOL: 'COMITAN', SOCOLTENANGO: 'COMITAN',
  CHICOMUSELO: 'FRONTERA COMALAPA', 'AMATENANGO DE LA FRONTERA': 'MOTOZINTLA', 'MAZAPA DE MADERO': 'MOTOZINTLA', SILTEPEC: 'MOTOZINTLA',
  'TUXTLA CHICO': 'TAPACHULA', CACAHOATAN: 'TAPACHULA', 'UNION JUAREZ': 'TAPACHULA', METAPA: 'TAPACHULA', 'FRONTERA HIDALGO': 'TAPACHULA',
  SUCHIATE: 'TAPACHULA', 'PUERTO MADERO': 'TAPACHULA', 'PUERTO CHIAPAS': 'TAPACHULA', HUEHUETAN: 'HUIXTLA', TUZANTAN: 'HUIXTLA',
  'VILLA COMALTITLAN': 'ESCUINTLA', ACAPETAHUA: 'ESCUINTLA', ACACOYAGUA: 'ESCUINTLA', OSTUACAN: 'PICHUCALCO', SUNUAPA: 'PICHUCALCO',
  IXTACOMITAN: 'PICHUCALCO', SOLOSUCHIAPA: 'PICHUCALCO', 'ESTACION JUAREZ': 'PICHUCALCO',
  ...(() => {
    const m = {}, chis = { TONALA: 'ARRIAGA', REFORMA: 'VILLAHERMOSA', JUAREZ: 'PICHUCALCO', ALTAMIRANO: 'OCOSINGO', MAZATAN: 'TAPACHULA',
      'CIUDAD HIDALGO': 'TAPACHULA', 'CD HIDALGO': 'TAPACHULA', 'VENUSTIANO CARRANZA': 'SAN CRISTOBAL', 'SAN FERNANDO': 'TUXTLA GUTIERREZ',
      'LA INDEPENDENCIA': 'COMITAN', 'LAS ROSAS': 'COMITAN', 'EL PORVENIR': 'MOTOZINTLA', 'BELLA VISTA': 'FRONTERA COMALAPA', 'SAN CRISTOBAL': 'SAN CRISTOBAL' };
    for (const [k, v] of Object.entries(chis)) for (const e of ['CHIS', 'CHIAPAS']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.107: Oaxaca a la vecina más cercana del catálogo. Antes «Ocotlán de Morelos» caía en Ocotlán, Jal., «Ixtlán de Juárez»
  // en Cd. Juárez, «Zacatepec Oax.» en Morelos, «Río Grande Oax.» en Zacatecas y «Temascal» en Temascalcingo; Xoxocotlán, Etla,
  // Mitla, El Tule, Juquila, San Blas Atempa… no caían en ninguna. Algunas vecinas cruzan la línea (Arriaga, Chis., para el
  // oriente del Istmo; Tehuacán, Pue., para la Cañada; Tezonapa, Ver., para Cosolapa). Homónimos sólo con «Oax.»/«Oaxaca».
  'OCOTLAN DE MORELOS': 'EJUTLA', 'SANTA CRUZ XOXOCOTLAN': 'OAXACA', XOXOCOTLAN: 'OAXACA', XOXO: 'OAXACA', 'SANTA LUCIA DEL CAMINO': 'OAXACA',
  'SANTA CRUZ AMILPAS': 'OAXACA', 'SAN JACINTO AMILPAS': 'OAXACA', TLALIXTAC: 'OAXACA', 'TLALIXTAC DE CABRERA': 'OAXACA', ETLA: 'OAXACA',
  'VILLA DE ETLA': 'OAXACA', 'SAN PABLO ETLA': 'OAXACA', 'SANTA MARIA DEL TULE': 'OAXACA', 'IXTLAN DE JUAREZ': 'OAXACA', GUELATAO: 'OAXACA',
  CUILAPAM: 'ZAACHILA', 'CUILAPAM DE GUERRERO': 'ZAACHILA', 'SAN BARTOLO COYOTEPEC': 'ZAACHILA', ZIMATLAN: 'ZAACHILA', 'ZIMATLAN DE ALVAREZ': 'ZAACHILA',
  MITLA: 'TLACOLULA', 'SAN PABLO VILLA DE MITLA': 'TLACOLULA', 'TEOTITLAN DEL VALLE': 'TLACOLULA', 'SOLA DE VEGA': 'EJUTLA',
  'VILLA SOLA DE VEGA': 'EJUTLA', CUICATLAN: 'NOCHIXTLAN', 'SAN JUAN BAUTISTA CUICATLAN': 'NOCHIXTLAN', TEPOSCOLULA: 'NOCHIXTLAN',
  COIXTLAHUACA: 'NOCHIXTLAN', TAMAZULAPAN: 'HUAJUAPAN', 'TAMAZULAPAN DEL PROGRESO': 'HUAJUAPAN', SILACAYOAPAN: 'HUAJUAPAN',
  JUXTLAHUACA: 'PUTLA', 'SANTIAGO JUXTLAHUACA': 'PUTLA', 'HUAUTLA DE JIMENEZ': 'TEHUACAN', COSOLAPA: 'TEZONAPA',
  'ACATLAN DE PEREZ FIGUEROA': 'TEZONAPA', 'VALLE NACIONAL': 'TUXTEPEC', 'SAN JUAN BAUTISTA VALLE NACIONAL': 'TUXTEPEC', OJITLAN: 'TUXTEPEC',
  'SAN LUCAS OJITLAN': 'TUXTEPEC', USILA: 'TUXTEPEC', 'JALAPA DE DIAZ': 'TUXTEPEC', 'UNION HIDALGO': 'JUCHITAN', 'EL ESPINAL': 'JUCHITAN',
  NILTEPEC: 'JUCHITAN', IXTALTEPEC: 'IXTEPEC', 'ASUNCION IXTALTEPEC': 'IXTEPEC', 'SAN BLAS ATEMPA': 'TEHUANTEPEC', MIXTEQUILLA: 'TEHUANTEPEC',
  ZANATEPEC: 'ARRIAGA', 'SANTO DOMINGO ZANATEPEC': 'ARRIAGA', TAPANATEPEC: 'ARRIAGA', 'SAN PEDRO TAPANATEPEC': 'ARRIAGA', CHAHUITES: 'ARRIAGA',
  'BARRIO DE LA SOLEDAD': 'MATIAS ROMERO', PALOMARES: 'MATIAS ROMERO', JAMILTEPEC: 'PINOTEPA', 'SANTIAGO JAMILTEPEC': 'PINOTEPA',
  TUTUTEPEC: 'PUERTO ESCONDIDO', 'VILLA DE TUTUTEPEC': 'PUERTO ESCONDIDO', COLOTEPEC: 'PUERTO ESCONDIDO', 'SANTA MARIA COLOTEPEC': 'PUERTO ESCONDIDO',
  'SAN PEDRO MIXTEPEC': 'PUERTO ESCONDIDO', JUQUILA: 'PUERTO ESCONDIDO', 'SANTA CATARINA JUQUILA': 'PUERTO ESCONDIDO', MAZUNTE: 'POCHUTLA',
  ZIPOLITE: 'POCHUTLA', 'PUERTO ANGEL': 'POCHUTLA', 'CANDELARIA LOXICHA': 'POCHUTLA',
  ...(() => {
    const m = {}, oax = { OCOTLAN: 'EJUTLA', ZACATEPEC: 'PUTLA', 'RIO GRANDE': 'PUERTO ESCONDIDO', TULE: 'OAXACA', 'EL TULE': 'OAXACA',
      TEMASCAL: 'TUXTEPEC', IXTLAN: 'OAXACA', 'SAN BLAS': 'TEHUANTEPEC', ESPINAL: 'JUCHITAN', 'SANTA LUCIA': 'OAXACA', 'SAN BARTOLO': 'ZAACHILA' };
    for (const [k, v] of Object.entries(oax)) for (const e of ['OAX', 'OAXACA']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.108: Guerrero a la vecina más cercana del catálogo. Antes «Zumpango del Río» caía en CDMX (alias de Zumpango, Edomex),
  // «San Luis Acatlán» en San Luis Potosí, «San Miguel Totolapan» en Tepoztlán (alias de Totolapan, Mor.), «Juchitán Gro.» en
  // Oaxaca y «Benito Juárez Gro.» en Cd. Juárez; Coyuca de Catalán, Tierra Colorada, Cuajinicuilapa, Marquelia, La Unión, Tlapehuala,
  // Chichihualco… no caían en ninguna. Homónimos (Juchitán, Benito Juárez, Cocula, Copala, La Unión, San Marcos, Tlacotepec,
  // Acatepec, Zumpango, San Jerónimo) sólo con «Gro.»/«Guerrero».
  'COYUCA DE CATALAN': 'CIUDAD ALTAMIRANO', CUTZAMALA: 'CIUDAD ALTAMIRANO', 'CUTZAMALA DE PINZON': 'CIUDAD ALTAMIRANO', TLAPEHUALA: 'CIUDAD ALTAMIRANO',
  ZIRANDARO: 'CIUDAD ALTAMIRANO', TLALCHAPA: 'ARCELIA', AJUCHITLAN: 'ARCELIA', 'AJUCHITLAN DEL PROGRESO': 'ARCELIA', 'SAN MIGUEL TOTOLAPAN': 'ARCELIA',
  'LA UNION DE ISIDORO MONTES DE OCA': 'ZIHUATANEJO', COAHUAYUTLA: 'ZIHUATANEJO', 'SAN LUIS SAN PEDRO': 'TECPAN', 'SAN JERONIMO DE JUAREZ': 'ATOYAC DE ALVAREZ',
  'PUERTO MARQUES': 'ACAPULCO', 'PIE DE LA CUESTA': 'ACAPULCO', 'CIUDAD RENACIMIENTO': 'ACAPULCO', XALTIANGUIS: 'ACAPULCO', 'TIERRA COLORADA': 'CHILPANCINGO',
  'JUAN R ESCUDERO': 'CHILPANCINGO', 'ZUMPANGO DEL RIO': 'CHILPANCINGO', 'EDUARDO NERI': 'CHILPANCINGO', CHICHIHUALCO: 'CHILPANCINGO',
  'LEONARDO BRAVO': 'CHILPANCINGO', 'HELIODORO CASTILLO': 'CHILPANCINGO', 'GENERAL HELIODORO CASTILLO': 'CHILPANCINGO', TECOANAPA: 'CHILPANCINGO',
  MOCHITLAN: 'TIXTLA', 'MARTIR DE CUILAPAN': 'TIXTLA', APANGO: 'TIXTLA', QUECHULTENANGO: 'CHILAPA', 'AYUTLA DE LOS LIBRES': 'CHILAPA', ATLIXTAC: 'CHILAPA',
  'CRUZ GRANDE': 'OMETEPEC', 'FLORENCIO VILLARREAL': 'OMETEPEC', MARQUELIA: 'OMETEPEC', CUAJINICUILAPA: 'OMETEPEC', 'SAN LUIS ACATLAN': 'OMETEPEC',
  AZOYU: 'OMETEPEC', IGUALAPA: 'OMETEPEC', TLACOACHISTLAHUACA: 'OMETEPEC', XOCHISTLAHUACA: 'OMETEPEC', 'ZAPOTITLAN TABLAS': 'TLAPA',
  MALINALTEPEC: 'TLAPA', METLATONOC: 'TLAPA', ALCOZAUCA: 'TLAPA', COCHOAPA: 'TLAPA', 'COCHOAPA EL GRANDE': 'TLAPA', 'BUENAVISTA DE CUELLAR': 'IGUALA',
  TEPECOACUILCO: 'IGUALA', APAXTLA: 'TELOLOAPAN', 'APAXTLA DE CASTREJON': 'TELOLOAPAN', IXCATEOPAN: 'TELOLOAPAN', 'CUETZALA DEL PROGRESO': 'TELOLOAPAN',
  TETIPAC: 'TAXCO', PILCAYA: 'TAXCO', JULIANTLA: 'TAXCO', 'ATENANGO DEL RIO': 'HUITZUCO', COPALILLO: 'HUITZUCO',
  ...(() => {
    const m = {}, gro = { JUCHITAN: 'OMETEPEC', 'BENITO JUAREZ': 'ATOYAC DE ALVAREZ', 'SAN JERONIMO': 'ATOYAC DE ALVAREZ', COCULA: 'IGUALA', COPALA: 'OMETEPEC',
      'LA UNION': 'ZIHUATANEJO', 'SAN MARCOS': 'ACAPULCO', TLACOTEPEC: 'CHILPANCINGO', ACATEPEC: 'CHILAPA', ZUMPANGO: 'CHILPANCINGO' };
    for (const [k, v] of Object.entries(gro)) for (const e of ['GRO', 'GUERRERO']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.109: Veracruz a la vecina más cercana del catálogo. Antes «Nogales Ver.» caía en Nogales, Son., «Gutiérrez Zamora» en
  // Zamora, Mich., «Santiago Tuxtla» en Tuxtla Gutiérrez, «Sayula de Alemán» en Sayula, Jal., «Actopan Ver.» y «Jilotepec Ver.» en
  // Hgo./Edomex y «Mariano Escobedo Ver.» en Monterrey; Fortín, Río Blanco, Cardel, Alvarado, Álamo, Nanchital, Agua Dulce… no caían
  // en ninguna. Conurbadas a su ciudad (Fortín → Córdoba, Río Blanco/Mendoza → Orizaba, Banderilla → Xalapa, Boca del Río/Medellín
  // → Veracruz, Pueblo Viejo → Tampico, Nanchital → Coatzacoalcos). Homónimos sólo con «Ver.»/«Veracruz».
  'TUXPAN DE RODRIGUEZ CANO': 'TUXPAN', TUXPAM: 'TUXPAN', 'MTZ DE LA TORRE': 'MARTINEZ DE LA TORRE', 'MARTINEZ DE LA TORRE VER': 'MARTINEZ DE LA TORRE',
  'SAN RAFAEL VER': 'MARTINEZ DE LA TORRE', 'MEDELLIN DE BRAVO': 'VERACRUZ', CARDEL: 'VERACRUZ', 'JOSE CARDEL': 'VERACRUZ', 'CD CARDEL': 'VERACRUZ',
  'LA ANTIGUA': 'VERACRUZ', 'URSULO GALVAN': 'VERACRUZ', 'PASO DE OVEJAS': 'VERACRUZ', 'SOLEDAD DE DOBLADO': 'VERACRUZ', ALVARADO: 'TLACOTALPAN',
  'LERDO DE TEJADA': 'TLACOTALPAN', 'ANGEL R CABADA': 'TLACOTALPAN', COTAXTLA: 'TLALIXCOYAN', 'IGNACIO DE LA LLAVE': 'TLALIXCOYAN',
  'ALTO LUCERO': 'NAOLINCO', BANDERILLA: 'XALAPA', TLALNELHUAYOCAN: 'XALAPA', 'RAFAEL LUCIO': 'XALAPA', 'DOS RIOS VER': 'XALAPA', TLACOLULAN: 'NAOLINCO',
  'LAS VIGAS': 'PEROTE', 'LAS VIGAS DE RAMIREZ': 'PEROTE', XICO: 'COATEPEC', JALACINGO: 'ALTOTONGA', 'GUTIERREZ ZAMORA': 'PAPANTLA', TECOLUTLA: 'PAPANTLA',
  CAZONES: 'POZA RICA', 'CAZONES DE HERRERA': 'POZA RICA', TIHUATLAN: 'POZA RICA', COATZINTLA: 'POZA RICA', 'CASTILLO DE TEAYO': 'POZA RICA',
  'ALAMO TEMAPACHE': 'CERRO AZUL', TEMAPACHE: 'CERRO AZUL', NARANJOS: 'CERRO AZUL', 'NARANJOS AMATLAN': 'CERRO AZUL', TAMALIN: 'CERRO AZUL',
  'CHINAMPA DE GOROSTIZA': 'CERRO AZUL', 'PLATON SANCHEZ': 'TANTOYUCA', 'IXHUATLAN DE MADERO': 'CHICONTEPEC', 'EL HIGO': 'TEMPOAL', NAUTLA: 'MISANTLA',
  'VEGA DE ALATORRE': 'MISANTLA', COLIPA: 'MISANTLA', 'JUCHIQUE DE FERRER': 'MISANTLA', FORTIN: 'CORDOBA', 'FORTIN DE LAS FLORES': 'CORDOBA',
  'AMATLAN DE LOS REYES': 'CORDOBA', YANGA: 'CORDOBA', CUITLAHUAC: 'CORDOBA', 'PASO DEL MACHO': 'CORDOBA', CHOCAMAN: 'CORDOBA', OMEALCA: 'TEZONAPA',
  IXTACZOQUITLAN: 'ORIZABA', 'CAMERINO Z MENDOZA': 'ORIZABA', 'CIUDAD MENDOZA': 'ORIZABA', 'CD MENDOZA': 'ORIZABA', HUILOAPAN: 'ORIZABA',
  'RAFAEL DELGADO': 'ORIZABA', MALTRATA: 'ORIZABA', ACULTZINGO: 'ORIZABA', COSCOMATEPEC: 'HUATUSCO', TOTUTLA: 'HUATUSCO',
  'CARLOS A CARRILLO': 'COSAMALOAPAN', OTATITLAN: 'COSAMALOAPAN', TLACOJALPAN: 'COSAMALOAPAN', CHACALTIANGUIS: 'COSAMALOAPAN', 'TRES VALLES': 'TIERRA BLANCA',
  'PLAYA VICENTE': 'TUXTEPEC', 'JUAN RODRIGUEZ CLARA': 'ACAYUCAN', 'SAYULA DE ALEMAN': 'ACAYUCAN', OLUTA: 'ACAYUCAN', 'VILLA OLUTA': 'ACAYUCAN',
  SOCONUSCO: 'ACAYUCAN', TEXISTEPEC: 'ACAYUCAN', 'HUEYAPAN DE OCAMPO': 'CATEMACO', 'JUAN DIAZ COVARRUBIAS': 'CATEMACO', 'SANTIAGO TUXTLA': 'SAN ANDRES TUXTLA',
  NANCHITAL: 'COATZACOALCOS', 'NANCHITAL DE LAZARO CARDENAS': 'COATZACOALCOS', 'AGUA DULCE': 'LAS CHOAPAS', 'IXHUATLAN DEL SURESTE': 'COATZACOALCOS',
  MOLOACAN: 'COATZACOALCOS', 'VILLA ALLENDE VER': 'COATZACOALCOS', COSOLEACAQUE: 'MINATITLAN', HIDALGOTITLAN: 'JALTIPAN',
  ...(() => {
    const m = {}, ver = { TUXPAN: 'TUXPAN', MARTINEZ: 'MARTINEZ DE LA TORRE', MEDELLIN: 'VERACRUZ', ACTOPAN: 'NAOLINCO', JILOTEPEC: 'NAOLINCO',
      'EMILIANO ZAPATA': 'XALAPA', ALAMO: 'CERRO AZUL', 'PUEBLO VIEJO': 'TAMPICO', NOGALES: 'ORIZABA', 'RIO BLANCO': 'ORIZABA', TOMATLAN: 'HUATUSCO',
      'MARIANO ESCOBEDO': 'ORIZABA', 'BENITO JUAREZ': 'CHICONTEPEC', TEQUILA: 'ZONGOLICA', ISLA: 'COSAMALOAPAN', ALLENDE: 'COATZACOALCOS', ALVARADO: 'TLACOTALPAN' };
    for (const [k, v] of Object.entries(ver)) for (const e of ['VER', 'VERACRUZ']) m[`${k} ${e}`] = v;
    return m;
  })(),
  // 4.19.110: Estado de México a la vecina más cercana del catálogo (la zona conurbada de CDMX ya estaba). Antes «La Paz Edomex»
  // y «Los Reyes La Paz» caían en La Paz, BCS, «Coatepec Harinas» en Coatepec, Ver., «Almoloya de Juárez» en Cd. Juárez,
  // «Juchitepec de Mariano Riva Palacio» en Cd. Cuauhtémoc, Chih. (alias de Riva Palacio) e «Ixtapan del Oro» en Ixtapan de la Sal;
  // Lerma, Tenango, Tianguistenco, Teotihuacán, El Oro, Villa Victoria, Teoloyucan… no caían en ninguna. Algunas vecinas cruzan
  // la línea (Tizayuca y Tula, Hgo.; San Juan del Río, Qro.). Homónimos (El Oro, La Paz, Rayón, Chapultepec, Zacualpan, Ojo de
  // Agua, Villa Guerrero) sólo con «Edomex»/«Edo. Méx.»/«Méx.».
  LERMA: 'TOLUCA', 'LERMA DE VILLADA': 'TOLUCA', OCOYOACAC: 'TOLUCA', XONACATLAN: 'TOLUCA', CALIMAYA: 'TOLUCA', MEXICALTZINGO: 'TOLUCA',
  'ALMOLOYA DE JUAREZ': 'TOLUCA', OTZOLOTEPEC: 'TOLUCA', 'SAN ANTONIO LA ISLA': 'TOLUCA', TIANGUISTENCO: 'TOLUCA',
  'SANTIAGO TIANGUISTENCO': 'TOLUCA', XALATLACO: 'TOLUCA', CAPULHUAC: 'TOLUCA', 'ALMOLOYA DEL RIO': 'TOLUCA', 'TENANGO DEL VALLE': 'TENANCINGO',
  'TENANGO DE ARISTA': 'TENANCINGO', JOQUICINGO: 'TENANCINGO', TEXCALYACAC: 'TENANCINGO', OCUILAN: 'TENANCINGO', MALINALCO: 'TENANCINGO',
  ZUMPAHUACAN: 'TENANCINGO', 'COATEPEC HARINAS': 'IXTAPAN DE LA SAL', TONATICO: 'IXTAPAN DE LA SAL',
  'ALMOLOYA DE ALQUISIRAS': 'IXTAPAN DE LA SAL', SULTEPEC: 'TEJUPILCO', TEXCALTITLAN: 'TEJUPILCO', TEMASCALTEPEC: 'TEJUPILCO',
  'SAN SIMON DE GUERRERO': 'TEJUPILCO', AMATEPEC: 'TEJUPILCO', TLATLAYA: 'TEJUPILCO', LUVIANOS: 'TEJUPILCO', ZACAZONAPAN: 'VALLE DE BRAVO',
  OTZOLOAPAN: 'VALLE DE BRAVO', 'SANTO TOMAS DE LOS PLATANOS': 'VALLE DE BRAVO', AMANALCO: 'VALLE DE BRAVO', 'DONATO GUERRA': 'VALLE DE BRAVO',
  'IXTAPAN DEL ORO': 'VALLE DE BRAVO', 'VILLA DE ALLENDE': 'VALLE DE BRAVO', 'VILLA VICTORIA': 'IXTLAHUACA', 'SAN FELIPE DEL PROGRESO': 'ATLACOMULCO',
  'SAN JOSE DEL RINCON': 'ATLACOMULCO', 'EL ORO DE HIDALGO': 'TEMASCALCINGO', JIQUIPILCO: 'TEMOAYA', ACULCO: 'ACAMBAY', TIMILPAN: 'ACAMBAY',
  POLOTITLAN: 'SAN JUAN DEL RIO', SOYANIQUILPAN: 'JILOTEPEC', 'CHAPA DE MOTA': 'JILOTEPEC', 'VILLA DEL CARBON': 'JILOTEPEC', TEOLOYUCAN: 'TEPOTZOTLAN',
  NEXTLALPAN: 'TEPOTZOTLAN', JALTENCO: 'TEPOTZOTLAN',
  'ISIDRO FABELA': 'TEPOTZOTLAN', JILOTZINGO: 'TEPOTZOTLAN', APAXCO: 'TULA', HUEYPOXTLA: 'TIZAYUCA', TEQUIXQUIAC: 'TIZAYUCA', TEMASCALAPA: 'TIZAYUCA',
  TEOTIHUACAN: 'OTUMBA', 'SAN JUAN TEOTIHUACAN': 'OTUMBA', 'TEOTIHUACAN DE ARISTA': 'OTUMBA', 'SAN MARTIN DE LAS PIRAMIDES': 'OTUMBA',
  AXAPUSCO: 'OTUMBA', NOPALTEPEC: 'OTUMBA', TEPEXPAN: 'CIUDAD DE MEXICO', CHICONCUAC: 'CIUDAD DE MEXICO', TEZOYUCA: 'CIUDAD DE MEXICO',
  ATENCO: 'CIUDAD DE MEXICO', 'LOS REYES LA PAZ': 'CIUDAD DE MEXICO', 'LOS REYES ACAQUILPAN': 'CIUDAD DE MEXICO', 'CIUDAD AZTECA': 'CIUDAD DE MEXICO',
  'CIUDAD SATELITE': 'CIUDAD DE MEXICO', 'CD SATELITE': 'CIUDAD DE MEXICO', 'PLAZA SATELITE': 'CIUDAD DE MEXICO', INTERLOMAS: 'CIUDAD DE MEXICO',
  'LOMAS VERDES': 'CIUDAD DE MEXICO', 'SANTA CLARA COATITLA': 'CIUDAD DE MEXICO', 'OJO DE AGUA TECAMAC': 'CIUDAD DE MEXICO',
  TLALMANALCO: 'AMECAMECA', AYAPANGO: 'AMECAMECA', 'TENANGO DEL AIRE': 'AMECAMECA', JUCHITEPEC: 'AMECAMECA',
  'JUCHITEPEC DE MARIANO RIVA PALACIO': 'AMECAMECA', OZUMBA: 'AMECAMECA', 'OZUMBA DE ALZATE': 'AMECAMECA', TEPETLIXPA: 'AMECAMECA',
  ATLAUTLA: 'AMECAMECA', ECATZINGO: 'AMECAMECA', TEMAMATLA: 'AMECAMECA', COCOTITLAN: 'AMECAMECA',
  // 4.19.111: CDMX. Alcaldías y colonias que no caían en ninguna o caían en otro estado («Benito Juárez CDMX» y «Juárez CDMX» →
  // Cd. Juárez). Las de nombre único van sueltas; las ambiguas (Miguel Hidalgo, Venustiano Carranza, Cuauhtémoc, Benito Juárez,
  // Juárez, Guerrero, Morelos: municipios o colonias en otros estados) sólo con «Alcaldía/Del./Delegación» o con «CDMX/DF».
  'MAGDALENA CONTRERAS': 'CIUDAD DE MEXICO', 'MILPA ALTA': 'CIUDAD DE MEXICO', 'DISTRITO FEDERAL': 'CIUDAD DE MEXICO', DF: 'CIUDAD DE MEXICO',
  'D F': 'CIUDAD DE MEXICO', 'CD MX': 'CIUDAD DE MEXICO', POLANCO: 'CIUDAD DE MEXICO', TACUBAYA: 'CIUDAD DE MEXICO', TACUBA: 'CIUDAD DE MEXICO',
  NARVARTE: 'CIUDAD DE MEXICO', 'ROMA NORTE': 'CIUDAD DE MEXICO', 'ROMA SUR': 'CIUDAD DE MEXICO', CONDESA: 'CIUDAD DE MEXICO',
  'SAN ANGEL': 'CIUDAD DE MEXICO', MIXCOAC: 'CIUDAD DE MEXICO', TLATELOLCO: 'CIUDAD DE MEXICO', TEPITO: 'CIUDAD DE MEXICO', COAPA: 'CIUDAD DE MEXICO',
  CHURUBUSCO: 'CIUDAD DE MEXICO', 'CIUDAD UNIVERSITARIA': 'CIUDAD DE MEXICO',
  ...(() => {
    const m = {};
    const alc = ['BENITO JUAREZ', 'CUAUHTEMOC', 'MIGUEL HIDALGO', 'VENUSTIANO CARRANZA', 'GUSTAVO A MADERO', 'ALVARO OBREGON', 'COYOACAN', 'TLALPAN',
      'IZTAPALAPA', 'IZTACALCO', 'AZCAPOTZALCO', 'XOCHIMILCO', 'TLAHUAC', 'CUAJIMALPA', 'MAGDALENA CONTRERAS', 'LA MAGDALENA CONTRERAS', 'MILPA ALTA'];
    for (const a of alc) for (const p of ['ALCALDIA', 'DEL', 'DELEGACION']) m[`${p} ${a}`] = 'CIUDAD DE MEXICO';
    for (const a of [...alc, 'JUAREZ', 'COL JUAREZ', 'COLONIA JUAREZ', 'GUERRERO', 'MORELOS', 'DOCTORES'])
      for (const e of ['CDMX', 'CD MX', 'DF', 'D F', 'CIUDAD DE MEXICO', 'CD DE MEXICO']) m[`${a} ${e}`] = 'CIUDAD DE MEXICO';
    return m;
  })(),
  ...(() => {
    const m = {}, mex = { 'EL ORO': 'TEMASCALCINGO', 'LA PAZ': 'CIUDAD DE MEXICO', RAYON: 'TOLUCA', CHAPULTEPEC: 'TOLUCA', ZACUALPAN: 'IXTAPAN DE LA SAL',
      'OJO DE AGUA': 'CIUDAD DE MEXICO', COYOTEPEC: 'TEPOTZOTLAN', 'MELCHOR OCAMPO': 'TEPOTZOTLAN', 'VILLA CUAUHTEMOC': 'TOLUCA', TENANGO: 'TENANCINGO',
      'VILLA GUERRERO': 'TENANCINGO' };
    for (const [k, v] of Object.entries(mex)) for (const e of ['EDOMEX', 'EDO MEX', 'MEX', 'EDO DE MEXICO', 'ESTADO DE MEXICO']) m[`${k} ${e}`] = v;
    return m;
  })(),
};
/** Ciudad representativa de cada estado (para clientes finales, que vienen por estado). */
export const CIUDAD_POR_ESTADO = (() => { const m = {}; for (const [k, v] of Object.entries(CIUDADES)) if (!m[v.estado]) m[v.estado] = k; m['ESTADO DE MEXICO'] = 'TOLUCA'; m.GUANAJUATO = 'LEON'; m['BAJA CALIFORNIA'] = 'TIJUANA'; m.COAHUILA = 'SALTILLO'; m.SINALOA = 'CULIACAN'; m.TAMAULIPAS = 'TAMPICO'; m.VERACRUZ = 'VERACRUZ'; return m; })();
// 4.7.54: palabras completas (antes «WEBER PUEBLA» salía virtual) y «GENERAL ESCOBEDO» es municipio de Monterrey, no virtual (4.19.91: «General Simón Bolívar», Dgo., ni 4.19.92: «General Cepeda», Coah., ni 4.19.97: «General Plutarco Elías Calles», Son.).
// 4.19.113: las excepciones de «GENERAL» salen de los alias «GENERAL …» (antes «General Heliodoro Castillo», Gro., tenía alias
// pero salía virtual porque faltaba en la lista a mano); así un alias nuevo de «General …» ya no puede quedar tapado.
const GENERAL_MUNICIPIO = ['ESCOBEDO', ...Object.keys(ALIAS).filter((k) => k.startsWith('GENERAL ')).map((k) => k.slice(8).split(' ')[0])];
const VIRTUAL = new RegExp(`(^|[^A-Z])(E-?COMMERCE|AMAZON|MERCADO ?LIBRE|ONLINE|EN LINEA|WEB|DIGITAL|CORPORATIVO|MATRIZ|GENERAL(?! (?:${[...new Set(GENERAL_MUNICIPIO)].join('|')})(?![A-Z]))|CEDIS|SIN SUCURSAL)($|[^A-Z])`);

/** Ciudad de una sucursal por su nombre. `null` si es virtual (e-commerce) o no se reconoce. */
// 4.19.115: memo por texto normalizado (~25 µs por búsqueda con ~3 000 alias; el modelo se rearma en cada recarga con las
// mismas sucursales y vendedores). Se devuelve una copia para que nadie ensucie el memo; tope de 5 000 entradas.
const MEMO_SUCURSAL = new Map();
export function ciudadDeSucursal(nombre) {
  const s = norm(nombre);
  if (!s) return null;
  let r = MEMO_SUCURSAL.get(s);
  if (!r) {
    r = buscarCiudad(s);
    // 4.19.114: segunda pasada sólo si no cayó en ninguna (lo que ya caía no cambia): siglas con puntos o espacios juntas
    // («S.L.P.» → «SLP», «N.L.» → «NL») y abreviaturas sueltas expandidas («SN PEDRO NL», «SN NICOLAS», «EDOMEX»).
    if (!r.ciudad && !r.virtual) { const x = expandirAbrev(s); if (x !== s) r = buscarCiudad(x); }
    if (MEMO_SUCURSAL.size >= 5000) MEMO_SUCURSAL.clear();
    MEMO_SUCURSAL.set(s, r);
  }
  return { ...r };
}
const ABREV_BUSCA = { SN: 'SAN', STA: 'SANTA', STO: 'SANTO', GPE: 'GUADALUPE', GRAL: 'GENERAL', NVO: 'NUEVO', NVA: 'NUEVA', PTO: 'PUERTO', CD: 'CIUDAD', EDOMEX: 'EDO MEX' };
export function expandirAbrev(s) {
  const ws = String(s).replace(/[^A-Z]+/g, ' ').trim().split(' ').filter(Boolean), o = [];
  for (let i = 0; i < ws.length; i++) {
    if (ws[i].length === 1 && ws[i + 1]?.length === 1) { let j = i; while (ws[j + 1]?.length === 1) j++; o.push(ws.slice(i, j + 1).join('')); i = j; continue; }
    o.push(ABREV_BUSCA[ws[i]] ?? ws[i]);
  }
  return o.join(' ');
}
function buscarCiudad(s) {
  if (VIRTUAL.test(s)) return { ciudad: null, virtual: true };
  if (ALIAS[s]) return { ciudad: ALIAS[s], virtual: false };
  if (CIUDADES[s] && !SOLO_CON_ESTADO.has(s)) return { ciudad: s, virtual: false };
  // 4.7.53: palabras completas (antes «NAPOLEON» → León y «MONTE» → Monterrey) y el alias/ciudad más largo primero (antes
  // «SUC ESTADO DE MEXICO» → CDMX por «MEXICO» y «BAJA CALIFORNIA SUR …» → Tijuana). Números y signos separan («GDL1», «MTY-SUR»).
  // 4.19.96: el nombre del estado («SINALOA», «COAHUILA», «ZACATECAS», «SAN LUIS POTOSI»…) sólo decide si no aparece otra ciudad:
  // antes «MAZATLAN SINALOA» caía en Culiacán, «TORREON COAHUILA» en Saltillo y «PUERTO VALLARTA JALISCO» en Guadalajara. Se
  // aparta (y se quita del texto, para que «NUEVO LEON» no deje «LEON» ni «ESTADO DE MEXICO» deje «MEXICO») y se usa al final.
  let t = ` ${s.replace(/[^A-Z]+/g, ' ').trim()} `, estado = null; const w = t.trim();
  const apartar = (k, v) => { estado ??= v; t = t.replace(` ${k} `, ' '); };
  // 4.19.112: las siglas que también son alias de la capital («QRO», «SLP», «CHIH», «AGS») se apartan como el nombre del estado
  // (antes «SAN JUAN DEL RIO QRO» caía en Querétaro, «PARRAL CHIH» en Chihuahua, «CIUDAD VALLES SLP» en SLP), y si una ciudad del
  // catálogo más larga contiene al alias, gana la ciudad (antes «SUC ACATLAN DE JUAREZ» caía en Cd. Juárez por «JUAREZ»).
  for (const [k, v] of ALIAS_LARGOS) if (t.includes(` ${k} `)) {
    if (ESTADO_TEXTO.has(k) || SIGLA_CAPITAL.has(k)) { apartar(k, v); continue; }
    const c = CIUDADES_LARGAS.find((x) => x.length > k.length && t.includes(` ${x} `) && ` ${x} `.includes(` ${k} `) && !ESTADO_TEXTO.has(x));
    return { ciudad: c ?? v, virtual: false };
  }
  for (const k of CIUDADES_LARGAS) if (t.includes(` ${k} `)) { if (ESTADO_TEXTO.has(k) && t.trim() !== k) { apartar(k, k); continue; } return { ciudad: k, virtual: false }; }
  if (estado) return { ciudad: estado, virtual: false };
  // nombre parcial: palabra completa de la ciudad («CIUDAD» → la primera) o una palabra cortada de ≥ 6 letras («AGUASCAL»)
  // 4.19.56: palabras sueltas genéricas («HIDALGO», «VALLE», «SANTIAGO», «SAN JOSE»…) no caen por nombre parcial en una ciudad que las lleva.
  if (w.length >= 4 && !PARCIAL_GENERICO.has(w)) for (const k of Object.keys(CIUDADES)) if (k.length > 5 && (` ${k} `.includes(` ${w} `) || (w.length >= 6 && !w.includes(' ') && k.split(' ').some((p) => p.startsWith(w))))) return { ciudad: k, virtual: false };
  return { ciudad: null, virtual: false };
}
const PARCIAL_GENERICO = new Set(['TUXPAN', 'MARTINEZ', 'TEMASCAL', 'CRISTOBAL', 'SAN CRISTOBAL', 'CARRILLO', 'FELIPE', 'CARDENAS', 'HEROICA', 'HIDALGO', 'VALLE', 'VALLE DE', 'SANTIAGO', 'BRAVO', 'DOLORES', 'SAN JOSE', 'JOSE', 'DE LA SAL', 'LA SAL', 'ISLA', 'SANTA', 'ZAPOTLAN', 'RINCON', 'PABELLON', 'ARTEAGA', 'IXTLAN', 'DEL RIO', 'CERRO', 'AZUL', 'SAN MIGUEL', 'MIGUEL', 'ALTO', 'EL ALTO', 'MIGUEL EL ALTO', 'TIERRA', 'BLANCA', 'LOMA', 'BONITA', 'MATIAS', 'ROMERO', 'SAN ANDRES', 'ANDRES', 'FRONTERA', 'PUENTE', 'PUENTE DE', 'ATOYAC', 'COYUCA', 'ALTAMIRANO', 'BENITEZ', 'ALVAREZ', 'DE ALVAREZ', 'DE BENITEZ', 'GRANDE', 'EL GRANDE', 'JULIAN', 'SAN JULIAN', 'ATOTONILCO', 'TIZAPAN', 'DIAZ', 'DE DIAZ', 'MANUEL', 'ROSAS', 'REYES', 'DE REYES', 'VILLA', 'VILLA DE', 'DEL RINCON', 'SANTA CRUZ', 'TIZAPAN EL', 'ACATLAN', 'DE JUAREZ', 'UNION', 'UNION DE', 'MARTIN', 'SAN MARTIN', 'MARTIN HIDALGO', 'CORONA', 'VILLA CORONA DE', 'DE LOS', 'MEMBRILLOS', 'LOS MEMBRILLOS',
  'SAN ANTONIO', 'DE SAN ANTONIO', 'ANTONIO', 'DEL REY', 'DE OBREGON', 'CASIMIRO', 'CASTILLO', 'PURIFICACION', 'VILLA PURIFICACION DE',
  'CABO', 'CORRIENTES', 'ATEMAJAC', 'BRIZUELA', 'DE BRIZUELA', 'ATEMAJAC DE',
  'AHUALULCO', 'MERCADO', 'DE MERCADO', 'AHUALULCO DE', 'IXTLAHUACAN DEL', 'DEL RIO',
  'TAMAZULA', 'GORDIANO', 'DE GORDIANO', 'TAMAZULA DE',
  'JALPAN', 'SERRA', 'DE SERRA', 'JALPAN DE',
  'CUAUHTEMOC', 'CONSTITUCION', 'CIUDAD CONSTITUCION', 'QUINTIN']);
const ESTADO_TEXTO = new Set([...ESTADO_NOMBRE, 'MEXICO', 'ESTADO DE MEXICO', 'EDO MEX', 'EDO DE MEXICO', 'BAJA CALIFORNIA NORTE']);
// 4.19.96: los estados que también son ciudad del catálogo («SAN LUIS POTOSI», «ZACATECAS») entran aquí para apartarse antes que
// un alias más corto dentro de ellos («SAN LUIS» → SLP le ganaba a «CIUDAD VALLES SAN LUIS POTOSI»).
const ALIAS_LARGOS = Object.entries(ALIAS).concat([...ESTADO_TEXTO].filter((e) => CIUDADES[e] && !ALIAS[e]).map((e) => [e, e])).sort((a, b) => b[0].length - a[0].length);
// 4.19.109: ciudades del catálogo cuyo nombre suelto es ambiguo (hay homónimos en otros estados): sólo entran por alias con estado.
const SOLO_CON_ESTADO = new Set(['TUXPAN']);
const SIGLA_CAPITAL = new Set(['AGS', 'CHIH', 'QRO', 'SLP', 'DGO', 'ZAC']); // 4.19.114: + DGO, ZAC
const CIUDADES_LARGAS = Object.keys(CIUDADES).filter((k) => !SOLO_CON_ESTADO.has(k)).sort((a, b) => b.length - a.length);

// Fecha 'AAAA-MM-DD' de un valor de la base (texto ISO, con hora o no, o Date) si es una fecha real; si no (null, «pendiente»,
// '2026-13-40', Date inválido) → null. Así una fecha mala cuenta como «sin fecha» y no da NaN en el puerto ni en los camiones.
const MESES_LETRA = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre', 'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
// Número de mes (1–12) de un nombre en español o inglés, completo o abreviado (≥ 3 letras); desconocido → 0.
const mesLetra = (w) => { const v = String(w).toLowerCase(); return MESES_LETRA.findIndex((m) => v === m || (v.length >= 3 && m.startsWith(v))) % 12 + 1; };
// Día de la semana en español o inglés, completo o abreviado (≥ 3 letras: «jue», «Thu», «Thurs», «miércoles» ya sin acento).
const DIAS_SEMANA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const esDiaSemana = (w) => { const v = String(w).toLowerCase(); return v.length >= 3 && DIAS_SEMANA.some((d) => d.startsWith(v)); };
const anio4 = (a) => (a.length === 2 ? `20${a}` : a);
export function fechaIso(x) {
  if (x instanceof Date) return Number.isNaN(x.getTime()) ? null : isoLocal(x);
  // 4.12.133: marca de tiempo en milisegundos como número (Date.now(), JSON de APIs y webhooks; antes null: «sin fecha»).
  // Sólo enteros de 2000 a 2099 (13 dígitos): un folio, importe o segundos sueltos siguen null. Cuenta el día local.
  // 4.12.141: número de serie de Excel / Sheets (días desde 1899-12-30: 46352 = 2026-11-26, «46352.4375» con hora; así
  // llega una fecha leída sin formato de la hoja o pegada como número; antes null: «sin fecha»). Sólo de 2000 a 2099
  // (36526–73050): un folio, importe o año sueltos siguen null.
  if (typeof x === 'number' && x >= 36526 && x < 73051) return isoLocal(new Date(1899, 11, 30 + Math.floor(x), 12));
  if (typeof x === 'number') return Number.isInteger(x) && x >= 946684800000 && x < 4102444800000 ? isoLocal(new Date(x)) : null;
  if (typeof x !== 'string') return null;
  if (/^\s*\d{5}(?:\.\d+)?\s*$/.test(x)) return fechaIso(Number(x));
  // 4.12.137: fecha JSON de .NET / WCF («/Date(1764221400000)/», «/Date(1764221400000-0600)/», como exportan servicios web
  // ASP.NET de ERP viejos; antes null: «sin fecha»). Mismos límites que los milisegundos sueltos; cuenta el día local.
  const nd = x.trim().match(/^\\?\/Date\((\d{12,13})(?:[+-]\d{4})?\)\\?\/$/);
  if (nd) return fechaIso(Number(nd[1]));
  // 4.12.78: con el día de la semana adelante («Thu Nov 26 2026 03:54:17 GMT-0600», como sale un Date pasado a texto;
  // «Thu, 26 Nov 2026 10:30:00 GMT» de correos y encabezados; «jue 26 nov 2026», «jueves, 26 de noviembre de 2026»; antes
  // null: «sin fecha»). Sólo si el resto es una fecha: «mar 26, 2026» sigue siendo marzo 26 (no «martes»).
  const ds = norm(x).match(/^([a-z]{3,10})\.?,?\s+(.+)$/i);
  if (ds && esDiaSemana(ds[1])) { const f = fechaIso(ds[2]); if (f) return f; }
  // 4.12.132: día con ordinal («Nov 26th, 2026», «26th Nov 2026», «1º de enero de 2027», «1ro / 1er de enero», como
  // exportan plataformas en inglés y oficios en español; antes null: «sin fecha»). Sólo si sin el ordinal queda una fecha.
  const od = x.replace(/(^|[\s,/.-])(\d{1,2})\s?(?:st|nd|rd|th|ero|ro|er|o\.|\.?º|\.?°|ª)(?=[\s,/.-]|$)/i, '$1$2');
  if (od !== x) return fechaIso(od);
  // 4.12.70: «26/11/2026» o «5/1/2026 10:30» (día/mes/año como en México y en Sheets) también se lee (antes null: la fecha
  // contaba como «sin fecha»); '31/02/2026' o mes 13 siguen siendo null.
  // 4.12.73: también con guiones o puntos («26-11-2026», «5.1.2027», como algunos ERP y Excel en español); separadores mezclados siguen null.
  // 4.12.130: año de dos dígitos («26/11/26», «26-nov-26», como Excel y Sheets en México; antes null: «sin fecha») = 20AA.
  const dm = x.trim().match(/^(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})(?:[\sT].*)?$/);
  // 4.12.131: mes/día al estilo EE. UU. con diagonal sólo cuando no hay duda («11/26/2026», «1/31/26 10:30», como exportan
  // Shopify, Amazon US y Sheets en inglés; antes null: «sin fecha»): el segundo número pasa de 12 y el primero no. «5/1/2026» sigue siendo 5 de enero.
  if (dm && dm[2] === '/' && +dm[1] >= 1 && +dm[1] <= 12 && +dm[3] > 12) { const s = `${anio4(dm[4])}-${dm[1].padStart(2, '0')}-${dm[3].padStart(2, '0')}`; const t = new Date(`${s}T12:00:00`); return !Number.isNaN(t.getTime()) && isoLocal(t) === s ? s : null; }
  if (dm) { const s = `${anio4(dm[4])}-${dm[3].padStart(2, '0')}-${dm[1].padStart(2, '0')}`; const t = new Date(`${s}T12:00:00`); return !Number.isNaN(t.getTime()) && isoLocal(t) === s ? s : null; }
  // 4.12.74: con el mes en letra («26 nov 2026», «26-nov-2026», «5 de enero de 2027», «26/Nov/2026 10:30», como exportan
  // algunos ERP y reportes en español; antes null: contaba como «sin fecha»). Mes desconocido o '31 feb 2026' siguen null.
  // 4.12.122: «del» antes del año y coma tras el mes («26 de noviembre del 2026», «5 de enero, 2027»; antes null: «sin fecha»).
  // 4.12.140: la hora pegada al año con dos puntos, como el formato común de logs de Apache/Nginx y CDN («26/Nov/2026:10:30:00
  // -0600»; antes null: «sin fecha»). Sólo si tras los dos puntos viene una hora (HH:MM); la zona se ignora (cuenta el día escrito).
  const ml = norm(x).match(/^(\d{1,2})(?:\s+de\s+|[\s/.-]+)([a-z]{3,10})\.?,?(?:\s+del?\s+|[\s/.-]+)(\d{4}|\d{2})(?:(?:[\sT]|:(?=\d{1,2}:\d{2})).*)?$/i);
  if (ml) {
    const mes = mesLetra(ml[2]); if (!mes) return null;
    const s = `${anio4(ml[3])}-${String(mes).padStart(2, '0')}-${ml[1].padStart(2, '0')}`; const t = new Date(`${s}T12:00:00`); return !Number.isNaN(t.getTime()) && isoLocal(t) === s ? s : null;
  }
  // 4.12.77: mes primero, al estilo inglés («Nov 26, 2026», «November 5 2027», «nov. 26, 2026 10:30», como exportan Shopify,
  // Amazon y otras plataformas en inglés; antes null: «sin fecha»). Sin día o '31 feb' siguen null.
  // 4.12.122: también «noviembre 26 de 2026» / «nov 26 del 2026» (mes primero en español; antes null).
  const mp = norm(x).match(/^([a-z]{3,10})\.?\s+(\d{1,2}),?\s+(?:del?\s+)?(\d{4})(?:[\sT].*)?$/i);
  if (mp) {
    const mes = mesLetra(mp[1]); if (!mes) return null;
    const s = `${mp[3]}-${String(mes).padStart(2, '0')}-${mp[2].padStart(2, '0')}`; const t = new Date(`${s}T12:00:00`); return !Number.isNaN(t.getTime()) && isoLocal(t) === s ? s : null;
  }
  // 4.12.80: con la hora entre el día y el año, como `date`, asctime y logs de Unix («Nov 26 04:34:17 CST 2026»,
  // «Thu Nov 26 04:34:17 2026»; antes null: «sin fecha»). La zona en letra se ignora (cuenta el día escrito); '31 feb' sigue null.
  const ux = norm(x).match(/^([a-z]{3,10})\.?\s+(\d{1,2})\s+\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s+(?:[a-z]{2,5}\s+)?(\d{4})$/i);
  if (ux) {
    const mes = mesLetra(ux[1]); if (!mes) return null;
    const s = `${ux[3]}-${String(mes).padStart(2, '0')}-${ux[2].padStart(2, '0')}`; const t = new Date(`${s}T12:00:00`); return !Number.isNaN(t.getTime()) && isoLocal(t) === s ? s : null;
  }
  // 4.12.138: año primero con el mes en letra («2026-Nov-26», «2026/nov/26», «2026 noviembre 26», «2026-NOV-26 10:30», como
  // exportan Oracle, algunos ERP y logs; antes null: «sin fecha»). Mes desconocido o '2026-feb-31' siguen null.
  const yl = norm(x).match(/^(\d{4})[\s/.-]+([a-z]{3,10})\.?[\s/.-]+(\d{1,2})(?:[\sT].*)?$/i);
  if (yl) {
    const mes = mesLetra(yl[2]); if (!mes) return null;
    const s = `${yl[1]}-${String(mes).padStart(2, '0')}-${yl[3].padStart(2, '0')}`; const t = new Date(`${s}T12:00:00`); return !Number.isNaN(t.getTime()) && isoLocal(t) === s ? s : null;
  }
  // 4.12.72: año primero sin ceros o con diagonales («2026-1-5», «2026/01/05 10:30», como exportan Sheets y algunos ERP)
  // también se lee (antes null: contaba como «sin fecha»); '2026/02/30' o mes 13 siguen siendo null.
  // 4.12.136: también con puntos («2026.11.26», «2026.1.5 10:30», como exportan algunos ERP y Excel en configuración
  // asiática/alemana; antes null: «sin fecha»); separadores mezclados siguen null.
  const ym = x.trim().match(/^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})(?:[\sT].*)?$/);
  if (ym && (ym[2] !== '-' || ym[3].length < 2 || ym[4].length < 2)) { const s = `${ym[1]}-${ym[3].padStart(2, '0')}-${ym[4].padStart(2, '0')}`; const t = new Date(`${s}T12:00:00`); return !Number.isNaN(t.getTime()) && isoLocal(t) === s ? s : null; }
  // 4.12.76: compacta AAAAMMDD («20261126», «20261126 10:30», como exportan SAP y otros ERP; antes null: «sin fecha»).
  // Sólo en texto (un número suelto puede ser folio o importe) y año 1900–2099; '20260230' o mes 13 siguen siendo null.
  const cp = x.trim().match(/^((?:19|20)\d{2})(\d{2})(\d{2})(?:[\sT]\d.*)?$/);
  if (cp) { const s = `${cp[1]}-${cp[2]}-${cp[3]}`; const t = new Date(`${s}T12:00:00`); return !Number.isNaN(t.getTime()) && isoLocal(t) === s ? s : null; }
  const x0 = x.trim(), s = x0.slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const t = new Date(`${s}T12:00:00`); if (Number.isNaN(t.getTime()) || isoLocal(t) !== s) return null;
  // 4.7.57: con hora y zona («…T03:00:00Z», «… 03:00:00+00» de Postgres) cuenta el día local, no el de UTC:
  // a las 21:00 de Guadalajara ya es mañana en UTC y el camión/arribo salía con un día de más («llega mañana» siendo hoy).
  // 4.12.79: también «… 03:00:00 UTC», «… GMT», «… GMT-0600» / «UTC+00:00» (logs, correos, BigQuery; antes se quedaba el día
  // de UTC y de noche el camión/arribo salía con un día de más).
  const z = x0.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(Z|(?:UTC|GMT)?\s*[+-]\d{2}(?::?\d{2})?|UTC|GMT)$/i);
  if (z) {
    const zz = z[3].replace(/^(?:UTC|GMT)\s*/i, '') || 'Z';
    const off = /^z$/i.test(zz) ? 'Z' : zz.length === 3 ? `${zz}:00` : zz.includes(':') ? zz : `${zz.slice(0, 3)}:${zz.slice(3)}`;
    const u = new Date(`${z[1]}T${z[2]}${off}`); if (!Number.isNaN(u.getTime())) return isoLocal(u);
  }
  return s;
}
// Cartera por cuenta (4.7.52): la vista trae un corte por `cliente`, pero « digitalife » y «digitalife» son dos renglones que
// se juntan al limpiar la clave; antes ganaba el último que llegaba (podía ser el corte viejo). Ahora gana el de `fecha_corte`
// más reciente (una fecha ilegible pierde contra una legible; empate → el último). Cliente vacío o renglón nulo se salta.
// 4.19.21: un corte centinela del ERP/hoja («9999-12-31», «2099-12-31», «1900-01-01»: más de 20 años de hoy, como `fechaCorta()`)
// cuenta como ilegible; antes «9999-12-31» ganaba siempre como «el más reciente» y tapaba el corte real de la cuenta.
export function carteraPorCuenta(filas, hoy = new Date()) {
  const out = new Map(), anioHoy = fechaHoy(hoy).getFullYear();
  const corte = (x) => { const f = fechaIso(x); return f && Math.abs(Number(f.slice(0, 4)) - anioHoy) <= 20 ? f : null; };
  for (const c of comoLista(filas)) {
    // 4.7.74: la clave va en minúsculas como las cuentas de la Ciudad («PCEL» = «pcel»; antes no encontraba su tienda ni su sede)
    // y un cliente que no es texto ni número (objeto, lista, booleano) se salta (antes la clave «[object Object]» / «true»).
    const cl = c?.cliente, k = typeof cl === 'string' || (typeof cl === 'number' && Number.isFinite(cl)) ? String(cl).trim().toLowerCase() : ''; if (!k) continue;
    // 4.7.81: DSO vacío/ilegible queda null (antes 0 y bajaba el DSO ponderado del banco), como Inicio (`e.dso != null`).
    const v = { vencido: N(c.saldo_vencido), saldo: N(c.saldo_actual), mas90: N(c.aging_mas90), dso: leeNum(c.dso), corte: c.fecha_corte };
    const ya = out.get(k), fa = corte(ya?.corte), fb = corte(v.corte);
    if (!ya || (fb && (!fa || fb >= fa)) || (!fa && !fb)) out.set(k, v);
  }
  return out;
}
// Días entre dos fechas con `fechaIso()` (4.3.29): « 2026-10-03» con espacios o un Date ya cuentan (antes NaN: el camión o el barco desaparecía); ilegible → NaN.
const dias = (a, b) => { const x = fechaIso(a), y = fechaIso(b); return x && y ? Math.round((new Date(`${y}T12:00:00`) - new Date(`${x}T12:00:00`)) / 86400000) : NaN; };
// 4.19.19: nombre corto del vendedor (nombre + primer apellido) sobre `nombrePersona()`: conserva/recupera acentos
// («JOSE LOPEZ GARCIA» → «José López»; antes «Jose Lopez») y no parte partículas («JUAN PEREZ DE LA ROSA» → «Juan Pérez»,
// «JUAN DE LA CRUZ» → «Juan de la Cruz»; antes «Juan La»).
// 4.19.31: lo que el ERP/hoja pega al nombre ya no se cuenta como apellido: puesto o nota tras « - », «(», « | », « / »
// («JUAN PEREZ - GERENTE» → «Juan Pérez»; antes «Juan -»; «JUAN PEREZ GARCIA (VENTAS)» antes «Juan García»), título al
// frente («Lic. Juan Pérez García» → «Juan Pérez»; antes «Lic. Pérez»; «Ing. ANA LÓPEZ» → «Ana López») y Jr./Sr./II/III al
// final. Si al quitarlo no queda nombre se deja como venía.
const NOTA_NOMBRE = /\s*(?:\(.*|\s[-–—|/]\s.*|\s[-–—]+)$/u;
const TITULO_NOMBRE = /^(?:(?:lic|licda|ing|dr|dra|mtro|mtra|arq|c\.\s?p|cp|sr|sra|srta|srita|prof|profa|don|doña)\.?\s+)+/iu;
const SUFIJO_NOMBRE = /(?:\s+(?:jr|sr|ii|iii|iv)\.?)+$/iu;
export function nombreCorto(s) {
  if (!sinRelleno(s)) return '';
  let n = nombrePersona({ nombre: s });
  const limpio = n.replace(NOTA_NOMBRE, '').replace(TITULO_NOMBRE, '').replace(SUFIJO_NOMBRE, '').trim();
  if (limpio !== n && /\p{L}/u.test(limpio)) n = nombrePersona({ nombre: limpio });
  if (!/\p{L}/u.test(n)) return n;
  const t = []; let pend = [];
  for (const w of n.split(' ').filter(Boolean)) { if (CONECTORES.has(norm(w))) pend.push(w); else { t.push([...pend, w].join(' ')); pend = []; } }
  if (pend.length) { if (t.length) t[t.length - 1] += ` ${pend.join(' ')}`; else t.push(pend.join(' ')); }
  return t.length >= 3 ? `${t[0]} ${t[t.length - 2]}` : t.join(' ');
}

// Barra de tiempo (etapa 6, paso 1): momentos a los que se puede regresar la ciudad (Hoy / Ayer / Hace 7 días / Inicio de mes,
// a la misma hora; inicio de mes = día 1 a mediodía). Se quitan los que caen en el mismo día que uno anterior.
const isoLocal = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
// Día local 'AAAA-MM-DD' de «hoy» y su rango [desde, hasta) en ISO para filtrar columnas timestamptz (4.7.32): antes `datos.js`
// usaba toISOString() (UTC) y de 18:00 a 23:59 en Guadalajara la Ciudad pedía la agenda, reuniones y viajes de mañana.
export function diaLocal(h) {
  const t = fechaHoy(h), y = t.getFullYear(), m = t.getMonth(), d = t.getDate();
  return { iso: isoLocal(t), desde: new Date(y, m, d).toISOString(), hasta: new Date(y, m, d + 1).toISOString() };
}
export function momentosTiempo(hoy = new Date()) {
  hoy = fechaHoy(hoy);
  const atras = (n) => { const t = new Date(hoy); t.setDate(t.getDate() - n); return t; };
  const todos = [{ id: 'hoy', texto: 'Hoy', fecha: hoy }, { id: 'ayer', texto: 'Ayer', fecha: atras(1) }, { id: 'semana', texto: 'Hace 7 días', fecha: atras(7) },
    { id: 'mes', texto: 'Inicio de mes', fecha: new Date(hoy.getFullYear(), hoy.getMonth(), 1, 12, 0) }];
  const vistos = new Set();
  return todos.filter((m) => { const k = isoLocal(m.fecha); if (vistos.has(k)) return false; vistos.add(k); return true; }).map((m) => ({ ...m, iso: isoLocal(m.fecha) }));
}
// Los datos crudos de `construirModelo` como estaban en `fecha` (lo que se puede reconstruir): sin facturas, envíos ni
// contenedores que aún no existían; envíos sin entregar y contenedores sin arribo si eso pasó después; ventas mensuales hasta
// el mes de esa fecha (el mes en curso cuenta completo: no hay venta por día de sucursal). Agenda/reuniones sólo existen para
// hoy → vacías. Inventario, cartera, pagos y forecast son foto de hoy: quedan igual y se listan en `_aprox`.
export function datosEnFecha(d, fecha) {
  if (!d || !(fecha instanceof Date) || Number.isNaN(fecha.getTime())) return d;
  const f = isoLocal(fecha), am = fecha.getFullYear() * 12 + fecha.getMonth() + 1;
  const despues = (x) => { const i = fechaIso(x); return !!i && i > f; }; // ilegible = sin fecha (antes «pendiente» > f y se borraba)
  const hastaMes = (rows) => comoLista(rows).filter((r) => r && N(r.anio) * 12 + N(r.mes) <= am); // no-lista (texto, objeto) → vacía, no error
  const envios = comoLista(d.envios).filter((e) => e && !despues(e.fecha_envio_erp || e.fecha_surtida)).map((e) => (despues(e.fecha_entrega_erp || e.fecha_entregada) ? { ...e, fecha_entrega_erp: null, fecha_entregada: null } : e));
  const contenedores = comoLista(d.contenedores).filter((c) => c && !despues(c.fecha_emision)).map((c) => (despues(c.arribo_cedis) ? { ...c, arribo_cedis: null, estatus: /CONCLUIDO/i.test(c.estatus || '') ? 'EN TRANSITO' : c.estatus } : c));
  return { ...d, facturas: comoLista(d.facturas).filter((x) => x && !despues(x.fecha)), envios, contenedores,
    sucursales: hastaMes(d.sucursales), cuentaMes: hastaMes(d.cuentaMes), clientesFinales: hastaMes(d.clientesFinales), vendedoresMayoristas: hastaMes(d.vendedoresMayoristas), vendedoresErp: hastaMes(d.vendedoresErp),
    agendaHoy: [], reunionesHoy: [], viajesHoy: [], _aprox: ['inventario', 'cartera', 'pagos', 'ventas del mes completas', 'agenda'] };
}

// Calendario comercial (etapa 6, como Animal Crossing; paso 1): avisos según la fecha real. Cierre de mes (cuenta regresiva
// los últimos 7 días), Buen Fin (viernes a lunes del fin de semana largo de la Revolución = 3.er lunes de noviembre; aviso
// desde 14 días antes), regreso a clases (15 jul – 31 ago) y Navidad (1–25 dic). `dias` = cuántos faltan (0 = ya es hoy/en curso).
export function eventosCalendario(hoy = new Date()) {
  hoy = fechaHoy(hoy);
  const d0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()), y = d0.getFullYear(), mo = d0.getMonth();
  const entre = (a, b) => Math.round((b - a) / 86400000), out = [];
  const ultimo = new Date(y, mo + 1, 0), faltan = entre(d0, ultimo);
  const per = mo === 11 ? 'año' : 'mes'; // 4.12.28: la última semana de diciembre es el cierre del año (antes «Cierre de mes»)
  if (faltan <= 6) out.push({ id: 'cierre', icono: '⏳', dias: faltan, desde: isoLocal(new Date(y, mo, ultimo.getDate() - 6)), hasta: isoLocal(ultimo), nivel: faltan <= 2 ? 'ambar' : null, texto: faltan === 0 ? `Hoy cierra el ${per}` : faltan === 1 ? `Mañana cierra el ${per}` : `Cierre de ${per} en ${faltan} días` });
  const nov1 = new Date(y, 10, 1), lunes3 = new Date(y, 10, 1 + ((8 - nov1.getDay()) % 7) + 14), bfIni = new Date(y, 10, lunes3.getDate() - 3);
  const aBf = entre(d0, bfIni), finBf = entre(d0, lunes3);
  if (aBf <= 14 && finBf >= 0) out.push({ id: 'buenfin', icono: '🏷️', dias: Math.max(0, aBf), desde: isoLocal(bfIni), hasta: isoLocal(lunes3), nivel: aBf <= 0 ? 'ambar' : null, texto: aBf <= 0 ? (finBf === 0 ? 'Buen Fin · hoy es el último día' : `Buen Fin · hasta el lunes ${lunes3.getDate()}`) : aBf === 1 ? `Buen Fin empieza mañana (${bfIni.getDate()}–${lunes3.getDate()} nov)` : `Buen Fin en ${aBf} días (${bfIni.getDate()}–${lunes3.getDate()} nov)` });
  if ((mo === 6 && d0.getDate() >= 15) || mo === 7) out.push({ id: 'clases', icono: '🎒', dias: 0, nivel: null, texto: 'Temporada de regreso a clases' });
  if (mo === 11 && d0.getDate() <= 25) { const n = 25 - d0.getDate(); out.push({ id: 'navidad', icono: '🎄', dias: n, nivel: null, texto: n === 0 ? '¡Feliz Navidad!' : n === 1 ? 'Temporada navideña · falta 1 día' : `Temporada navideña · faltan ${n} días` }); }
  return out.sort((a, b) => a.dias - b.dias);
}
// Etapa 9 (4.28.45): andenes del CEDIS en la Base pintada. Las facturas de HOY (no envíos de paquetería) ocupan los andenes,
// una por folio, hasta `max`; `resto` cuenta las que no caben. Sin facturas de hoy → andenes vacíos (no se inventa nada).
export function andenesHoy(m, hoy = new Date(), max = 4) {
  max = cuantos(max, 4);
  const hoyIso = fechaIso(m?.hoyIso) || isoLocal(fechaHoy(hoy)), vistos = new Set(), lista = [];
  for (const c of camionesEnRuta(m)) {
    const folio = unirTexto(c.folio); if (c.envio || !folio || vistos.has(folio) || fechaIso(c.fecha) !== hoyIso) continue;
    vistos.add(folio); lista.push({ folio: c.folio, cliente: unirTexto(c.cliente), ciudad: c.ciudad });
  }
  return { andenes: lista.slice(0, max).map((c, i) => ({ ...c, anden: i })), resto: Math.max(0, lista.length - max), total: lista.length };
}
// Ciclo de cada andén a los `t` segundos: llega (15 %), carga con el montacargas (70 %) y sale (15 %); `f` ∈ [0, 1] dentro
// de la fase. Cada andén va desfasado para que no lleguen todos juntos.
export function faseAnden(t, i = 0, periodo = 48) {
  const n = Number(t), p = Number(periodo) > 0 ? Number(periodo) : 48;
  const u = ((((Number.isFinite(n) ? n : 0) / p + (Number(i) || 0) * 0.29) % 1) + 1) % 1;
  if (u < 0.15) return { estado: 'llega', f: u / 0.15 };
  if (u < 0.85) return { estado: 'carga', f: (u - 0.15) / 0.7 };
  return { estado: 'sale', f: (u - 0.85) / 0.15 };
}

// Etapa 9 (4.28.46): entrada de la oficina en la Base pintada. El guardia siempre está (de noche, con lámpara); las visitas
// sólo en horario de oficina (L–V 9–19 h, sábado 9–14 h): 2 a la vez, menos en las orillas del horario. Sin inventar datos.
export function entradaBase(hoy = new Date()) {
  const d = fechaHoy(hoy), h = d.getHours() + d.getMinutes() / 60, dia = d.getDay();
  const cierre = dia === 0 ? 0 : dia === 6 ? 14 : 19, abierta = h >= 9 && h < cierre;
  return { abierta, noche: h < 7 || h >= 20, visitas: !abierta ? 0 : (h < 10 || h >= cierre - 1 ? 1 : 2) };
}
// Recorrido de cada visita a los `t` segundos: camina por la banqueta (40 %), se registra en la caseta (25 %) y entra (35 %).
export function faseVisita(t, i = 0, periodo = 40) {
  const n = Number(t), p = Number(periodo) > 0 ? Number(periodo) : 40;
  const u = ((((Number.isFinite(n) ? n : 0) / p + (Number(i) || 0) * 0.5) % 1) + 1) % 1;
  if (u < 0.4) return { estado: 'camina', f: u / 0.4 };
  if (u < 0.65) return { estado: 'registra', f: (u - 0.4) / 0.25 };
  return { estado: 'entra', f: (u - 0.65) / 0.35 };
}

// Etapa 9 (4.28.47): atraque en Manzanillo pintado. Ciclo de `periodo` s del último barco atracado: navega desde la
// bocana (40 %, frenando), gira hacia el muelle (15 %) y queda atracado (45 %). `ang` interpola por el lado corto.
export function faseAtraque(t, periodo = 60) {
  const n = Number(t), p = Number(periodo) > 0 ? Number(periodo) : 60;
  const u = ((((Number.isFinite(n) ? n : 0) / p) % 1) + 1) % 1;
  if (u < 0.4) return { estado: 'navega', f: u / 0.4 };
  if (u < 0.55) return { estado: 'gira', f: (u - 0.4) / 0.15 };
  return { estado: 'atracado', f: (u - 0.55) / 0.45 };
}
// Etapa 9 (4.28.48): descarga en Manzanillo pintado. Ciclo de cada contenedor de Acteck: la grúa lo baja del barco al
// muelle (20 %), un tractocamión lo lleva a su pila del patio (60 %) y lo deja (20 %). Desfasados para no ir juntos.
export function faseDescarga(t, i = 0, periodo = 30) {
  const n = Number(t), p = Number(periodo) > 0 ? Number(periodo) : 30;
  const u = ((((Number.isFinite(n) ? n : 0) / p + (Number(i) || 0) * 0.5) % 1) + 1) % 1;
  if (u < 0.2) return { estado: 'baja', f: u / 0.2 };
  if (u < 0.8) return { estado: 'lleva', f: (u - 0.2) / 0.6 };
  return { estado: 'deja', f: (u - 0.8) / 0.2 };
}
export function anguloEntre(a, b, f) {
  const d = ((((Number(b) || 0) - (Number(a) || 0)) % 360) + 540) % 360 - 180, k = Math.min(Math.max(Number(f) || 0, 0), 1);
  return (Number(a) || 0) + d * k;
}

// Paso 3 (3.90.67): camiones de facturas que salieron durante la temporada en curso (Buen Fin ya empezado, o la semana del
// cierre de mes) → Map folio → { id, texto } para pintarlos de promoción. Sólo facturas reales de `m.camiones`, sin inventar volumen.
export function camionesTemporada(m, hoy = new Date()) {
  hoy = fechaHoy(hoy);
  const out = new Map(); const evs = eventosCalendario(hoy).filter((e) => e.desde && (e.id === 'cierre' || e.dias === 0));
  for (const c of comoLista(m?.camiones)) {
    // 4.7.65: sin folio legible se salta (antes la clave null pintaba de promoción a TODOS los camiones sin folio).
    if (c?.envio || !unirTexto(c?.folio)) continue; const f = fechaIso(c?.fecha); if (!f) continue;
    const e = evs.find((x) => f >= x.desde && f <= x.hasta); if (e) out.set(c.folio, { id: e.id, texto: e.id === 'buenfin' ? 'Buen Fin' : f.slice(5, 7) === '12' ? 'Cierre de año' : 'Cierre de mes' });
  }
  return out;
}

/**
 * @param d  { perfiles, inventario, contenedores, sucursales, vendedoresMayoristas, vendedoresErp, cuentas, facturas, agendaHoy, reunionesHoy, cuentaMes }
 * @returns  modelo para la escena
 */
// Rebote al tocar (3.90.73, Etapa 7): escala (y, xz) a los `t` segundos; aplasta, estira y se asienta en `dur`. `fin` = ya terminó.
export function rebote(t, dur = .5) {
  if (!(dur > 0) || !Number.isFinite(dur)) dur = .5;
  // 4.7.60: t NaN (un dt inválido) termina el rebote; antes fin quedaba false para siempre y el rebote nunca se soltaba.
  if (!(t >= 0) || t >= dur) return { y: 1, xz: 1, fin: !(t < dur) };
  const p = t / dur; const y = 1 - .16 * Math.sin(p * Math.PI * 3) * (1 - p);
  return { y, xz: 1 - (y - 1) * .5, fin: false };
}

// Paseantes de una manzana (3.90.78): 1 por cada 3 tiendas, máx. 4; en la versión ligera (táctil, `pointer: coarse`) máx. 1.
export const paseantesDistrito = (n, ligera = false) => (n >= 3 ? Math.min(ligera ? 1 : 4, Math.ceil(n / 3)) : 0);

// Gesto de dos dedos (3.90.77, Etapa 8): de la pareja inicial `a` a la actual `b` ([{x,y},{x,y}] en px) → `escala` para el
// zoom (separar los dedos = acercar, < 1) y `giro` en radianes (-π..π) para girar la cámara.
export function gestoDosDedos(a, b) {
  // pareja incompleta o con coordenadas que no son número (4.3.14): sin cambio, para que el zoom/giro no quede NaN (pantalla negra)
  const ok = (p) => Array.isArray(p) && p.length >= 2 && [p[0], p[1]].every((q) => q && Number.isFinite(q.x) && Number.isFinite(q.y));
  if (!ok(a) || !ok(b)) return { escala: 1, giro: 0 };
  const dist = (p) => Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y);
  // 4.12.58: dedos encimados (< 1 px, al empezar o al juntarlos) no tienen distancia ni ángulo: sin cambio. Antes el `|| 1`
  // daba escala 0.1 o 100 y la cámara brincaba al zoom mínimo/máximo, y el giro salía de un ángulo al azar.
  if (!(dist(a) >= 1) || !(dist(b) >= 1)) return { escala: 1, giro: 0 };
  const ang = (p) => Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
  let giro = ang(b) - ang(a); while (giro > Math.PI) giro -= 2 * Math.PI; while (giro < -Math.PI) giro += 2 * Math.PI;
  return { escala: dist(a) / dist(b), giro };
}

// Sonido ambiente (3.90.76, Etapa 7): qué capas suenan y a qué volumen según día/noche y lluvia. `ruido` = rumor de la ciudad
// (ruido café filtrado), `lluvia` = ruido más brillante, `pajaros` de día y `grillos` de noche (cada cuántos segundos, aprox.).
// 4.15.14: día/lluvia se leen como sí/no tolerante (`siNo()`): «false», «0», «no» o 0 ya no cuentan como verdadero (antes
// `lluvia: 'false'` sonaba a lluvia y callaba a los pájaros) y `is_day` de Open-Meteo (0/1) sirve directo; ilegible → omisión.
export function siNo(v, omision = false) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v !== 0 : omision;
  if (typeof v !== 'string') return omision;
  const t = v.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (['1', 'true', 'si', 'yes', 'dia', 'day', 'verdadero'].includes(t)) return true;
  if (['0', 'false', 'no', 'noche', 'night', 'falso'].includes(t)) return false;
  return omision;
}
export function capasSonido(op) {
  const esDia = siNo(op?.esDia, true), lluvia = siNo(op?.lluvia, false);
  return {
    ruido: esDia ? .05 : .025,
    lluvia: lluvia ? .06 : 0,
    pajaros: esDia && !lluvia ? 4 : 0,
    grillos: !esDia && !lluvia ? 1.2 : 0,
  };
}

// Recorrido de bienvenida (3.90.75, Etapa 7): 3 pasos la primera vez; el botón «?» lo repite. Se guarda como visto con
// RECORRIDO_CLAVE = '1' en localStorage (si no hay almacenamiento, se muestra una vez por sesión).
export const RECORRIDO_CLAVE = 'acteck-ciudad-recorrido';
export const RECORRIDO = [
  { icono: '🖐️', titulo: 'Así te mueves', texto: 'Arrastra para moverte, usa la rueda (o pellizca) para acercarte y clic derecho o Shift + arrastrar para girar. Las flechas también sirven.' },
  { icono: '👆', titulo: 'Así se toca un edificio', texto: 'Toca un edificio, una tienda o una persona: rebota y se abre su tarjeta con sus números y el botón para ir a su pestaña.' },
  { icono: '✈️', titulo: 'Así se viaja', texto: 'Aléjate hasta el mapa de México y toca una ciudad para volar a ella. El buscador y el botón de arriba te regresan a la base.' },
];
export const recorridoVisto = (v) => v === '1';

// Saludo al pasar el cursor (3.90.74): dos saltitos en `dur` segundos; regresa la altura extra (0 fuera de rango).
export function saltito(t, dur = .7, alto = .45) {
  if (!(dur > 0) || !Number.isFinite(dur)) dur = .7;
  if (!Number.isFinite(alto)) alto = .45;
  if (!(t >= 0) || t >= dur) return 0;
  return alto * Math.abs(Math.sin(t / dur * Math.PI * 2));
}

// Forma de árbol (3.90.71, kit low-poly): estable por posición (misma ciudad = mismos árboles en cada recarga).
// ~45 % pino, 30 % redondo, 15 % palma, 10 % arbusto; `tono` 0/1 para alternar el verde.
export function formaArbol(x = 0, z = 0) {
  x = Number(x); z = Number(z); if (!Number.isFinite(x)) x = 0; if (!Number.isFinite(z)) z = 0; // sin tono NaN (color indefinido)
  const r = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
  const forma = r < .45 ? 'pino' : r < .75 ? 'redondo' : r < .9 ? 'palma' : 'arbusto';
  return { forma, tono: Math.floor(r * 100) % 2 };
}

// Ventanas de la oficina (3.90.70, kit low-poly): cuántas se prenden según quién está (todos menos los de viaje), repartidas
// parejo entre las `total` ventanas. Sin personas: el patrón de siempre (2 de cada 3).
export function ventanasOficina(personas = [], total = 12) {
  // 4.15.2: tope de 200 ventanas (un total enorme, p. ej. 1e9, ya no arma un arreglo gigante y congela la pestaña) y el estado
  // «viaje» se lee sin importar mayúsculas/espacios/acentos (« Viaje » apagaba igual que 'viaje'; antes contaba como presente).
  total = Number.isFinite(Number(total)) && Number(total) >= 0 ? Math.min(200, Math.round(Number(total))) : 12;
  personas = (Array.isArray(personas) ? personas : []).filter(Boolean);
  if (!personas.length) return Array.from({ length: total }, (_, k) => k % 3 !== 0);
  const n = Math.round(total * personas.filter((p) => !esClase(p.presencia?.estado, 'viaje')).length / personas.length);
  return Array.from({ length: total }, (_, k) => Math.floor((k + 1) * n / total) > Math.floor(k * n / total));
}

// Datos limpios (4.3.4): cada lista de `d` sin renglones nulos y sin listas que no sean arreglo (una vista que trae un null
// o un campo que no es lista ya no tumba toda la Ciudad). Los demás campos pasan igual.
export function sinNulos(d) {
  const o = {};
  for (const [k, v] of Object.entries(d && typeof d === 'object' ? d : {})) o[k] = Array.isArray(v) ? v.filter((x) => x != null) : v;
  return o;
}

// 4.7.79: listas de datos que construirModelo recorre; si una llega como objeto/texto/número (no lista) se toma vacía
// (antes `.map`/`.filter`/`for…of` lanzaban error y tumbaban toda la Ciudad). reglasPagos (objeto) y marcasSku (Map) no van aquí.
export const LISTAS_DATOS = ['cuentas', 'perfiles', 'agendaHoy', 'reunionesHoy', 'viajesHoy', 'inventario', 'inventarioSku', 'demandaSku', 'facturas', 'contenedores', 'sucursales', 'cuentaMes', 'clientesFinales', 'vendedoresMayoristas', 'vendedoresErp', 'cartera', 'pagos', 'forecast', 'avisosForecast', 'alertasOc', 'envios'];
export function listasDatos(d) {
  const o = sinNulos(d);
  for (const k of LISTAS_DATOS) if (o[k] != null && !Array.isArray(o[k])) o[k] = [];
  return o;
}
// 4.19.124: cuenta del camión a partir de la clave de la factura o del envío: primero su clave ERP (`erp_cliente`), luego la cuenta misma
// sin espacios ni mayúsculas (« PCEL » → «pcel», como `sedeDeCuenta`). Sin coincidencia → null (el que llama decide qué mostrar).
export function cuentaDeClave(clave, cuentas, porErp) {
  const k = unirTexto(clave); if (!k) return null;
  const pe = porErp instanceof Map ? porErp.get(k) : null; if (pe) return pe;
  if (!(cuentas instanceof Map)) return null;
  if (cuentas.has(k)) return k;
  const b = k.toLowerCase(); for (const c of cuentas.keys()) if (String(c).toLowerCase() === b) return c;
  return null;
}
// 4.19.143: destino del coche del vendedor con las mismas reglas que el camión (4.19.124): la clave ERP del cliente se busca con
// `cuentaDeClave` (su clave ERP, o la cuenta sin mayúsculas/espacios) y, si no, por nombre; la sede sale de `sedeDeCuenta`. Antes sólo
// probaba la clave ERP y leía `SEDE_POR_CUENTA[key]` tal cual: un cliente con clave «PCEL» iba «a PCEL» rumbo a CDMX en vez de Pcel a Monterrey.
export function destinoVendedor(c, cuentas, porErp) {
  const o = c && typeof c === 'object' ? c : {}; const cs = cuentas instanceof Map ? cuentas : new Map();
  const ck = sinRelleno(o.cliente_key);
  const key = cuentaDeClave(ck, cs, porErp) || (norm(o.nombre) ? [...cs.entries()].find(([, x]) => norm(x?.nombre) === norm(o.nombre))?.[0] : null) || null;
  const f = numero(o.fact);
  return { cliente: sinRelleno(cs.get(key)?.nombre) || sinRelleno(o.nombre) || ck || null, ciudad: key ? sedeDeCuenta(key, 'CIUDAD DE MEXICO') : 'CIUDAD DE MEXICO', fact: Number.isFinite(f) ? f : 0 };
}
// 4.19.132: tareas de hoy de una persona con la misma regla que «Su día» de Equipo (`cumplimientoAgenda`): abierta/arrastrada de hoy =
// `cuando` hoy o, sin `cuando`, límite hoy (antes una tarea planeada para mañana con límite hoy contaba); hechas = cerradas hoy
// (`completado_en` del día local, aunque estuvieran planeadas otro día; antes sólo las planeadas hoy, sin importar cuándo se cerraron).
// 4.19.147: tienda que lleva la bandera de cartera de una cuenta: su primera tienda en la sede (Matriz / sucursal de la sede, como
// antes); si la cuenta no tiene tienda en su sede (cadena con sucursales en otras ciudades), la sucursal de más venta del mes (luego
// del mes anterior), nunca un reparto «Clientes en …». Antes no se pegaba a ninguna: Inicio y el banco tenían la cartera vencida y
// ninguna tarjeta de tienda la mostraba (salían verdes). `porCiudad`: Map(ciudad → { tiendas }). Sin tienda → null.
// 4.19.149: vendedor de mayorista «vendiendo este mes» (tarjeta del vendedor frente a la manzana) = vendió este mes o el anterior.
// Sólo se consulta el año en curso, así que en enero «el anterior» (diciembre) nunca llegaba y nadie salía activo, ni el que ya vendió en enero.
// 4.19.150: en enero también cuenta quien vendió en diciembre del año pasado (`datos.js` ya pide ese mes): `vendioDicAnterior`.
export function vendedorMayoristaActivo(ultimoMes, mes, vendioDicAnterior = false) {
  const u = Number(ultimoMes), m = Number(mes);
  if (!Number.isFinite(m)) return false;
  if (m === 1 && vendioDicAnterior === true) return true;
  if (!Number.isFinite(u) || u <= 0) return false;
  return u >= m - 1;
}

export function tiendaDeCartera(porCiudad, cuenta, sede) {
  const k = unirTexto(cuenta).toLowerCase(); if (!k || !(porCiudad instanceof Map)) return null;
  const es = (x) => x && typeof x === 'object' && unirTexto(x.cuenta).toLowerCase() === k;
  const enSede = comoLista(porCiudad.get(sede)?.tiendas).find(es); if (enSede) return enSede;
  let mejor = null;
  for (const d of porCiudad.values()) for (const t of comoLista(d?.tiendas)) {
    if (!es(t) || t.reparto) continue;
    if (!mejor || numero(t.importe) > numero(mejor.importe) || (numero(t.importe) === numero(mejor.importe) && numero(t.previo) > numero(mejor.previo))) mejor = t;
  }
  return mejor;
}
export function tareasDeHoy(items, userId, hoyIso) {
  const dia = (v) => { if (v == null || v === '') return null; const s = String(v); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; const t = new Date(s); return Number.isNaN(t.getTime()) ? null : isoLocal(t); };
  const mios = (Array.isArray(items) ? items : []).filter((it) => it && userId != null && (it.propietario === userId || (Array.isArray(it.responsables) && it.responsables.includes(userId))));
  // sin `cuando` ni límite = de hoy: la consulta (`datos.js`) ya sólo trae lo de hoy, así que una tarea sin fechas no puede ser de otro día.
  const esHoy = (it) => (!it.cuando && !it.fecha_limite ? true : it.cuando ? dia(it.cuando) === hoyIso : dia(String(it.fecha_limite || '').slice(0, 10)) === hoyIso);
  return { abiertas: mios.filter((it) => esClase(it.estado, 'abierta', 'arrastrada') && esHoy(it)),
    hechas: mios.filter((it) => esClase(it.estado, 'hecha') && dia(it.completado_en) === hoyIso) };
}
// 4.19.142: «Pendientes» y «Hechas» de la tarjeta de la oficina: cada tarea de hoy UNA vez aunque la compartan dueño y
// responsables (antes se sumaban las de cada persona y una tarea de 3 responsables contaba 3). Mismas reglas que `tareasDeHoy`.
export function tareasOficina(items, userIds, hoyIso) {
  const ab = new Set(), he = new Set();
  for (const id of Array.isArray(userIds) ? userIds : []) { const r = tareasDeHoy(items, id, hoyIso); r.abiertas.forEach((x) => ab.add(x)); r.hechas.forEach((x) => he.add(x)); }
  return { pendientes: ab.size, hechas: he.size };
}
export function construirModelo(d, hoy = new Date()) {
  d = listasDatos(d);
  hoy = fechaHoy(hoy);
  const hoyIso = isoLocal(hoy); // 4.7.32: día local (antes UTC: de 18:00 a 23:59 en Guadalajara «hoy» ya era mañana)
  const anio = hoy.getFullYear(), mes = hoy.getMonth() + 1;
  const mesPrev = mes === 1 ? 12 : mes - 1, anioPrev = mes === 1 ? anio - 1 : anio;
  const cuentas = new Map((d.cuentas || []).map((c) => [unirTexto(c.cuenta), c])); // 4.12.4: NaN, objeto o lista no son cuenta (antes «NaN» / «[object Object]») // 4.7.50: « pcel » = «pcel»
  // 4.12.43: nombre de la cuenta sin espacios ni mayúsculas (sell out «PCEL» con catálogo «pcel» ya no sale con la clave cruda)
  const cuentasMin = new Map(); for (const [k, c] of cuentas) { const km = k.toLowerCase(); if (km && !cuentasMin.has(km)) cuentasMin.set(km, c); }
  const cuentaDe = (k) => { const t = unirTexto(k); return cuentas.get(t) || cuentasMin.get(t.toLowerCase()); };

  // ── Oficina: equipo del dashboard + genéricos ──
  const items = d.agendaHoy || [];
  const personas = (d.perfiles || []).filter((p) => p.activo && !esClase(p.tipo, 'externo') && !/prueba/i.test(p.nombre || '')).map((p) => {
    const { abiertas, hechas } = tareasDeHoy(items, p.user_id, hoyIso); // 4.19.132: como «Su día» de Equipo
    const enCurso = abiertas.find((it) => it.inicio_real);
    const quien = unirTexto(p.nombre, p.puesto); // 4.7.38: sin «null» en la búsqueda del rol
    return { id: p.user_id, nombre: nombrePersona(p), puesto: unirTexto(p.puesto) || unirTexto(p.rol), rol: /millan|finanz/i.test(quien) ? 'finanzas' : /karolina|comercial/i.test(quien) ? 'comercial' : 'direccion',
      pendientes: abiertas.length, hechas: hechas.length, actividad: (enCurso ? tituloTarea(enCurso.titulo) : abiertas.map((it) => tituloTarea(it.titulo)).find(Boolean)) || null, // 4.19.13: sin títulos de relleno
      avatar: p.avatar_url || null };
  });
  const reuniones = (d.reunionesHoy || []).filter((r) => !esClase(r.tipo, 'viaje'));
  // 4.7.66: el conteo y la reunión en curso salen de la agenda limpia (antes una reunión con fecha ilegible o repetida sumaba
  // en «Reuniones hoy» sin aparecer en la sala, y la reunión en curso llevaba el título crudo, «null» incluido).
  const agenda = reunionesDelDia(reuniones, hoy), reunionEnCurso = agenda.find((r) => r.estado === 'en curso') || null; // 4.3.32: fecha nula no está en curso
  presenciaPersonas(personas, d.reunionesHoy, d.viajesHoy, hoy); // 3.90.40: en reunión / de viaje / disponible (como Gather)
  const oficina = { personas, genericos: 3, ...tareasOficina(items, personas.map((p) => p.id), hoyIso), reuniones: agenda.length, reunionEnCurso: reunionEnCurso ? { titulo: reunionEnCurso.titulo, cliente_key: reunionEnCurso.cliente_key } : null, agenda };

  // ── CEDIS ──
  const inv = (d.inventario || [])[0] || {};
  const hoyLocal = `${anio}-${String(mes).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`; // salidas de HOY en Guadalajara (hoyIso es UTC: de noche ya es mañana)
  const cedis = { valor: N(inv.inv_actual), piezas: N(inv.inv_actual_piezas), dias: diasCedis(inv.dias_inv), skus: N(inv.skus_con_stock), agotados: agotadosCedis(inv.skus_agotados), racks: Math.max(3, Math.min(10, Math.round(N(inv.dias_inv) / 18))), actualizado: inv.actualizado || null, racksMarca: racksPorMarca(d.inventarioSku, d.marcasSku, 8, d.demandaSku ? demanda3Meses(d.demandaSku, hoy) : null), salidasHoy: comoLista(d.facturas).filter((f) => fechaIso(f?.fecha) === hoyLocal).length }; // (4.7.20) fecha con espacios o Date cuenta

  // ── Puerto: contenedores en camino o llegando ──
  const barcos = []; const tarimas = [];
  for (const c of d.contenedores || []) {
    if (contenedorCerrado(c.estatus)) continue;
    // 4.19.22: fecha centinela del ERP/hoja («9999-12-31», «1900-01-01»: más de 20 años de hoy) = sin fecha; antes el barco decía
    // «llega » (vacío) en verde y la barra de progreso salía en 2 %.
    const fReal = (x) => { const f = fechaIso(x); return f && Math.abs(Number(f.slice(0, 4)) - Number(hoyIso.slice(0, 4))) <= 20 ? f : null; };
    const arribo = fReal(c.arribo_cedis); const eta = fReal(c.eta_puerto); // fecha mala = sin fecha (antes progreso/llegada NaN)
    if (arribo && dias(hoyIso, arribo) < -3) continue; // llegó hace días: ya no se dibuja
    const inicio = fReal(c.etd) || fReal(c.fin_produccion) || fReal(c.fecha_emision);
    const fin = arribo || eta || null;
    let p = 0.5;
    if (inicio && fin) { const tot = Math.max(1, dias(inicio, fin)); p = Math.max(0.02, Math.min(0.98, dias(inicio, hoyIso) / tot)); }
    const llegaEnDias = fin ? dias(hoyIso, fin) : null;
    const alPuerto = eta ? dias(hoyIso, eta) : arribo ? null : llegaEnDias; // 4.12.160: días a la ETA del puerto (rumboBarcos)
    const reg = { alPuerto, id: unirTexto(c.contenedor) || null /* 4.12.8: « MSKU1 » = «MSKU1»; NaN/objeto ya no da «Contenedor NaN» */, supplier: c.supplier, naviera: c.naviera || '', piezas: N(c.piezas), pos: N(c.pos), fob: N(c.fob_usd), eta: eta, arribo, llegaEnDias, progreso: p, estatus: c.estatus || '' };
    if (arribo && dias(hoyIso, arribo) <= 0) tarimas.push(reg); else barcos.push(reg);
  }
  barcos.sort((a, b) => b.progreso - a.progreso);
  // 4.19.134: las tarimas (llegaron en los últimos 3 días) se recortan a 8 para dibujar; antes en el orden de la consulta, y con
  // más de 8 el contenedor que llegó HOY podía quedar fuera del patio, de «Hoy en Acteck» y de la bitácora. Ahora la más reciente primero.
  tarimas.sort((a, b) => (a.arribo < b.arribo ? 1 : a.arribo > b.arribo ? -1 : 0) || String(a.id ?? '').localeCompare(String(b.id ?? '')));
  // 4.19.157: los 12 que se dibujan son los que llegan antes (`barcosProximos`), luego en orden de avance para la escena. Antes se
  // recortaban por avance: un contenedor sin ETD (avance 0.5) que llega en 2 días quedaba fuera del mar, de su tarjeta y de «Hoy en Acteck».
  const dibujar = barcosProximos(barcos, 12).sort((a, b) => b.progreso - a.progreso);
  const puerto = { barcos: dibujar, tarimas: tarimas.slice(0, 8), conteo: conteoPuerto(barcos, tarimas), totalPiezas: barcos.reduce((s, b) => s + b.piezas, 0), totalFob: barcos.reduce((s, b) => s + b.fob, 0) };

  // ── Distritos (ciudades) con tiendas por cuenta ──
  const porCiudad = new Map();
  const tienda = (ciudad, t) => { if (!porCiudad.has(ciudad)) porCiudad.set(ciudad, { ciudad, pos: posDe(CIUDADES[ciudad]), estado: CIUDADES[ciudad].estado, tiendas: [], vendedores: [] }); porCiudad.get(ciudad).tiendas.push(t); };
  const sucAgr = new Map(); // cuenta|sucursal → { actual, previo, estado }
  // 4.7.47: la sucursal se junta por cuenta sin espacios y `norm()` del nombre (« hermosillo » = «HERMOSILLO»; antes salían dos tiendas encimadas con la venta partida).
  for (const r of d.sucursales || []) {
    const cu = typeof r.cuenta === 'string' ? r.cuenta.trim() : r.cuenta; const su = typeof r.sucursal === 'string' ? r.sucursal.trim().replace(/\s+/g, ' ') : r.sucursal;
    const k = `${cu}|${norm(su).replace(/\s+/g, ' ')}`; const o = sucAgr.get(k) || { cuenta: cu, sucursal: su, actual: 0, previo: 0, estado: r.estado || null, vendMes: 0, vendPrev: 0 };
    // 4.19.123: vendedores del mes (o del anterior si este mes aún no vende), como la columna del Sell Out; antes era el máximo de
    // todos los meses consultados (desde enero del año pasado): una sucursal con 9 vendedores hace un año decía 9 aunque hoy tenga 2.
    if (N(r.anio) === anio && N(r.mes) === mes) { o.actual += N(r.importe); o.vendMes = Math.max(o.vendMes, N(r.vendedores)); }
    if (N(r.anio) === anioPrev && N(r.mes) === mesPrev) { o.previo += N(r.importe); o.vendPrev = Math.max(o.vendPrev, N(r.vendedores)); }
    sucAgr.set(k, o);
  }
  const cuentasConSucursal = new Set();
  const virtuales = [];
  for (const s of sucAgr.values()) {
    if (s.actual + s.previo <= 0) continue;
    const c = ciudadDeSucursal(s.sucursal);
    const sede = sedeDeCuenta(s.cuenta);
    const nombreCuenta = sinRelleno(cuentaDe(s.cuenta)?.nombre) || s.cuenta; // 4.12.11: nombre en objeto ya no sale «[object Object]»
    // Luz encendida = vendió este mes; los primeros 10 días del mes también cuenta el mes anterior (si no, la ciudad amanece apagada el día 1).
    const activa = s.actual > 0 || (hoy.getDate() <= 10 && s.previo > 0);
    const t = { cuenta: s.cuenta, nombreCuenta, sucursal: s.sucursal, importe: s.actual, previo: s.previo, vendio: activa, vendioMes: s.actual > 0, virtual: !!c?.virtual, ...vendedoresTienda(s) };
    cuentasConSucursal.add(unirTexto(s.cuenta).toLowerCase()); // 4.12.43: «PCEL» con sucursales = «pcel» del catálogo (sin Matriz duplicada)
    if (c?.virtual) { virtuales.push(t); tienda(sede, { ...t, sucursal: unirTexto(s.sucursal) ? `${unirTexto(s.sucursal)} (en línea)` : 'En línea' }); continue; }
    tienda(c?.ciudad || sede, t);
  }
  // cuentas sin sucursal: una tienda en su sede
  // 4.7.50: la cuenta y sus ventas mensuales se empatan sin espacios (« pcel » = «pcel»; antes la Matriz salía apagada con venta 0, o doble si ya tenía sucursales) y la cuenta vacía se salta.
  for (const c0 of d.cuentas || []) {
    const cc = unirTexto(c0.cuenta); if (!cc) continue; const c = { ...c0, cuenta: cc };
    if (cuentasConSucursal.has(c.cuenta.toLowerCase()) || !c.tiene_sellout && !c.propio) continue;
    const m = (d.cuentaMes || []).filter((r) => unirTexto(r.cuenta).toLowerCase() === c.cuenta.toLowerCase()); // 4.12.43
    const act = m.filter((r) => N(r.anio) === anio && N(r.mes) === mes).reduce((s, r) => s + N(r.importe), 0);
    const prev = m.filter((r) => N(r.anio) === anioPrev && N(r.mes) === mesPrev).reduce((s, r) => s + N(r.importe), 0);
    tienda(sedeDeCuenta(c.cuenta), { cuenta: c.cuenta, nombreCuenta: sinRelleno(c.nombre) || c.cuenta, sucursal: 'Matriz', importe: act, previo: prev, vendio: act > 0 || (hoy.getDate() <= 10 && prev > 0), vendioMes: act > 0, virtual: false, vendedores: 0 });
    const sede = sedeDeCuenta(c.cuenta); // 3.90.56: y una tienda por estado donde vende a clientes finales
    for (const r of repartoPorEstado(c.cuenta, d.clientesFinales, { anio, mes, anioPrev, mesPrev, sede })) tienda(r.ciudad, { cuenta: c.cuenta, nombreCuenta: sinRelleno(c.nombre) || c.cuenta, sucursal: `Clientes en ${r.ciudad.toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase())}`, importe: r.importe, previo: r.previo, vendio: r.importe > 0 || (hoy.getDate() <= 10 && r.previo > 0), vendioMes: r.importe > 0, virtual: false, reparto: true, vendedores: 0 });
  }
  // vendedores de los mayoristas → en la ciudad de su sucursal (o la sede de la cuenta)
  const vm = new Map();
  // 4.7.48: el vendedor del mayorista se junta por cuenta sin espacios y `norm()` del nombre (« JUAN  PEREZ » = «Juan Perez»; antes salían dos vendedores con la venta partida) y sin nombre se salta.
  for (const r of d.vendedoresMayoristas || []) { const dicAnt = mes === 1 && N(r.anio) === anio - 1 && N(r.mes) === 12 && N(r.importe) > 0; if (N(r.anio) !== anio && !dicAnt) continue; const cu = typeof r.cuenta === 'string' ? r.cuenta.trim() : r.cuenta; const kv = norm(r.vendedor).replace(/\s+/g, ' '); if (!kv) continue; const k = `${cu}|${kv}`; const o = vm.get(k) || { cuenta: cu, nombre: unirTexto(r.vendedor).replace(/\s+/g, ' '), importe: 0, sucursal: r.sucursal || null, ultimoMes: 0, dicAnterior: false }; if (dicAnt) { o.dicAnterior = true; if (!o.ultimoMes) o.sucursal = o.sucursal || r.sucursal || null; vm.set(k, o); continue; } o.importe += N(r.importe); if (N(r.mes) >= o.ultimoMes && N(r.importe) > 0) { o.ultimoMes = N(r.mes); o.sucursal = r.sucursal || o.sucursal; } vm.set(k, o); }
  for (const v of vm.values()) {
    if (!nombreVendedor(v.nombre)) continue;
    const c = v.sucursal ? ciudadDeSucursal(v.sucursal) : null;
    const ciudad = (c && c.ciudad) || sedeDeCuenta(v.cuenta);
    if (!porCiudad.has(ciudad)) tienda(ciudad, { cuenta: v.cuenta, nombreCuenta: sinRelleno(cuentaDe(v.cuenta)?.nombre) || v.cuenta, sucursal: 'Matriz', importe: 0, previo: 0, vendio: false, virtual: false, vendedores: 0 });
    porCiudad.get(ciudad).vendedores.push({ nombre: nombreCorto(v.nombre), nombreCompleto: v.nombre, cuenta: v.cuenta, nombreCuenta: sinRelleno(cuentaDe(v.cuenta)?.nombre) || v.cuenta, importe: v.importe, activo: vendedorMayoristaActivo(v.ultimoMes, mes, v.dicAnterior) });
  }
  // Cartera (propios): saldo vencido → bandera roja en su Matriz / primera tienda de la sede.
  const carteraPor = carteraPorCuenta(d.cartera, hoy); // 4.7.49: « digitalife » = «digitalife»; 4.7.52: con dos cortes gana el más reciente
  for (const [cuenta, c] of carteraPor) {
    const t = tiendaDeCartera(porCiudad, cuenta, sedeDeCuenta(cuenta)); if (t) t.cartera = c; // 4.19.147
  }
  // Clientes finales por estado → ciudad representativa (casitas junto a la manzana).
  const cfPor = clientesFinalesPorCiudad(d.clientesFinales, { anio, mes, anioPrev, mesPrev }); // 4.19.140: un cliente que compró los 2 meses cuenta una vez
  for (const [ciudad, o] of cfPor) { if (!porCiudad.has(ciudad)) porCiudad.set(ciudad, { ciudad, pos: posDe(CIUDADES[ciudad]), estado: CIUDADES[ciudad].estado, tiendas: [], vendedores: [] }); porCiudad.get(ciudad).clientesFinales = o; }
  const distritos = [...porCiudad.values()].map((dist) => {
    dist.tiendas.sort((a, b) => b.importe - a.importe);
    // 4.19.137: se dibujan los 6 vendedores de más venta, pero la tarjeta de la ciudad cuenta todos (`nVendedores`); antes con 9 decía 6.
    dist.vendedores.sort((a, b) => b.importe - a.importe); dist.nVendedores = dist.vendedores.length; dist.vendedores = dist.vendedores.slice(0, 6);
    dist.vendio = dist.tiendas.some((t) => t.vendio);
    dist.importe = dist.tiendas.reduce((s, t) => s + t.importe, 0);
    dist.cuentas = [...new Set(dist.tiendas.map((t) => t.cuenta))];
    dist.casas = dist.clientesFinales ? Math.min(6, Math.max(1, Math.ceil(dist.clientesFinales.n / 60))) : 0;
    return dist;
  }).sort((a, b) => b.importe - a.importe);

  // ── Camiones: facturas recientes del CEDIS a la sede del cliente ──
  // 4.7.51: la clave ERP se limpia (« 1234 » = «1234») en facturas, envíos y destinos de vendedores; la cuenta sale con la clave limpia del mapa.
  // 4.12.4: NaN, objeto o lista → sin clave (antes cliente «NaN» / «[object Object]» en el camión y la bitácora). 4.19.18: clave de relleno del
  // ERP/Sheets («N/A», «-», «0», «S/N», «Sin cliente») tampoco cuenta (antes camión «Cliente N/A» y «va a N/A»; un envío sin clave cae a Digitalife como antes).
  const claveErp = (x) => sinRelleno(x);
  const cuentaPorErp = new Map([...cuentas.entries()].filter(([k, c]) => k && claveErp(c?.erp_cliente)).map(([k, c]) => [claveErp(c.erp_cliente), k]));
  // 4.19.135: se dibujan 14 camiones de factura (los de más monto) + los envíos, pero los conteos (KPI «Camiones», tira «Cadena»,
  // cintas por ciudad y patio del CEDIS) usan `camionesTodos`: antes con 30 facturas en 10 días decían «14 en ruta».
  const camionesFact = (d.facturas || []).filter((f) => dias(f.fecha, hoyIso) <= 10).map((f) => {
    const ck = claveErp(f.cliente_key), kc = cuentaDeClave(ck, cuentas, cuentaPorErp), cuenta = kc ? cuentas.get(kc) : null; // 4.19.124
    const key = kc || ck;
    const ciudad = sedeDeCuenta(key, 'CIUDAD DE MEXICO');
    const edad = dias(f.fecha, hoyIso);
    return { folio: f.folio, cliente: sinRelleno(cuenta?.nombre) || ck || null, // 4.19.16: nombre «N/A» / «Sin nombre» → clave
      ciudad, monto: N(f.monto), piezas: N(f.piezas), fecha: f.fecha, progreso: Math.min(0.95, 0.1 + Math.max(0, edad) * 0.12) };
  }).sort((a, b) => b.monto - a.monto);
  const camiones = camionesFact.slice(0, 14), camionesTodos = [...camionesFact], enviosRuta = [];
  for (const e of d.envios || []) {
    // 4.7.64: la salida es la primera fecha legible (envío ERP ilegible cae a la surtida) y una entrega en blanco (« ») no cuenta como entregado.
    const salida = fechaIso(e.fecha_envio_erp) || fechaIso(e.fecha_surtida); const entrega = [e.fecha_entrega_erp, e.fecha_entregada].some((x) => x instanceof Date || (x != null && String(x).trim() !== ''));
    if (!salida || entrega) continue;
    // 4.19.124: la clave del envío se busca como la de la factura (`cuentaDeClave`: « PCEL » = pcel, o su clave ERP); antes «PCEL» no
    // encontraba nombre ni sede y el camión decía «Cliente PCEL» rumbo a CDMX en vez de Pcel rumbo a Monterrey.
    const ce = claveErp(e.oc_clientes?.cliente_key), key = cuentaDeClave(ce, cuentas, cuentaPorErp) || ce || 'digitalife';
    const edad = dias(salida, hoyIso); if (!Number.isFinite(edad) || edad > 20) continue; // salida ilegible: sin camión (antes progreso NaN)
    // 4.19.9: guía, OC y paquetería de relleno del ERP/Sheets («N/A», «-», «0», «S/N», «Sin guía», «Por asignar») no cuentan
    // (antes «Salió guía N/A … · N/A» en la bitácora y «Paquetería N/A» en la tarjeta del camión).
    const guia = sinRelleno(e.guia_rastreo), oc = sinRelleno(e.oc_clientes?.numero_oc);
    const env = { folio: guia ? `guía ${guia}` : oc ? `envío OC ${oc}` : 'envío OC', cliente: sinRelleno(cuentas.get(key)?.nombre) || key, ciudad: sedeDeCuenta(key, 'CIUDAD DE MEXICO'), monto: 0, piezas: 0, fecha: salida, progreso: Math.min(0.9, 0.15 + Math.max(0, edad) * 0.15), envio: true, paqueteria: sinRelleno(e.paqueteria) || null };
    enviosRuta.push(env); camionesTodos.push(env);
  }
  camiones.push(...enviosDibujados(enviosRuta)); // 4.19.159

  // ── Vendedores del ERP (equipo comercial): de la oficina a sus clientes ──
  // 4.7.44: el vendedor se junta por `norm()` (« JUAN  PEREZ » = «Juan Perez», espacios dobles incluidos; antes salían dos coches con la misma tarjeta) y sin nombre se salta.
  const ve = new Map();
  // 4.19.120: como Equipo comercial (Sell-in): el año es YTD (meses ≤ el actual; un renglón fechado adelante ya no suma) y
  // «Clientes» es el del mes (`count(distinct cliente)` del mes en `v_medidas_ventas_vendedor_mes`); antes contaba los del año.
  for (const r of d.vendedoresErp || []) { if (N(r.anio) !== anio || N(r.mes) > mes) continue; const kv = norm(r.vendedor).replace(/\s+/g, ' '); if (!kv || !nombreVendedor(r.vendedor)) continue; const o = ve.get(kv) || { nombre: unirTexto(r.vendedor), clientes: new Map(), clientesMes: new Set(), total: 0, totalMes: 0 }; ve.set(kv, o); o.total += N(r.fact_neta); const ck = claveErp(r.cliente_key); if (N(r.mes) === mes) { o.totalMes += N(r.fact_neta); o.clientesMes.add(ck); } const c = o.clientes.get(ck) || { cliente_key: ck, nombre: r.cliente_nombre, fact: 0 }; c.fact += N(r.fact_neta); o.clientes.set(ck, c); }
  const vendedoresRuta = [...ve.values()].filter((v) => v.nombre && v.total > 0).sort((a, b) => b.total - a.total).slice(0, 10).map((v, i) => {
    const top = [...v.clientes.values()].sort((a, b) => b.fact - a.fact).slice(0, 3);
    // 4.12.40: el destino usa el nombre de la cuenta del dashboard cuando la cuenta se identificó («va a CT Internacional», como el
    // camión); antes salía el nombre crudo del ERP («va a CT INTERNACIONAL DEL NOROESTE SA DE CV»). Sin cuenta, el del ERP limpio.
    const destinos = top.map((c) => destinoVendedor(c, cuentas, cuentaPorErp)); // 4.19.143
    return { nombre: nombreCorto(v.nombre), nombreCompleto: v.nombre, total: v.total, totalMes: v.totalMes, clientes: v.clientes.size, clientesMes: v.clientesMes.size, destinos, fase: i / 10 };
  });

  const clientesFinales = distritos.reduce((s, x) => s + (x.clientesFinales?.n || 0), 0);
  const kpis = { clientesFinales, cartera: [...carteraPor.entries()].map(([k, c]) => ({ cuenta: k, ...c, nombre: sinRelleno(cuentas.get(cuentaDeClave(k, cuentas, cuentaPorErp))?.nombre) || null })), tiendas: distritos.reduce((s, x) => s + tiendasCiudad(x.tiendas).total, 0), tiendasVendieron: distritos.reduce((s, x) => s + tiendasCiudad(x.tiendas).activas, 0) /* = suma de las tarjetas de ciudad */, ciudades: distritos.length, barcos: navegandoDe(puerto.conteo) /* 4.19.133: todos, no los 12 dibujados; 4.19.160: sólo los que siguen en el mar, como la tarjeta y la Cadena */, camiones: camionesTodos.length /* 4.19.135: todos, no los 14 dibujados */, vendedores: vendedoresRuta.length, enLinea: virtuales.length };
  const banco = resumenBanco(kpis.cartera, d.pagos, hoyIso, d.reglasPagos); const torre = resumenTorre(d.forecast, d.avisosForecast, hoyIso);
  return { hoyIso, anio, mes, oficina, cedis, puerto, ocDetenidas: (d.alertasOc || []).length, banco, torre, distritos, camiones, camionesTodos, vendedoresRuta, kpis, origen: posDe(ORIGEN), puertoPos: posDe(CIUDADES.MANZANILLO) };
}
