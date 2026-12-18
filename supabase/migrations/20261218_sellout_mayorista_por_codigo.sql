-- El nombre del mayorista sale de su código del ERP (5.0.72 · 2026-12-18).
-- sellout_general.idcliente ES el código de cliente del ERP (comprobado: lo que vende cada código sólo es compatible
-- con lo que le facturamos a ese mismo código; 106 ↔ 00106 excede 0.1 %, 676 ↔ 00676 0.0 %, 683 ↔ 00683 2.3 %).
-- El mapa de nombres del puente y de los parsers traía cinco cruzados (226 decía Exel y es Ingram; 676 Loma → Exel;
-- 683 Ingram → PCH; 106 PCH → DC Mayorista; 662 DC → Loma) y al 748 (NS Store, reporta desde oct-2026) sin nombre.
-- El CRM ya nombraba por código. Un disparador pone el nombre correcto al escribir, así no depende del puente.

create or replace function public.sellout_mayorista_por_codigo(p_id integer, p_actual text)
returns text language sql immutable as $$
  select case p_id
    when 226 then 'INGRAM MICRO'
    when 676 then 'EXEL DEL NORTE'
    when 683 then 'PCH MAYOREO'
    when 106 then 'DC MAYORISTA'
    when 662 then 'GRUPO LOMA DEL NORTE'
    when 748 then 'GROUP NSSTORE'
    else p_actual end
$$;

create or replace function public.trg_sellout_mayorista() returns trigger language plpgsql as $$
begin
  new.mayorista := public.sellout_mayorista_por_codigo(new.idcliente::integer, new.mayorista);
  return new;
end $$;

drop trigger if exists sellout_mayorista_por_codigo on public.sellout_general;
create trigger sellout_mayorista_por_codigo before insert or update on public.sellout_general
  for each row execute function public.trg_sellout_mayorista();

-- Lo ya cargado (no cambia updated_at: la regla de «última carga» sigue igual).
update public.sellout_general
   set mayorista = public.sellout_mayorista_por_codigo(idcliente::integer, mayorista)
 where idcliente in (226, 676, 683, 106, 662, 748)
   and mayorista is distinct from public.sellout_mayorista_por_codigo(idcliente::integer, mayorista);
