-- Estrategia de Precios v5 (2026-12-09): «cuándo son esos precios». Una fila por lista con el período vigente, desde
-- cuándo rige (primera vez que se vieron los precios de ese período), el último cambio registrado y la última
-- revisión contra el ERP (el puente reescribe precios_sku cada hora). Sólo internos.
create index if not exists precios_historico_primera_vez_idx on public.precios_historico (primera_vez);

create or replace view public.v_precios_fechas_lista as
with per as (
  select lista, max(anio * 100 + mes) as periodo from public.precios_historico group by lista
), h as (
  select p.lista, p.periodo,
         min(x.primera_vez) as vigente_desde,
         max(x.primera_vez) as ultimo_cambio,
         count(*) as skus
  from per p join public.precios_historico x on x.lista = p.lista and x.anio * 100 + x.mes = p.periodo
  group by p.lista, p.periodo
), c as (
  select h.lista, count(*) filter (where x.primera_vez > h.vigente_desde + interval '1 day') as cambios_despues
  from h join public.precios_historico x on x.lista = h.lista and x.anio * 100 + x.mes = h.periodo
  group by h.lista
), r as (
  select lista, max(updated_at) as revisado from public.precios_sku group by lista
)
select h.lista, (h.periodo / 100)::int as anio, (h.periodo % 100)::int as mes, h.vigente_desde, h.ultimo_cambio,
       c.cambios_despues::int, h.skus::int, r.revisado
from h join c using (lista) left join r using (lista)
where (select public.es_interno());

grant select on public.v_precios_fechas_lista to authenticated;
