-- =====================================================================
-- CREAR LOS USUARIOS: ADMINISTRADOR Y USUARIO DE PRUEBA
-- (ejecutar DESPUES de 01_esquema.sql; se puede repetir sin problema)
--
--   ADMINISTRADOR   admin@sondelvalle.com     SdV-QaXxlQVU!34
--   USUARIO         usuario@sondelvalle.com   Sdv-53hN2dV#49
--
-- Cambia las contrasenas desde "Mi panel" al entrar por primera vez.
-- Este archivo esta en carga-inicial/, que NO se sube a GitHub (.gitignore).
--
-- SI ESTE SCRIPT DIERA ERROR (cada version de Supabase cambia algo interno):
--   1) Supabase > Authentication > Users > Add user > Create new user
--      con el correo y la contrasena de arriba y marca "Auto Confirm User". Hazlo para los dos.
--   2) Ejecuta SOLO el UPDATE del final de este archivo.
-- =====================================================================

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('admin@sondelvalle.com',   'SdV-QaXxlQVU!34', 'Administrador'),
      ('usuario@sondelvalle.com', 'Sdv-53hN2dV#49', 'Usuario de prueba')
    ) as t(correo, clave, nombre)
  loop
    if exists (select 1 from auth.users where email = u.correo) then
      raise notice 'El usuario % ya existe; se deja como esta.', u.correo;
    else
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
      ) values (
        '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
        u.correo, crypt(u.clave, gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}', jsonb_build_object('nombre', u.nombre), now(), now(),
        '', '', '', ''
      );

      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      select gen_random_uuid(), x.id, x.id::text,
             jsonb_build_object('sub', x.id::text, 'email', x.email, 'email_verified', true),
             'email', now(), now(), now()
      from auth.users x where x.email = u.correo;
    end if;
  end loop;
end
$$;

-- 1) Asegura que cada usuario tenga su perfil (por si se crearon antes del trigger)
insert into public.perfiles (id, nombre, correo)
select u.id, u.raw_user_meta_data ->> 'nombre', u.email from auth.users u
on conflict (id) do nothing;

-- 2) Los administradores: su TIPO DE CUENTA pasa a 'admin' (se busca por el usuario de Auth, no por el perfil).
--    Incluye admin@ y tambien administrador@ por si creaste esa cuenta a mano.
update public.perfiles p
   set rol = 'admin',
       nombre = coalesce(nullif(p.nombre, ''), 'Administrador'),
       correo = u.email
  from auth.users u
 where p.id = u.id
   and lower(u.email) in ('admin@sondelvalle.com', 'administrador@sondelvalle.com');

-- 3) El usuario de prueba queda como 'cliente' (solo ve y contacta)
update public.perfiles p
   set rol = 'cliente', nombre = coalesce(nullif(p.nombre, ''), 'Usuario de prueba'), correo = u.email
  from auth.users u
 where p.id = u.id and lower(u.email) = 'usuario@sondelvalle.com';

-- 4) COMPRUEBA: en la tabla de resultados el admin debe decir  admin  y el usuario  cliente
select u.email as correo, p.rol as tipo_de_cuenta
  from auth.users u left join public.perfiles p on p.id = u.id
 order by u.email;
