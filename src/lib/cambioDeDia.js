// Una pestaña que se queda abierta de un día para otro conserva «hoy» del día en que se abrió (muchas pantallas lo
// fijan al montar): la Agenda movía pendientes «a hoy» a una fecha pasada y el pop-up «Tu día» volvía a salir al
// cerrarlo. Al cambiar el día la app se recarga sola (la caché de datos sobrevive), pero nunca delante de la persona
// a media captura: sólo con la pestaña escondida o al volver a ella.
const clave = (d = new Date()) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** ¿Cambió el día desde `inicio`? (puro, para pruebas) */
export const cambioElDia = (inicio, ahora = new Date()) => clave(inicio) !== clave(ahora);

export function vigilarCambioDeDia({ recargar = () => window.location.reload() } = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};
  const inicio = new Date();
  let hecho = false;
  const revisar = (alVolver) => {
    if (hecho || !cambioElDia(inicio)) return;
    if (document.visibilityState === 'hidden' || alVolver) { hecho = true; recargar(); }
  };
  const alCambiar = () => revisar(document.visibilityState === 'visible');
  const alEnfocar = () => revisar(true);
  document.addEventListener('visibilitychange', alCambiar);
  window.addEventListener('focus', alEnfocar);
  const t = setInterval(() => revisar(false), 60000);
  return () => { document.removeEventListener('visibilitychange', alCambiar); window.removeEventListener('focus', alEnfocar); clearInterval(t); };
}
