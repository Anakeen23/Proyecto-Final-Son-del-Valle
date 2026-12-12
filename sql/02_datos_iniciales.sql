-- =====================================================================
-- DATOS INICIALES: eventos, director y galeria de Son del Valle
-- (ejecutar DESPUES de 01_esquema.sql). Solo inserta si las tablas estan
-- vacias, asi que se puede ejecutar mas de una vez sin duplicar nada.
--
-- Las fotos y los flyers ya vienen en la carpeta img/ del proyecto
-- (rutas que empiezan con "img/"), por eso se ven sin subir nada a mano.
-- Las fotos que el admin suba desde su panel van al bucket privado "banda".
--
-- PUBLICO = lo ve cualquier visitante. Lo demas solo lo ven usuarios con sesion.
-- El admin puede cambiar esto cuando quiera desde su panel.
-- =====================================================================

insert into public.eventos (titulo, descripcion, fecha, fecha_fin, lugar, flyer_ruta, publico)
select * from (values
  ('Comparsa Tinkus - Festividad Virgen Inmaculada',
   'La Banda Orquesta Son del Valle tocará para la comparsa Tinkus. ¡Solo para ti!',
   '2026-12-07 08:00:00-05'::timestamptz, '2026-12-11 23:00:00-05'::timestamptz, 'Huayoccari', 'img/flyer-tinkus.jpg', true),
  ('Comparsa Kukasarus - Festividad Virgen Inmaculada',
   'La Banda Orquesta Son del Valle de Quillabamba tocará para la comparsa Kukasarus. ¡No faltes!',
   '2026-12-07 08:00:00-05'::timestamptz, '2026-12-11 23:00:00-05'::timestamptz, 'Huayoccari', 'img/flyer-kukasarus.jpg', false),
  ('Festividad Virgen de Guadalupe - Mayordomía 2026',
   'Mayordomía 2026 Gladys Durand e Hijos. ¡Acompáñanos a compartir esta gran festividad!',
   '2026-12-12 08:00:00-05'::timestamptz, null::timestamptz, 'Cusco', 'img/flyer-guadalupe.jpg', true)
) as v(titulo, descripcion, fecha, fecha_fin, lugar, flyer_ruta, publico)
where not exists (select 1 from public.eventos);

insert into public.integrantes (nombre, cargo, instrumento, foto_ruta, publico)
select 'Julio Durán Espinoza', 'Director', 'Trombón', 'img/director.jpg', true
where not exists (select 1 from public.integrantes);

-- 17 fotos: las 6 primeras publicas, el resto solo para usuarios con sesion
insert into public.galeria (archivo_ruta, publico)
select 'img/galeria/foto-' || lpad(n::text, 2, '0') || '.jpg', n <= 6
from generate_series(1, 17) as n
where not exists (select 1 from public.galeria);
