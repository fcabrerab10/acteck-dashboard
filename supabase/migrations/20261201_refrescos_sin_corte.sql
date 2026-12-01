-- El refresco de sell out ya no se corta ni se encima (2026-12-01).
-- Fernando cargó Digitalife desde el importador y la pantalla seguía con los datos viejos: api/import-central
-- dispara refresh_mv_sellout_unificado() por PostgREST con service_role, cuyo límite era 120 s, y el refresco
-- completo tarda ~5 min → se cancelaba entero. Además se dispara una vez por cada bloque de 500 filas.
--   1) service_role puede correr hasta 15 min.
--   2) La función hace fila: si mientras esperaba ya corrió un refresco que EMPEZÓ después de su llamada, no repite.
alter role service_role set statement_timeout = '900s';
notify pgrst, 'reload config';

create table if not exists public.refrescos_estado (nombre text primary key, inicio timestamptz, fin timestamptz);
alter table public.refrescos_estado enable row level security;   -- sin políticas: sólo funciones definer y service_role

create or replace function public.refresh_mv_sellout_unificado()
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  t0 timestamptz := clock_timestamp();
  ult timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('refresh_mv_sellout_unificado'));
  select inicio into ult from public.refrescos_estado where nombre = 'sellout';
  if ult is not null and ult >= t0 then return; end if;
  insert into public.refrescos_estado (nombre, inicio, fin) values ('sellout', clock_timestamp(), null)
    on conflict (nombre) do update set inicio = excluded.inicio, fin = null;

  refresh materialized view concurrently public.mv_sellout_general_dicotech;
  refresh materialized view public.mv_sellout_unificado;
  refresh materialized view public.mv_sellout_detalle_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_mensual;
  refresh materialized view public.mv_sellout_digitalife_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_marca_mes;
  refresh materialized view public.mv_sellout_ensambles_modelo;
  refresh materialized view public.mv_sellout_dicotech_mensual;
  refresh materialized view public.mv_sellout_dicotech_marca_mes;
  perform public.refresh_sellout_global();
  perform public.refresh_vision_general();

  update public.refrescos_estado set fin = clock_timestamp() where nombre = 'sellout';
end;
$function$;
