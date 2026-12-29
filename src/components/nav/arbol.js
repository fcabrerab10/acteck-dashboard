// Árbol de navegación · única fuente para los tres modos de menú (Barra · Sidebar · iPhone) y la paleta ⌘K.
//
// Nodo: { id, label, icon (lucide), tipo: 'global'|'cliente'|'enlace', clienteKey?, pagina, color?, grupo, hint?, disabled?, href? }
//   - id global  = pagina                 → 'visionGeneral'
//   - id cliente = `${clienteKey}:${pagina}` → 'digitalife:sellIn'
// Grupo: { id, label, icon, color, nodos: [...], clientes?: [{ key, label, color, nodos }] }
//
// construirArbol(perfil) devuelve sólo lo que ese perfil puede ver (mismas reglas que
// usa App.jsx para bloquear pantallas: puedeVerPaginaGlobal / puedeVerPestanaCliente).
import {
  Home, LayoutGrid, Calculator, Activity, PieChart, ShoppingCart, ShoppingBag, Boxes, HandCoins, Target,
  BarChart3, ClipboardList, TrendingUp, FileCheck, Megaphone, Wallet, CreditCard, History, Building2,
  Shield, Users, Briefcase, Landmark, Store, CalendarCheck, MonitorSmartphone, Network, SlidersHorizontal,
  Radar, Bot,
} from 'lucide-react';
import { puedeVerPaginaGlobal, puedeVerPestanaGlobal, puedeVerCliente, puedeVerPestanaCliente } from '../../lib/permisos';
import { MARCAS_CASA_LABEL } from '../../lib/marcas';

// ─── Clientes propios ───
export const CLIENTES_NAV = {
  digitalife: { key: 'digitalife', label: 'Digitalife', marca: MARCAS_CASA_LABEL, color: '#FF3B30' },
  pcel:       { key: 'pcel',       label: 'PCEL',       marca: 'Acteck',          color: '#FF9500' },
  dicotech:   { key: 'dicotech',   label: 'Dicotech',   marca: MARCAS_CASA_LABEL, color: '#0EA5E9' },
};
export const CLIENTES_ORDEN = ['digitalife', 'pcel', 'dicotech'];

const PESTANAS_CLIENTE = [
  { pagina: 'home',       label: 'Resumen',            icon: Home },
  { pagina: 'sellIn',     label: 'Sell In',            icon: ShoppingCart },
  { pagina: 'estrategia', label: 'Sell Out',           icon: ShoppingBag },
  { pagina: 'marketing',  label: 'Marketing',          icon: Megaphone },
  { pagina: 'cartera',    label: 'Crédito y Cobranza', icon: CreditCard },
];
// Pestañas deshabilitadas por cliente (se muestran atenuadas con hint).
const DESHABILITADAS = { pcel: { marketing: 'Pronto' } };

// ─── Grupos ───
// `color` se usa para los iconos de app en el modo iPhone y para acentos sutiles.
const GRUPOS_BASE = [
  {
    id: 'inicio', label: 'Cabina', icon: LayoutGrid, color: '#007AFF',
    nodos: [
      // Cabina (5.0.0 · 2026-12-08): el negocio en seis cifras + la Agenda. El id sigue siendo `inicio`; `agenda` ya no es nodo
      // (cualquier enlace a `agenda` abre Cabina con su `extra`).
      { pagina: 'inicio', label: 'Cabina', icon: LayoutGrid },
    ],
  },
  // Pestañas sueltas (`suelta`): van solas en el menú, sin título de grupo ni «Cabina» en su cabecera. Fernando, 2026-12-28:
  // «lo de oficina no va en Cabina, va en una pestaña separada abajo de la pestaña de Cabina».
  {
    id: 'oficina', label: 'Oficina', icon: Bot, color: '#30B0C7', suelta: true,
    nodos: [
      { pagina: 'oficina', label: 'Oficina', icon: Bot, soloWeb: true, ver: (p) => !!p?.es_super_admin }, // Oficina de los agentes (2026-12-28): la misma de la Ciudad + panel de control; sólo Fernando
    ],
  },
  {
    id: 'ciudad', label: 'Ciudad', icon: Building2, color: '#007AFF', suelta: true,
    nodos: [
      { pagina: 'ciudad', label: 'Ciudad', icon: Building2, soloWeb: true, ver: (p) => !!p?.es_super_admin }, // Acteck Ciudad (etapa 1 · 2026-10-05): sólo Fernando mientras se construye
    ],
  },
  {
    id: 'direccionGeneral', label: 'Dirección General', icon: Landmark, color: '#5856D6',
    nodos: [
      { pagina: 'estadoResultados', label: 'Estado de Resultados', icon: Calculator, soloWeb: true }, // Fernando: no relevante en el celular
    ],
  },
  {
    id: 'direccionComercial', label: 'Dirección Comercial', icon: Briefcase, color: '#00A3B4', // color por sección (2026-11-11)
    nodos: [
      // Visión General ya no es nodo (2026-10-01): es el modo «Año» de Inicio. `pagina: 'visionGeneral'` sigue abriéndolo.
      { pagina: 'analisisClientes', label: 'Análisis por Cliente', icon: PieChart },
      { pagina: 'sellIn',           label: 'Sell In',              icon: ShoppingCart },
      { pagina: 'sellOut',          label: 'Sell Out',             icon: ShoppingBag },
      { pagina: 'inventarioGlobal', label: 'Inventario',           icon: Boxes },
      { pagina: 'cobranzaGlobal',   label: 'Cobranza',             icon: HandCoins },
      { pagina: 'forecastClientes', label: 'S&OP',                 icon: Target },
      { pagina: 'acteckPcs',        label: 'Acteck PCs',           icon: MonitorSmartphone }, // 2026-11-11 · proyecto de PCs ensambladas con DECME
    ],
  },
  {
    // Submayoreo (5.0.71 · 2026-12-17): distribuidores indirectos que coordina Fernando. Sólo él (super admin); sólo web por ahora.
    id: 'submayoreo', label: 'Submayoreo', icon: Network, color: '#FF9F0A',
    nodos: [
      { pagina: 'submayoreo',        label: 'Distribuidores', icon: Network,           ver: (p) => !!p?.es_super_admin },
      { pagina: 'submayoreoPotenciales', label: 'Potenciales', icon: Radar,           ver: (p) => !!p?.es_super_admin },
      { pagina: 'submayoreoSeguimiento', label: 'Seguimiento',  icon: ClipboardList,     ver: (p) => !!p?.es_super_admin },
      { pagina: 'submayoreoControl', label: 'Control',        icon: SlidersHorizontal, ver: (p) => !!p?.es_super_admin },
    ],
  },
  {
    id: 'clientesPropios', label: 'Clientes propios', icon: Users, color: '#34C759',
    nodos: [
      // 2026-10-05 · Fernando: «la pestaña de Resumen de clientes no le veo razón de ser»: fuera del menú (el código sigue en PaginaContenido por si vuelve).
      // Pagos V3 · una sola pantalla para los tres clientes; se ve si el perfil ve `pagos` de al menos un cliente.
      { pagina: 'pagos',             label: 'Pagos',                 icon: Wallet,
        ver: (perfil) => CLIENTES_ORDEN.some((k) => puedeVerPestanaCliente(perfil, k, 'pagos')) },
      { pagina: 'propuestas',        label: 'Propuestas',            icon: ClipboardList },
      { pagina: 'estrategiaPrecios', label: 'Estrategia de Precios', icon: TrendingUp },
      { pagina: 'forecastReservas',  label: 'Proyectos',    icon: Target },
      // Tracking Pedidos salió del menú el 2026-12-15 (Fernando: «ya no la vamos a necesitar»); la ruta y el código siguen.
    ],
    clientes: true,
  },
  {
    id: 'interno', label: 'Interno', icon: Building2, color: '#AF52DE',
    nodos: [
      { pagina: 'telemetria',       label: 'Actividad del equipo',    icon: Activity },
      { pagina: 'historialCambios', label: 'Historial de cambios',    icon: History },
      // Administración (usuarios y permisos · datos · notificaciones del equipo · sistema). Sólo super admin;
      // el importador central se abre desde Administración → Datos (y desde el avatar → Datos), no repite nodo.
      { pagina: 'configuracion',    label: 'Administración',          icon: Shield },
    ],
  },
  {
    id: 'axon', label: 'Axon', icon: Store, color: '#FF9500',
    nodos: [
      { pagina: 'axonMexico', label: 'Axon de México', icon: Store },
    ],
  },
];

/** Sección de una página: { titulo, grupo, color } para la cabecera común y el color por sección. Sin permisos: sólo etiquetas. */
export function seccionDe(pagina, clienteKey) {
  if (clienteKey && CLIENTES_NAV[clienteKey]) {
    const c = CLIENTES_NAV[clienteKey];
    const p = PESTANAS_CLIENTE.find((x) => x.pagina === pagina);
    return { titulo: p?.label || c.label, grupo: c.label, color: c.color };
  }
  for (const g of GRUPOS_BASE) {
    const n = g.nodos.find((x) => x.pagina === pagina);
    if (n) return { titulo: n.label, grupo: g.suelta ? '' : g.label, color: g.color };
  }
  const OTRAS = { visionGeneral: 'Detalle del año', resumenClientes: 'Resumen de clientes', actualizacion: 'Actualización de datos', pagos: 'Pagos' };
  return OTRAS[pagina] ? { titulo: OTRAS[pagina], grupo: '', color: '#007AFF' } : null;
}

export const idNodo = (clienteKey, pagina) => (clienteKey ? `${clienteKey}:${pagina}` : pagina);

/** Árbol filtrado por permisos. */
export function construirArbol(perfil, { movil = false } = {}) {
  if (!perfil) return [];
  const grupos = [];
  for (const g of GRUPOS_BASE) {
    const nodos = g.nodos
      .filter((n) => !(movil && n.soloWeb))
      .filter((n) => (typeof n.ver === 'function'
        ? n.ver(perfil)
        : (n.tipo === 'enlace' ? !!perfil.es_super_admin : puedeVerPaginaGlobal(perfil, n.pagina))))
      .map((n) => ({ ...n, id: n.pagina, tipo: n.tipo || 'global', clienteKey: null, grupo: g.id, grupoLabel: g.label, color: g.color }));
    let clientes = [];
    if (g.clientes) {
      clientes = CLIENTES_ORDEN
        .filter((k) => puedeVerCliente(perfil, k))
        .map((k) => {
          const c = CLIENTES_NAV[k];
          const pest = PESTANAS_CLIENTE
            .filter((p) => puedeVerPestanaCliente(perfil, k, p.pagina))
            .map((p) => ({
              ...p, id: idNodo(k, p.pagina), tipo: 'cliente', clienteKey: k, grupo: g.id, grupoLabel: c.label,
              color: c.color, hint: DESHABILITADAS[k]?.[p.pagina], disabled: !!DESHABILITADAS[k]?.[p.pagina],
            }));
          return { ...c, nodos: pest };
        })
        .filter((c) => c.nodos.length > 0);
    }
    if (nodos.length === 0 && clientes.length === 0) continue;
    // Cabina sólo existe con Agenda; sin ella (David Millán) la pestaña sigue siendo el «Inicio» de antes.
    if (g.id === 'inicio' && !puedeVerPestanaGlobal(perfil, 'agenda')) {
      grupos.push({ ...g, label: 'Inicio', nodos: nodos.map((n) => (n.pagina === 'inicio' ? { ...n, label: 'Inicio', grupoLabel: 'Inicio' } : { ...n, grupoLabel: 'Inicio' })), clientes });
      continue;
    }
    grupos.push({ ...g, nodos, clientes });
  }
  return grupos;
}

/** Lista plana de todos los nodos navegables del árbol (globales + de cliente). */
export function nodosPlanos(arbol) {
  const out = [];
  for (const g of arbol) {
    out.push(...g.nodos);
    for (const c of g.clientes || []) out.push(...c.nodos);
  }
  return out;
}

export function buscarNodo(arbol, id) {
  return nodosPlanos(arbol).find((n) => n.id === id) || null;
}

/** ¿Este nodo es el activo? (vistaActual === 'configuracion' manda sobre paginaActiva). */
export function esNodoActivo(nodo, { clienteActivo, paginaActiva, vistaActual }) {
  if (!nodo) return false;
  if (vistaActual === 'configuracion') return nodo.pagina === 'configuracion';
  if (nodo.tipo === 'cliente') return clienteActivo === nodo.clienteKey && paginaActiva === nodo.pagina;
  if (nodo.tipo === 'global') return !clienteActivo && paginaActiva === nodo.pagina;
  return false;
}

/** id del nodo activo (para marcar favoritos, etc.) */
export function idActivo({ clienteActivo, paginaActiva, vistaActual }) {
  if (vistaActual === 'configuracion') return 'configuracion';
  return idNodo(clienteActivo, paginaActiva);
}

/** Favoritos resueltos contra el árbol (descarta ids que ya no existen / no tiene permiso). */
export function resolverFavoritos(arbol, favoritos) {
  const mapa = new Map(nodosPlanos(arbol).map((n) => [n.id, n]));
  return (favoritos || []).map((id) => mapa.get(id)).filter(Boolean);
}

/** Etiqueta con contexto: "Digitalife · Sell In" o "Visión General". */
export function etiquetaNodo(nodo) {
  if (!nodo) return '';
  return nodo.tipo === 'cliente' ? `${CLIENTES_NAV[nodo.clienteKey]?.label || nodo.clienteKey} · ${nodo.label}` : nodo.label;
}

/** Navega según el tipo de nodo. */
export function irANodo(nodo, onNavegar) {
  if (!nodo || nodo.disabled) return;
  if (nodo.tipo === 'enlace') { window.location.href = nodo.href; return; }
  onNavegar?.(nodo.clienteKey || null, nodo.pagina);
}
