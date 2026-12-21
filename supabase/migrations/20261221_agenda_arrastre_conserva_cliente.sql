-- Submayoreo · Seguimiento: al crear una junta nueva (o «Traer puntos abiertos»), los puntos que se arrastran
-- conservan su propia etiqueta cuando es de un distribuidor o de un ejecutivo ('sub:…' / 'kam:…') y su lista
-- `clientes`. Antes todos tomaban la clave de la junta y el punto dejaba de salir en la página del distribuidor.
-- Los puntos de clientes normales siguen igual (toman la clave de la junta).
do $$
declare f text; d text; n text;
begin
  foreach f in array array['agenda_arrastrar_pendientes', 'agenda_traer_puntos'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = f;
    n := replace(d, 'cliente_key, responsables, reunion_id, arrastrado_desde, origen, orden, creado_por)',
                    'cliente_key, clientes, responsables, reunion_id, arrastrado_desde, origen, orden, creado_por)');
    n := replace(n, 'it.hora, r.cliente_key, it.responsables,',
                    'it.hora, case when it.cliente_key like ''sub:%'' or it.cliente_key like ''kam:%'' then it.cliente_key else r.cliente_key end, it.clientes, it.responsables,');
    if n = d then raise exception 'no se pudo ajustar %', f; end if;
    execute n;
  end loop;
end $$;
