-- Un usuario suspendido o inactivo no lee ni escribe nada por la API (2026-12-15).
-- Al cerrar el usuario externo de Digitalife se comprobó, simulando su sesión, que con `activo = false` y
-- `estado = 'suspendido'` todavía leía estados_cuenta, cuotas_mensuales, facturacion_clientes, inventario_cliente y
-- erp_ventas de su cliente: `user_can_see_cliente()` no revisaba a los externos inactivos y las `puede_*` sólo
-- revisaban `estado`. La pantalla ya le negaba la entrada; la base no. Regla única: activo = true y estado <> 'suspendido'.

create or replace function public.user_can_see_cliente(cliente_key text)
returns boolean language plpgsql stable security definer set search_path to 'public' as $function$
declare perfil_row record; cliente_perms jsonb; pestana text;
begin
  if cliente_key is null or cliente_key = '' then return public.es_interno(); end if;
  select es_super_admin, permisos, tipo, activo, estado into perfil_row from public.perfiles where user_id = auth.uid();
  if not found then return public.es_interno(); end if;
  if perfil_row.activo is not true or coalesce(perfil_row.estado, 'activo') = 'suspendido' then return false; end if;
  if perfil_row.es_super_admin then return true; end if;
  if coalesce(perfil_row.tipo,'interno') <> 'externo' then return true; end if;
  cliente_perms := perfil_row.permisos -> 'clientes' -> lower(cliente_key);
  if cliente_perms is null then return false; end if;
  for pestana in select jsonb_object_keys(cliente_perms) loop
    if cliente_perms ->> pestana in ('ver','edit') then return true; end if;
  end loop;
  return false;
end; $function$;

create or replace function public.puede_ver_cliente_pestana(cli text, pest text)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.perfiles p
    where p.user_id = auth.uid() and p.activo = true and coalesce(p.estado, 'activo') <> 'suspendido'
      and (p.es_super_admin = true or (p.permisos->'clientes'->cli->>pest) in ('ver','edit')));
$function$;

create or replace function public.puede_editar_cliente_pestana(cli text, pest text)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.perfiles p
    where p.user_id = auth.uid() and p.activo = true and coalesce(p.estado, 'activo') <> 'suspendido'
      and (p.es_super_admin = true or (p.permisos->'clientes'->cli->>pest) = 'edit'));
$function$;

create or replace function public.puede_ver_global(pest text)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.perfiles p
    where p.user_id = auth.uid() and p.activo = true and coalesce(p.estado, 'activo') <> 'suspendido'
      and (p.es_super_admin = true or (p.permisos->'globales'->>pest) in ('ver','edit')));
$function$;

create or replace function public.puede_editar_global(pest text)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.perfiles p
    where p.user_id = auth.uid() and p.activo = true and coalesce(p.estado, 'activo') <> 'suspendido'
      and (p.es_super_admin = true or (p.permisos->'globales'->>pest) = 'edit'));
$function$;

create or replace function public.es_super_admin_check()
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select es_super_admin from public.perfiles
    where user_id = auth.uid() and activo = true and coalesce(estado, 'activo') <> 'suspendido' limit 1), false);
$function$;
