-- Órdenes de surtido abiertas del ERP = [Pendiente x Facturar] del director:
--   Pendiente x Facturar = SUM(Vw_TablaH_OrdenSurtidoOS[MontoVentaPesos])
-- (2026-12-22 · Fernando: «en Análisis por cliente voy a necesitar que salga el pendiente por facturar, órdenes que ya
-- están en proceso de surtido pero aún no se han facturado»).
--
-- Es una FOTO, no un histórico. El puente (bridge/sync.mjs, fuente `surtido`, sólo si credenciales.env trae
-- ERP_VIEW_SURTIDO) sube los renglones de cada corrida con su número y, al terminar, deja el corte en
-- erp_ordenes_surtido_corte. Las vistas sólo leen la corrida del corte: así el cambio de una foto a la siguiente es de
-- golpe. El puente NO borra nada: al moverse el corte, la base limpia las fotos anteriores en la misma transacción
-- (trigger erp_ordenes_surtido_limpiar), y el corte nunca retrocede (erp_ordenes_surtido_corte_guardia). Así una
-- subida que falla a medias, o una lectura vacía del ERP (el puente no mueve el corte con 0 renglones), deja intacta
-- la foto vigente: nunca aparece un «$0 por facturar» que no sea real.
-- `crudo` guarda el renglón tal como vino, por si la vista trae columnas con otro nombre que el esperado.

create table if not exists public.erp_ordenes_surtido (
  corrida            bigint  not null,          -- epoch ms de la corrida del puente
  linea              integer not null,          -- consecutivo dentro de la corrida
  folio              text,
  referencia         text,
  cliente            text,                      -- código del ERP, igual que erp_ventas.cliente
  cliente_nombre     text,
  cliente_key        text,                      -- digitalife · pcel · dicotech · slug del canal
  canal              text,
  vendedor           text,
  almacen            integer,
  articulo           text,
  descripcion        text,
  rama               text,
  fecha              date,
  unidades           numeric,
  monto_venta_pesos  numeric,
  estatus            text,
  crudo              jsonb,
  cargado_at         timestamptz not null default now(),
  primary key (corrida, linea)
);
create index if not exists erp_ordenes_surtido_cliente_idx on public.erp_ordenes_surtido (corrida, cliente);

create table if not exists public.erp_ordenes_surtido_corte (
  id          integer primary key default 1 check (id = 1),
  corrida     bigint not null,
  corrida_at  timestamptz not null default now(),
  leidas      integer,
  filas       integer,
  monto       numeric
);

alter table public.erp_ordenes_surtido enable row level security;
alter table public.erp_ordenes_surtido_corte enable row level security;

drop policy if exists erp_ordenes_surtido_internos on public.erp_ordenes_surtido;
create policy erp_ordenes_surtido_internos on public.erp_ordenes_surtido
  for select to authenticated using ((select public.es_interno()));
drop policy if exists erp_ordenes_surtido_corte_internos on public.erp_ordenes_surtido_corte;
create policy erp_ordenes_surtido_corte_internos on public.erp_ordenes_surtido_corte
  for select to authenticated using ((select public.es_interno()));

revoke all on public.erp_ordenes_surtido, public.erp_ordenes_surtido_corte from anon;
revoke all on public.erp_ordenes_surtido, public.erp_ordenes_surtido_corte from authenticated;
grant select on public.erp_ordenes_surtido, public.erp_ordenes_surtido_corte to authenticated;
grant all on public.erp_ordenes_surtido, public.erp_ordenes_surtido_corte to service_role;

-- El corte nunca retrocede: con dos corridas a la vez gana la más nueva (la otra no pisa la foto con una más vieja).
create or replace function public.erp_ordenes_surtido_corte_guardia() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.corrida < old.corrida then return null; end if;
  return new;
end $$;

-- Al moverse el corte se van las fotos anteriores (y los restos de corridas que no terminaron), en la misma transacción.
create or replace function public.erp_ordenes_surtido_limpiar() returns trigger
language plpgsql set search_path = public as $$
begin
  delete from public.erp_ordenes_surtido where corrida < new.corrida;
  return null;
end $$;

drop trigger if exists erp_ordenes_surtido_corte_guardia on public.erp_ordenes_surtido_corte;
create trigger erp_ordenes_surtido_corte_guardia before insert or update on public.erp_ordenes_surtido_corte
  for each row execute function public.erp_ordenes_surtido_corte_guardia();
drop trigger if exists erp_ordenes_surtido_limpiar on public.erp_ordenes_surtido_corte;
create trigger erp_ordenes_surtido_limpiar after insert or update on public.erp_ordenes_surtido_corte
  for each row execute function public.erp_ordenes_surtido_limpiar();

revoke all on function public.erp_ordenes_surtido_corte_guardia(), public.erp_ordenes_surtido_limpiar() from public, anon, authenticated;

-- Por cliente (código del ERP): lo que usa Análisis por cliente y la página de cada cliente propio.
create or replace view public.v_pendiente_facturar_cliente as
select o.cliente,
       max(o.cliente_nombre)                           as cliente_nombre,
       max(o.cliente_key)                              as cliente_key,
       round(sum(coalesce(o.monto_venta_pesos, 0)), 2) as monto,
       sum(coalesce(o.unidades, 0))                    as piezas,
       count(distinct o.folio)::int                    as ordenes,
       count(*)::int                                   as lineas,
       min(o.fecha)                                    as desde,
       c.corrida_at
from public.erp_ordenes_surtido o
join public.erp_ordenes_surtido_corte c on c.id = 1 and c.corrida = o.corrida
where (select public.es_interno())
group by o.cliente, c.corrida_at;

-- El corte: existe una fila en cuanto el puente corre la fuente por primera vez (aunque no haya nada por facturar).
create or replace view public.v_pendiente_facturar_corte as
select c.corrida_at, c.leidas, c.filas, c.monto
from public.erp_ordenes_surtido_corte c
where c.id = 1 and (select public.es_interno());

revoke all on public.v_pendiente_facturar_cliente, public.v_pendiente_facturar_corte from anon;
revoke all on public.v_pendiente_facturar_cliente, public.v_pendiente_facturar_corte from authenticated;
grant select on public.v_pendiente_facturar_cliente, public.v_pendiente_facturar_corte to authenticated, service_role;

notify pgrst, 'reload schema';
