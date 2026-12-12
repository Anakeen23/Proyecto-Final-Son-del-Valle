-- =====================================================================
-- SON DEL VALLE WEB - Esquema para Supabase (SQL Editor)
-- Pegar completo y ejecutar. Se puede ejecutar mas de una vez sin problema.
--
-- MODELO DE ACCESO
--   Visitante (sin sesion) .... Solo ve lo que el admin marco como PUBLICO
--                               (algunos eventos, fotos e integrantes). Nada mas.
--   Usuario (rol cliente) ..... Solo VE todo el contenido y CONTACTA por WhatsApp.
--                               No puede agregar, editar ni borrar nada.
--   Administrador (rol admin) . Agrega, edita y borra eventos, fotos e integrantes,
--                               decide que es publico y cambia roles.
-- =====================================================================

-- ---------- 0. LIMPIEZA DE VERSIONES ANTERIORES ----------
-- Los usuarios ya no guardan favoritos: esa tabla se elimina si existia.
drop table if exists public.favoritos cascade;
drop policy if exists "perfiles_update_propio" on public.perfiles;

-- ---------- 1. TABLAS ----------

create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text,
  correo text,
  rol text not null default 'cliente' check (rol in ('cliente', 'admin')),
  creado_en timestamptz not null default now()
);

create table if not exists public.eventos (
  id bigint generated always as identity primary key,
  titulo text not null,
  descripcion text,
  fecha timestamptz not null,
  fecha_fin timestamptz,
  lugar text,
  flyer_ruta text,
  publico boolean not null default false,
  creado_por uuid references public.perfiles(id) on delete set null,
  creado_en timestamptz not null default now()
);

create table if not exists public.galeria (
  id bigint generated always as identity primary key,
  evento_id bigint references public.eventos(id) on delete set null,
  subido_por uuid references public.perfiles(id) on delete set null,
  titulo text,
  archivo_ruta text not null,
  publico boolean not null default false,
  creado_en timestamptz not null default now()
);

create table if not exists public.integrantes (
  id bigint generated always as identity primary key,
  nombre text not null,
  cargo text,
  instrumento text,
  foto_ruta text,
  publico boolean not null default false
);

-- Si ya habias ejecutado una version anterior, esto agrega lo que falta:
alter table public.eventos     add column if not exists fecha_fin timestamptz;
alter table public.eventos     add column if not exists flyer_ruta text;
alter table public.eventos     add column if not exists publico boolean not null default false;
alter table public.galeria     add column if not exists publico boolean not null default false;
alter table public.integrantes add column if not exists cargo text;
alter table public.integrantes add column if not exists publico boolean not null default false;

-- ---------- 2. PERFIL AUTOMATICO AL REGISTRARSE ----------
-- Cada usuario nuevo de Auth recibe su fila en perfiles con rol 'cliente'.
-- El rol NUNCA se toma de lo que envia el navegador.

create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, correo)
  values (new.id, new.raw_user_meta_data ->> 'nombre', new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- Usuarios que ya existian antes de este trigger (o que se crearon sin perfil): se les crea su perfil.
insert into public.perfiles (id, nombre, correo)
select u.id, u.raw_user_meta_data ->> 'nombre', u.email from auth.users u
on conflict (id) do nothing;

-- ---------- 3. FUNCIONES DE ROL Y DE CONTENIDO PUBLICO ----------

create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and rol = 'admin'
  );
$$;

-- La web la llama al iniciar sesion: si el usuario no tiene perfil lo crea (como 'cliente')
-- y devuelve su rol real ('cliente' o 'admin'). Nunca da permisos: solo lee el rol existente.
create or replace function public.asegurar_perfil()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol text;
begin
  if auth.uid() is null then return null; end if;
  insert into public.perfiles (id, nombre, correo)
  select u.id, u.raw_user_meta_data ->> 'nombre', u.email from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
  select rol into v_rol from public.perfiles where id = auth.uid();
  return v_rol;
end;
$$;

create or replace function public.cambiar_rol(p_id uuid, p_rol text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then raise exception 'Solo el administrador puede cambiar roles'; end if;
  if p_rol not in ('cliente', 'admin') then raise exception 'Rol no valido'; end if;
  if p_id = auth.uid() then raise exception 'No puedes cambiar tu propio rol'; end if;
  update public.perfiles set rol = p_rol where id = p_id;
end;
$$;

-- Dice si una imagen de Storage pertenece a contenido marcado como publico.
-- Asi el visitante solo puede ver los archivos que el admin hizo publicos.
create or replace function public.ruta_publica(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.galeria     where publico and archivo_ruta = p_ruta)
      or exists (select 1 from public.eventos     where publico and flyer_ruta   = p_ruta)
      or exists (select 1 from public.integrantes where publico and foto_ruta    = p_ruta);
$$;

revoke all on function public.es_admin() from public, anon;
revoke all on function public.cambiar_rol(uuid, text) from public, anon;
revoke all on function public.asegurar_perfil() from public, anon;
revoke all on function public.ruta_publica(text) from public;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.cambiar_rol(uuid, text) to authenticated;
grant execute on function public.asegurar_perfil() to authenticated;
grant execute on function public.ruta_publica(text) to anon, authenticated;

-- ---------- 4. PERMISOS BASICOS (lo fino lo deciden las politicas RLS) ----------

revoke all on public.perfiles from anon;
revoke all on public.eventos, public.galeria, public.integrantes from anon;
grant select on public.eventos, public.galeria, public.integrantes to anon;   -- filtrado por RLS: solo filas publicas

-- Ningun usuario puede modificar perfiles desde la web (ni su rol ni su nombre).
-- Los roles solo los cambia el administrador con la funcion cambiar_rol().
revoke insert, update, delete on public.perfiles from authenticated;

-- ---------- 5. ACTIVAR RLS EN LAS 4 TABLAS ----------

alter table public.perfiles     enable row level security;
alter table public.eventos      enable row level security;
alter table public.galeria      enable row level security;
alter table public.integrantes  enable row level security;

-- ---------- 6. POLITICAS RLS ----------

-- perfiles: cada usuario solo VE su propia fila; el admin ve todas. Nadie la edita desde la web.
drop policy if exists "perfiles_select_propio_o_admin" on public.perfiles;
create policy "perfiles_select_propio_o_admin" on public.perfiles
  for select to authenticated
  using (id = auth.uid() or public.es_admin());

-- eventos: VISITANTE = solo publicos | USUARIO = todos | ESCRIBIR = solo admin
drop policy if exists "eventos_select_publico" on public.eventos;
create policy "eventos_select_publico" on public.eventos
  for select to anon using (publico);
drop policy if exists "eventos_select_con_sesion" on public.eventos;
create policy "eventos_select_con_sesion" on public.eventos
  for select to authenticated using (true);
drop policy if exists "eventos_insert_admin" on public.eventos;
create policy "eventos_insert_admin" on public.eventos
  for insert to authenticated with check (public.es_admin());
drop policy if exists "eventos_update_admin" on public.eventos;
create policy "eventos_update_admin" on public.eventos
  for update to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists "eventos_delete_admin" on public.eventos;
create policy "eventos_delete_admin" on public.eventos
  for delete to authenticated using (public.es_admin());

-- galeria: VISITANTE = solo publicas | USUARIO = todas | ESCRIBIR = solo admin
drop policy if exists "galeria_select_publico" on public.galeria;
create policy "galeria_select_publico" on public.galeria
  for select to anon using (publico);
drop policy if exists "galeria_select_con_sesion" on public.galeria;
create policy "galeria_select_con_sesion" on public.galeria
  for select to authenticated using (true);
drop policy if exists "galeria_insert_admin" on public.galeria;
create policy "galeria_insert_admin" on public.galeria
  for insert to authenticated with check (public.es_admin());
drop policy if exists "galeria_update_admin" on public.galeria;
create policy "galeria_update_admin" on public.galeria
  for update to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists "galeria_delete_admin" on public.galeria;
create policy "galeria_delete_admin" on public.galeria
  for delete to authenticated using (public.es_admin());

-- integrantes: VISITANTE = solo publicos | USUARIO = todos | ESCRIBIR = solo admin
drop policy if exists "integrantes_select_publico" on public.integrantes;
create policy "integrantes_select_publico" on public.integrantes
  for select to anon using (publico);
drop policy if exists "integrantes_select_con_sesion" on public.integrantes;
create policy "integrantes_select_con_sesion" on public.integrantes
  for select to authenticated using (true);
drop policy if exists "integrantes_insert_admin" on public.integrantes;
create policy "integrantes_insert_admin" on public.integrantes
  for insert to authenticated with check (public.es_admin());
drop policy if exists "integrantes_update_admin" on public.integrantes;
create policy "integrantes_update_admin" on public.integrantes
  for update to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists "integrantes_delete_admin" on public.integrantes;
create policy "integrantes_delete_admin" on public.integrantes
  for delete to authenticated using (public.es_admin());

-- ---------- 7. STORAGE: BUCKET PRIVADO "banda" ----------
-- Privado: la web muestra las imagenes con enlaces firmados temporales.
--   * Visitante: solo los archivos de contenido marcado como publico.
--   * Usuario: todos los archivos (solo lectura).
--   * Admin: subir, reemplazar y borrar.

insert into storage.buckets (id, name, public)
values ('banda', 'banda', false)
on conflict (id) do update set public = false;

drop policy if exists "banda_select_publico" on storage.objects;
create policy "banda_select_publico" on storage.objects
  for select to anon
  using (bucket_id = 'banda' and public.ruta_publica(name));
drop policy if exists "banda_select_con_sesion" on storage.objects;
create policy "banda_select_con_sesion" on storage.objects
  for select to authenticated
  using (bucket_id = 'banda');
drop policy if exists "banda_insert_admin" on storage.objects;
create policy "banda_insert_admin" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'banda' and public.es_admin());
drop policy if exists "banda_update_admin" on storage.objects;
create policy "banda_update_admin" on storage.objects
  for update to authenticated
  using (bucket_id = 'banda' and public.es_admin());
drop policy if exists "banda_delete_admin" on storage.objects;
create policy "banda_delete_admin" on storage.objects
  for delete to authenticated
  using (bucket_id = 'banda' and public.es_admin());
