-- Hoja de control de pagos por cliente y año (2026-12-21). Copia TAL CUAL de la hoja que lleva Fernando por cliente
-- («Gestión de Creación, Control y Administración VENDOR»): tabla del año, condiciones, saldo de cada fondo y eventos
-- pagados con folio. La escribe scripts/cargar-hoja-control.mjs con la llave de servicio; la app sólo la lee.
create table if not exists public.pagos_hoja_control (
  cliente     text not null,
  anio        int  not null,
  datos       jsonb not null,
  archivo     text,
  cargado_at  timestamptz not null default now(),
  primary key (cliente, anio)
);
alter table public.pagos_hoja_control enable row level security;
drop policy if exists pagos_hoja_control_internos on public.pagos_hoja_control;
create policy pagos_hoja_control_internos on public.pagos_hoja_control for select to authenticated
  using ((select public.es_interno()));
grant select on public.pagos_hoja_control to authenticated;
grant all on public.pagos_hoja_control to service_role;
