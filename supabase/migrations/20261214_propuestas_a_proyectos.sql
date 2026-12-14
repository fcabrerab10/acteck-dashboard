-- Propuestas → Proyectos (2026-12-14). Fernando: «el armar propuestas que tenga el espacio para mandarlo a Proyectos».
-- proyecto_mes = 'AAAA-MM' del mes en que la propuesta cuenta como venta por cerrar en la pestaña Proyectos;
-- null = no se mandó (no aparece allá). Lo escribe el botón «Mandar a Proyectos» del armador.
alter table public.propuestas_borradores add column if not exists proyecto_mes text
  check (proyecto_mes is null or proyecto_mes ~ '^\d{4}-\d{2}$');
