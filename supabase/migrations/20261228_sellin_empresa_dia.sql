-- Sell in · «Día a día» (5.0.90 · 2026-12-28): lo facturado por la empresa cada día, para comparar el mes
-- contra el anterior por día hábil. Sale de mv_sellin_cliente_dia (se refresca con refresh_facturacion_clientes).
-- Total de la empresa: sólo internos.
create or replace view public.v_sellin_empresa_dia as
select anio, mes, dia, round(sum(fact_neta)) as fact_neta, sum(facturas) as facturas
from public.mv_sellin_cliente_dia
where (select public.es_interno())
group by anio, mes, dia;
revoke all on public.v_sellin_empresa_dia from anon;
grant select on public.v_sellin_empresa_dia to authenticated, service_role;
