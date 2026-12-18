-- Submayoreo (5.0.71 · 2026-12-17): distribuidores indirectos que coordina Fernando.
-- Le compran al mayorista; la compra sale de sellout_general ligando el número de cliente
-- que el distribuidor tiene con cada mayorista (misma llave que usa el CRM).
-- Sólo super admin: tablas, vista y funciones.

create table if not exists public.submayoreo_mayoristas (
  idcliente int primary key,           -- código de cliente del mayorista en el ERP (= sellout_general.idcliente)
  nombre    text not null
);

create table if not exists public.submayoreo_distribuidores (
  id         uuid primary key default gen_random_uuid(),
  crm_id     uuid unique,
  nombre     text not null,
  alias      text,
  ciudad     text,
  estado     text,
  rfc        text,
  ejecutivo  text,
  pm         text,
  fase       text,
  convenio   text,                     -- abierto · cerrado CT · cerrado Unicom
  contrato   text,
  rebate     numeric[] ,               -- % por tramo 100–119 · 120–139 · 140+
  activo     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.submayoreo_numeros (
  id              uuid primary key default gen_random_uuid(),
  distribuidor_id uuid not null references public.submayoreo_distribuidores(id) on delete cascade,
  idcliente       int  not null references public.submayoreo_mayoristas(idcliente),
  cliente_codigo  text not null,
  unique (idcliente, cliente_codigo)
);
create index if not exists submayoreo_numeros_dist_idx on public.submayoreo_numeros (distribuidor_id);

create table if not exists public.submayoreo_cuotas (
  distribuidor_id uuid not null references public.submayoreo_distribuidores(id) on delete cascade,
  anio  int not null,
  mes   int not null check (mes between 1 and 12),
  cuota numeric not null default 0,
  primary key (distribuidor_id, anio, mes)
);

alter table public.submayoreo_mayoristas     enable row level security;
alter table public.submayoreo_distribuidores enable row level security;
alter table public.submayoreo_numeros        enable row level security;
alter table public.submayoreo_cuotas         enable row level security;

do $$
declare t text;
begin
  foreach t in array array['submayoreo_mayoristas','submayoreo_distribuidores','submayoreo_numeros','submayoreo_cuotas'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.es_super_admin_check())) with check ((select public.es_super_admin_check()))', t || '_admin', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  foreach t in array array['submayoreo_distribuidores','submayoreo_numeros','submayoreo_cuotas'] loop
    execute format('drop trigger if exists trg_auditoria on public.%I', t);
    execute format('create trigger trg_auditoria after insert or update or delete on public.%I for each row execute function public.fn_auditoria()', t);
  end loop;
end $$;

create index if not exists sellout_general_idcli_codigo_idx on public.sellout_general (idcliente, cliente_codigo);

-- Compra por distribuidor × mayorista × mes × SKU.
-- Regla (la del CRM, cuadra al peso): el puente re-manda días ya cargados con otro id, así que de
-- cada mayorista y día sólo cuenta la carga más reciente que lo trae.
drop materialized view if exists public.mv_submayoreo_sku_mes cascade;
create materialized view public.mv_submayoreo_sku_mes as
with ult as (
  select idcliente, fecha, max(updated_at::date) as u
  from public.sellout_general
  group by 1, 2
)
select n.distribuidor_id,
       s.idcliente,
       s.anio::int as anio,
       s.mes::int  as mes,
       upper(s.sku) as sku,
       sum(s.cantidad)::numeric          as piezas,
       round(sum(s.importe)::numeric, 2) as importe,
       max(s.fecha)                      as ultima
from public.sellout_general s
join ult u on u.idcliente = s.idcliente and u.fecha = s.fecha and s.updated_at::date = u.u
join public.submayoreo_numeros n on n.idcliente = s.idcliente and n.cliente_codigo = s.cliente_codigo
group by 1, 2, 3, 4, 5;

create index mv_submayoreo_sku_mes_idx on public.mv_submayoreo_sku_mes (distribuidor_id, anio, mes);
revoke all on public.mv_submayoreo_sku_mes from anon, authenticated;

-- Super admin, o la llave de servicio / una sesión sin JWT (refrescos, cron, maqueta local).
create or replace function public.es_super_admin_o_servicio()
returns boolean language sql stable security definer set search_path to 'public' as $f$
  select case
    when coalesce(current_setting('request.jwt.claims', true), '') = '' then true
    when (current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role' then true
    else public.es_super_admin_check()
  end;
$f$;

create or replace view public.v_submayoreo_sku_mes as
select * from public.mv_submayoreo_sku_mes
where (select public.es_super_admin_o_servicio());
revoke all on public.v_submayoreo_sku_mes from anon;
grant select on public.v_submayoreo_sku_mes to authenticated;

-- Refresco a mano (tras editar números de cliente en Control). Sólo super admin.
create or replace function public.submayoreo_refrescar()
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not (select public.es_super_admin_check()) then raise exception 'sin permiso'; end if;
  refresh materialized view public.mv_submayoreo_sku_mes;
end $$;
revoke all on function public.submayoreo_refrescar() from public, anon;
grant execute on function public.submayoreo_refrescar() to authenticated;

-- Y solo, cada vez que carga el sell out de mayoristas.
create or replace function public.refresh_sellout_clientes()
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  t0 timestamptz := clock_timestamp();
  ult timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('refrescos_en_serie'));
  perform pg_advisory_xact_lock(hashtext('refresh_sellout_clientes'));
  select inicio into ult from public.refrescos_estado where nombre = 'sellout_clientes';
  if ult is not null and ult >= t0 then return; end if;
  insert into public.refrescos_estado (nombre, inicio, fin) values ('sellout_clientes', clock_timestamp(), null)
    on conflict (nombre) do update set inicio = excluded.inicio, fin = null;

  refresh materialized view public.mv_inventario_cliente_ultimo;
  refresh materialized view concurrently public.mv_sellout_general_dicotech;
  refresh materialized view public.mv_sellout_detalle_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_mensual;
  refresh materialized view public.mv_sellout_digitalife_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_marca_mes;
  refresh materialized view public.mv_sellout_ensambles_modelo;
  refresh materialized view public.mv_sellout_dicotech_mensual;
  refresh materialized view public.mv_sellout_dicotech_marca_mes;
  refresh materialized view public.mv_submayoreo_sku_mes;

  update public.refrescos_estado set fin = clock_timestamp() where nombre = 'sellout_clientes';
end;
$function$;
