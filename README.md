# Son del Valle Web

Web de la **Banda Orquesta Son del Valle** (Quillabamba, Cusco).
HTML + CSS + JavaScript puro (sin frameworks) · **Supabase** (base de datos, login, RLS y Storage) · **GitHub** · **Netlify**.

El proyecto **ya viene vinculado** a tu Supabase (`js/config.js` tiene la URL y la clave publicable) y **ya trae las fotos** de la banda, los flyers y al director.

## Qué puede hacer cada persona

| | Visitante (sin sesión) | Usuario (con sesión) | Administrador |
|---|:-:|:-:|:-:|
| Ver el inicio, el contacto y las redes (TikTok, Facebook, WhatsApp) | ✔ | ✔ | ✔ |
| Ver los eventos, fotos e integrantes marcados como **públicos** | ✔ | ✔ | ✔ |
| Ver **todo** el contenido (no solo lo público) | ✘ | ✔ | ✔ |
| **Contactar** a la banda por WhatsApp | ✔ | ✔ | ✔ |
| **Agregar, editar y eliminar** eventos, fotos (cargar imágenes) e integrantes | ✘ | ✘ | ✔ |
| Decidir qué es público y gestionar usuarios y roles | ✘ | ✘ | ✔ |

El usuario **solo puede ver y contactar**: no puede agregar, editar ni borrar nada.
Esto no solo se controla en la web: está **forzado en la base de datos con políticas RLS** y en **Storage** (bucket privado).

## Estructura
```
index.html      Inicio (pública, con una selección del contenido)
banda.html      Eventos · Galería · Integrantes (el visitante ve lo público; con sesión, todo)
login.html      Ingresar / Registrarse
panel.html      Panel del usuario (ver, contactar y cambiar su contraseña)
admin.html      Panel del administrador (control total)
css/styles.css
js/config.js    URL y clave publicable de Supabase, WhatsApp y redes
js/common.js    cliente de Supabase, menú, pie, redes, WhatsApp, imágenes
js/inicio.js  banda.js  login.js  panel.js  admin.js  respaldo.js
img/            portada, flyers, foto del director y 17 fotos de la galería
sql/01_esquema.sql        tablas, RLS, bucket privado
sql/02_datos_iniciales.sql   3 eventos, director y las 17 fotos
sql/04_hacer_admin.sql       convierte un correo en Administrador (si hiciera falta)
carga-inicial/03_crear_usuarios.sql   admin y usuario de prueba (NO se sube a GitHub)
```

## Paso a paso

1. **Supabase > SQL Editor:** ejecuta, en este orden y uno por uno:
   1. `sql/01_esquema.sql` (tablas, RLS y bucket privado `banda`; se puede repetir sin problema).
   2. `sql/02_datos_iniciales.sql` (eventos, director y fotos; solo inserta si las tablas están vacías).
   3. `carga-inicial/03_crear_usuarios.sql` (crea el **administrador** y un **usuario de prueba**; el archivo trae correos y contraseñas).
      Si diera error, el mismo archivo explica cómo crearlos desde *Authentication > Users*.
2. **Authentication > Providers > Email:** para que los usuarios nuevos entren de inmediato, desactiva **Confirm email**.
3. **Pruébala en tu PC:** abre la carpeta en VS Code y usa **Live Server** (clic derecho en `index.html > Open with Live Server`).
4. Entra como administrador y cambia la contraseña en **Mi panel**.
5. **GitHub:** `git init`, `git add .`, `git commit -m "Son del Valle"`, `git push`.
   La carpeta `carga-inicial/` está en `.gitignore` y no se sube (contiene contraseñas). Si subes archivos a mano desde la página de GitHub, **no subas esa carpeta**.
6. **Netlify:** *Add new site > Import from GitHub*. Sin comando de build; directorio de publicación: `.` (raíz).
7. **Supabase > Authentication > URL Configuration:** en *Site URL* pon la dirección de Netlify.

## ¿Cómo sé que tengo la versión nueva?
Abre cualquier página y mira el **pie**: debe decir **Versión 4.0**. Si no lo dice, estás viendo archivos viejos:
sube **todos** los archivos del zip (html, css, js, img) a GitHub/Netlify y recarga con **Ctrl + F5**.

## Si el administrador aparece como "Usuario"
Su perfil en la base tiene el rol `cliente` (o no tiene perfil). Arréglalo así:
1. En el SQL Editor ejecuta `sql/01_esquema.sql` y luego `carga-inicial/03_crear_usuarios.sql`.
   Al final muestra una tabla: `admin@sondelvalle.com` debe decir **admin** en `tipo_de_cuenta`.
2. Si usas otra cuenta (por ejemplo `administrador@sondelvalle.com`), ejecuta `sql/04_hacer_admin.sql`: ya viene listo para `administrador@` y `admin@`; edita los correos si necesitas otros.
3. Cierra sesión en la web y vuelve a entrar. Arriba a la derecha debe verse **ADMINISTRADOR** y el botón **Panel admin**.

## Cómo decide el administrador qué ve un visitante
En el panel admin, cada evento, foto e integrante tiene la casilla **Público**. Lo marcado lo ve cualquiera; lo demás solo los usuarios con sesión.
Lo que el admin suba desde su panel (flyers, fotos, integrantes) va al bucket privado `banda`.

## WhatsApp y redes
El botón **Contáctanos** (y el botón **Contactar a la banda** de cada evento) abre `https://wa.me/51916539027` con el mensaje
*"Hola, quisiera solicitar los servicios de la Banda Orquesta Son del Valle."*
Número, mensaje y enlaces de TikTok y Facebook se cambian en `js/config.js`.

## Seguridad (resumen)
- En el navegador solo se usa la clave **publicable**. Nunca pongas la clave secreta (`secret` / `service_role`) en el código.
- RLS activado en las 4 tablas: el visitante solo lee lo público y no escribe nada; el usuario solo lee; solo el admin escribe.
- Nadie puede cambiarse el rol desde la web (solo el admin, con la función segura `cambiar_rol`).
- Las imágenes que sube el admin están en un bucket privado y se muestran con enlaces firmados temporales.
- Las fotos iniciales viven en la carpeta `img/` del sitio; son fotos promocionales de la banda.
