-- Sell out de clientes propios «al momento» (2026-12-08).
-- Fernando cargó la primera semana de diciembre de Digitalife y, armando una propuesta, diciembre seguía vacío:
-- refresh_mv_sellout_unificado() tarda ~7 min en UNA transacción, y las vistas por cliente (las que leen
-- Propuestas, Sell Out del cliente, Home) se refrescaban al principio y quedaban bloqueadas hasta el final.
--   1) refresh_sellout_clientes(): sólo las vistas por cliente (segundos). El importador la llama primero.
--   2) refresh_mv_sellout_unificado(): el consolidado va primero y las vistas por cliente AL FINAL, así su
--      bloqueo dura segundos y no los 7 minutos. Ninguna otra MV depende de ellas (comprobado en pg_depend),
--      salvo mv_sellout_general_dicotech, que se refresca `concurrently` (no bloquea lecturas) y va primero.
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
  perform pg_advisory_xact_lock(hashtext('refresh_sellout_clientes'));
  select inicio into ult from public.refrescos_estado where nombre = 'sellout_clientes';
  if ult is not null and ult >= t0 then return; end if;
  insert into public.refrescos_estado (nombre, inicio, fin) values ('sellout_clientes', clock_timestamp(), null)
    on conflict (nombre) do update set inicio = excluded.inicio, fin = null;

  refresh materialized view concurrently public.mv_sellout_general_dicotech;
  refresh materialized view public.mv_sellout_detalle_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_mensual;
  refresh materialized view public.mv_sellout_digitalife_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_marca_mes;
  refresh materialized view public.mv_sellout_ensambles_modelo;
  refresh materialized view public.mv_sellout_dicotech_mensual;
  refresh materialized view public.mv_sellout_dicotech_marca_mes;

  update public.refrescos_estado set fin = clock_timestamp() where nombre = 'sellout_clientes';
end;
$function$;

revoke all on function public.refresh_sellout_clientes() from public, anon, authenticated;
grant execute on function public.refresh_sellout_clientes() to service_role;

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
  perform public.refresh_sellout_global();
  perform public.refresh_vision_general();
  -- Las vistas por cliente al final: se bloquean sólo los segundos que tardan (antes, los ~7 min completos).
  refresh materialized view public.mv_sellout_detalle_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_mensual;
  refresh materialized view public.mv_sellout_digitalife_sku_mes;
  refresh materialized view public.mv_sellout_digitalife_marca_mes;
  refresh materialized view public.mv_sellout_ensambles_modelo;
  refresh materialized view public.mv_sellout_dicotech_mensual;
  refresh materialized view public.mv_sellout_dicotech_marca_mes;

  update public.refrescos_estado set fin = clock_timestamp() where nombre = 'sellout';
end;
$function$;
