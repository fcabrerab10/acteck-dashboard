-- Submayoreo · Potenciales y clientes «en el radar» (5.0.85 · 2026-12-28). Sólo super admin.
-- radar = cliente que se sigue sin convenio (no cuenta en la lista de Distribuidores).
alter table public.submayoreo_distribuidores add column if not exists radar boolean not null default false;
alter table public.submayoreo_distribuidores add column if not exists notas text;

-- Números de cliente que se revisaron y NO son submayoreo (Amazon, Cyberpuerta, cliente final…).
create table if not exists public.submayoreo_descartados (
  idcliente integer not null,
  cliente_codigo text not null,
  nombre text,
  created_at timestamptz not null default now(),
  primary key (idcliente, cliente_codigo)
);
alter table public.submayoreo_descartados enable row level security;
drop policy if exists submayoreo_descartados_admin on public.submayoreo_descartados;
create policy submayoreo_descartados_admin on public.submayoreo_descartados for all
  using ((select public.es_super_admin_check())) with check ((select public.es_super_admin_check()));
revoke all on public.submayoreo_descartados from anon;
grant select, insert, update, delete on public.submayoreo_descartados to authenticated;

-- Compra por número de cliente y año (números con $50K o más en el año) de los mayoristas de submayoreo,
-- con la regla de «última carga del día». m = importe de enero a diciembre.
create materialized view if not exists public.mv_submayoreo_potenciales as
select s.idcliente, s.cliente_codigo, s.anio,
       max(nullif(trim(s.cliente_nombre), '')) as nombre,
       max(nullif(trim(s.cliente_rfc), '')) as rfc,
       max(nullif(trim(s.estado), '')) as estado,
       round(sum(s.importe)) as importe,
       sum(s.cantidad) as piezas,
       count(distinct upper(s.sku)) as skus,
       max(s.fecha) as ultima,
       array[coalesce(round(sum(s.importe) filter (where s.mes = 1)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 2)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 3)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 4)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 5)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 6)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 7)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 8)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 9)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 10)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 11)), 0), coalesce(round(sum(s.importe) filter (where s.mes = 12)), 0)] as m
  from public.v_sellout_general_vigente s
 where nullif(trim(s.cliente_codigo), '') is not null
   and s.idcliente in (select idcliente from public.submayoreo_mayoristas)
   and s.idcliente <> 708
   and s.anio >= extract(year from now())::int - 1
 group by 1, 2, 3
having sum(s.importe) >= 50000;
create unique index if not exists mv_submayoreo_potenciales_pk on public.mv_submayoreo_potenciales (idcliente, cliente_codigo, anio);
revoke all on public.mv_submayoreo_potenciales from anon, authenticated;

-- Lo que se lee: sin los números ya ligados a un distribuidor ni los descartados (al asignar o descartar sale solo).
create or replace view public.v_submayoreo_potenciales as
select p.* from public.mv_submayoreo_potenciales p
 where (select public.es_super_admin_o_servicio())
   and not exists (select 1 from public.submayoreo_numeros n where n.idcliente = p.idcliente and n.cliente_codigo = p.cliente_codigo)
   and not exists (select 1 from public.submayoreo_descartados d where d.idcliente = p.idcliente and d.cliente_codigo = p.cliente_codigo);
revoke all on public.v_submayoreo_potenciales from anon;
grant select on public.v_submayoreo_potenciales to authenticated;

-- Qué compra un número de cliente (se pide filtrando idcliente + cliente_codigo + anio: usa el índice).
create or replace view public.v_submayoreo_potencial_sku as
select s.idcliente, s.cliente_codigo, s.anio, upper(s.sku) as sku, max(s.descripcion) as descripcion,
       sum(s.cantidad) as piezas, round(sum(s.importe)) as importe, max(s.fecha) as ultima
  from public.v_sellout_general_vigente s
 where (select public.es_super_admin_o_servicio())
 group by 1, 2, 3, 4;
revoke all on public.v_submayoreo_potencial_sku from anon;
grant select on public.v_submayoreo_potencial_sku to authenticated;

-- Se refresca con el sell out de clientes (después de cada carga).
create or replace function public.refresh_sellout_clientes()
 returns void language plpgsql security definer set search_path to 'public'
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

  refresh materialized view concurrently public.mv_sellout_ultima_carga;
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
  refresh materialized view concurrently public.mv_submayoreo_potenciales;

  update public.refrescos_estado set fin = clock_timestamp() where nombre = 'sellout_clientes';
end;
$function$;
