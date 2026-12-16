-- Resumen de Dicotech › por marca: los SKUs fuera del roadmap (o escritos en minúsculas) caían en «Otras» (2 %).
-- La marca sale del roadmap y, si no está, del prefijo de la clave (AC → Acteck, BR → Balam Rush, AV → Audive).
create materialized view public.mv_sellout_dicotech_marca_mes_n as
select coalesce(r.marca,
         case when upper(s.sku) like 'AC%' then 'ACTECK'
              when upper(s.sku) like 'BR-%' then 'BALAM RUSH'
              when upper(s.sku) like 'AV-%' then 'AUDIVE' end) as marca,
       s.anio, s.mes, sum(s.piezas) as piezas, sum(s.monto) as monto, count(distinct s.sku) as skus_distintos
from public.v_sellout_dicotech_sku_mes s
left join lateral (select marca from public.roadmap_sku r where upper(r.sku) = upper(s.sku) limit 1) r on true
group by 1, 2, 3;
create or replace view public.v_sellout_dicotech_marca_mes as
select marca, anio, mes, piezas, monto, skus_distintos from public.mv_sellout_dicotech_marca_mes_n
where ((select public.es_interno()) or public.cliente_visible('dicotech'));
drop materialized view public.mv_sellout_dicotech_marca_mes;
alter materialized view public.mv_sellout_dicotech_marca_mes_n rename to mv_sellout_dicotech_marca_mes;
revoke all on public.mv_sellout_dicotech_marca_mes from anon, authenticated;
