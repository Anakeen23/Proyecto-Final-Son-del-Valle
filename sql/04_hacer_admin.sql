-- =====================================================================
-- HACER ADMINISTRADOR A UNA CUENTA  (pega, cambia los correos si hace falta y ejecuta)
--
-- Sirve cuando una cuenta aparece como "Usuario" en "Tipo de cuenta" pero debe ser
-- "Administrador". Ya viene listo para: administrador@sondelvalle.com y admin@sondelvalle.com
-- Despues de ejecutarlo: cierra sesion en la web y vuelve a entrar.
-- =====================================================================

-- 1) Si la cuenta no tiene perfil, se lo crea
insert into public.perfiles (id, nombre, correo)
select u.id, u.raw_user_meta_data ->> 'nombre', u.email from auth.users u
on conflict (id) do nothing;

-- 2) Convierte en ADMINISTRADOR los correos de esta lista (cambia/agrega los que quieras)
update public.perfiles p
   set rol = 'admin',
       nombre = coalesce(nullif(p.nombre, ''), 'Administrador'),
       correo = u.email
  from auth.users u
 where p.id = u.id
   and lower(u.email) in ('administrador@sondelvalle.com', 'admin@sondelvalle.com');

-- 3) COMPRUEBA: en la columna tipo_de_cuenta tu correo debe decir  admin
select u.email as correo, p.rol as tipo_de_cuenta, p.nombre
  from auth.users u left join public.perfiles p on p.id = u.id
 order by u.email;
