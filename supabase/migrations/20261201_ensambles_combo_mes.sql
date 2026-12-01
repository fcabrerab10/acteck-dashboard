-- Ensambles: cuántos componentes nuestros lleva cada PC y en qué combinación (2026-12-01).
-- Fernando: «poder ver si a un mismo ensamble se le pusieron más de un componente». Una PC = (folio, ensamble).
-- componentes = SKUs nuestros distintos en esa PC; combo = sus familias del roadmap («Gabinete + Monitor»).
create or replace view public.v_sellout_ensambles_combo_mes as
with e as (
  select s.cliente,
         extract(year from s.fecha)::int  as anio,
         extract(month from s.fecha)::int as mes,
         s.folio, s.ensamble,
         count(distinct s.sku)::int as componentes,
         sum(s.cantidad)            as piezas,
         string_agg(distinct coalesce(nullif(r.familia, ''), 'Otro'), ' + ' order by coalesce(nullif(r.familia, ''), 'Otro')) as combo
    from public.sellout_ensambles s
    left join public.roadmap_sku r on r.sku = s.sku
   group by 1, 2, 3, 4, 5
)
select cliente, anio, mes, componentes, combo, count(*)::int as pcs, sum(piezas)::int as piezas
  from e
 where (select public.es_interno()) or public.cliente_visible(cliente)
 group by 1, 2, 3, 4, 5;

revoke all on public.v_sellout_ensambles_combo_mes from anon;
grant select on public.v_sellout_ensambles_combo_mes to authenticated, service_role;
